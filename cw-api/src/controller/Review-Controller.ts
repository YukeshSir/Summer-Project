// controller/Review-Controller.ts   (NEW FILE)
import { type NextFunction, type Request, type Response } from "express"
import mongoose from "mongoose"
import ReviewModel from "../model/ReviewModel"
import ProjectModel from "../model/projectModel"
import Usermodel from "../model/UserModel"
import { AuthRequest } from "../types/Request"

const BOOLS = ["arrivedOnTime", "finishedOnTime", "qualityMatchedDescription", "wouldHireAgain"] as const

// Your reviews are 4 yes/no answers, so the star number is derived:
// each "yes" is worth 1.25 stars (4 yes = 5.0).  Change this one function
// if you'd rather show a different score.
async function refreshRating(contractorId: string) {
    const [agg] = await ReviewModel.aggregate([
        { $match: { contractor: new mongoose.Types.ObjectId(contractorId) } },
        {
            $group: {
                _id: null,
                count: { $sum: 1 },
                yes: {
                    $sum: {
                        $add: BOOLS.map((b) => ({ $cond: [`$${b}`, 1, 0] })),
                    },
                },
            },
        },
    ])
    const count = agg?.count ?? 0
    const average = count ? Math.round(((agg.yes / (count * 4)) * 5) * 10) / 10 : 0
    await Usermodel.findByIdAndUpdate(contractorId, { rating: { average, count } })
}

export default class ReviewController {
    // GET /reviews/contractor/:id   (public). Customer identity is not exposed.
    getForContractor = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = req.params.id
            if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({ message: "Invalid contractor id" })
            }
            const reviews = await ReviewModel.find({ contractor: id })
                .sort({ createdAt: -1 })
                .limit(50)
                .select("-customer -project -contractor")
            return res.status(200).json(reviews)
        } catch (e) {
            next(e)
        }
    }

    // POST /reviews   { projectId, arrivedOnTime, finishedOnTime, qualityMatchedDescription, wouldHireAgain, comment }
    // Only the customer who owns a COMPLETED project can review the contractor they hired for it.
    create = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const me = (req as AuthRequest).LoggedInUserDetail
            if (!me || me.role !== "customer") {
                return res.status(403).json({ message: "Only customers can leave reviews." })
            }
            const { projectId, comment } = req.body ?? {}
            if (typeof projectId !== "string" || !mongoose.Types.ObjectId.isValid(projectId)) {
                return res.status(400).json({ message: "Invalid project id" })
            }
            for (const b of BOOLS) {
                if (typeof req.body[b] !== "boolean") return res.status(400).json({ message: `Answer "${b}" with yes or no.` })
            }

            const project = await ProjectModel.findById(projectId)
            if (!project || String(project.owner) !== me.id) {
                return res.status(404).json({ message: "Project not found" })
            }
            if (project.status !== "completed") {
                return res.status(400).json({ message: "You can review a contractor once the project is completed." })
            }
            if (!(project as any).hiredContractor) {
                return res.status(400).json({ message: "No contractor is recorded for this project." })
            }

            const contractorId = String((project as any).hiredContractor)
            try {
                await ReviewModel.create({
                    project: project._id,
                    contractor: contractorId,
                    customer: me.id,
                    arrivedOnTime: req.body.arrivedOnTime,
                    finishedOnTime: req.body.finishedOnTime,
                    qualityMatchedDescription: req.body.qualityMatchedDescription,
                    wouldHireAgain: req.body.wouldHireAgain,
                    comment: typeof comment === "string" ? comment : undefined,
                })
            } catch (err: any) {
                if (err?.code === 11000) return res.status(409).json({ message: "You already reviewed this project." })
                throw err
            }

            await refreshRating(contractorId)
            return res.status(201).json({ message: "Review added" })
        } catch (e) {
            next(e)
        }
    }
}