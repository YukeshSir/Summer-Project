import { type NextFunction, type Request, type Response } from "express"
import mongoose from "mongoose"
import QuotationModel from "../model/QuotationModel"
import ProjectModel from "../model/projectModel"
import { AuthRequest } from "../types/Request"
import { notifyUsers } from "./Notification-Controller"
import ReviewModel from "../model/ReviewModel"

const companyOf = (q: any) =>
    q.contractorInfo?.businessName || q.contractorInfo?.contactPerson || "The contractor"

export default class QuotationController {

    // Every quotation sent to the logged-in customer, newest first.
    // Each accepted quotation also carries `contractorResponse` ("pending" | "confirmed"),
    // so the customer can see whether the contractor has said yes yet.
    getMine = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const customerId = (req as AuthRequest).LoggedInUserDetail?.id

            if (!customerId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const quotations: any[] = await QuotationModel.find({ customer: customerId })
                .sort({ createdAt: -1 })
                .lean()

            const projects: any[] = await ProjectModel.find({
                _id: { $in: quotations.map((q) => q.project) },
            })
                .select("status contractor.response")
                .lean()
            const byId = new Map(projects.map((p) => [String(p._id), p]))

            const data = quotations.map((q) => {
                const project = byId.get(String(q.project))
                return {
                    ...q,
                    projectStatus: project?.status,
                    // Older projects have no response field. Those were already final, so "confirmed".
                    contractorResponse:
                        q.status === "accepted" ? project?.contractor?.response ?? "confirmed" : undefined,
                }
            })
            return res.status(200).json(data)
        } catch (exception) {
            next(exception)
        }
    }

    // Every quotation the logged-in contractor has sent, with the state of the job.
    //   waiting              the customer hasn't decided yet
    //   awaiting_your_answer the customer selected you: accept or decline
    //   confirmed            you accepted the job
    //   not_selected         the customer chose someone else
    //   declined             you declined the job
    getMyApplications = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const contractorId = (req as AuthRequest).LoggedInUserDetail?.id

            if (!contractorId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const quotations: any[] = await QuotationModel.find({ contractor: contractorId })
                .sort({ createdAt: -1 })
                .lean()

            const projects: any[] = await ProjectModel.find({
                _id: { $in: quotations.map((q) => q.project) },
            })
                .select("title projectType address city province status contractor.response completion revisions")
                .lean()
            const byId = new Map(projects.map((p) => [String(p._id), p]))

            // The customer's review of this contractor, per project.
            const reviews: any[] = await ReviewModel.find({
                contractor: contractorId,
                project: { $in: quotations.map((q) => q.project) },
            })
                .select("project rating comment wouldHireAgain")
                .lean()
            const reviewByProject = new Map(reviews.map((r) => [String(r.project), r]))

            const data = quotations.map((q) => {
                const project = byId.get(String(q.project))
                let jobState = "waiting"
                if (q.status === "accepted") {
                    if ((project?.contractor?.response ?? "confirmed") === "pending") {
                        jobState = "awaiting_your_answer"
                    } else if (project?.status === "awaiting_customer_approval") {
                        jobState = "awaiting_review" // the contractor reported the work, the customer is reviewing
                    } else if (project?.status === "revision_required") {
                        jobState = "revision_required" // the customer reported an issue
                    } else if (project?.status === "completed") {
                        jobState = "completed"
                    } else {
                        jobState = "confirmed" // job accepted, work under way
                    }
                } else if (q.status === "rejected") jobState = "not_selected"
                else if (q.status === "declined") jobState = "declined"

                return {
                    ...q,
                    jobState,
                    review: reviewByProject.get(String(q.project)) ?? null,
                    projectInfo: {
                        title: project?.title ?? q.projectTitle,
                        projectType: project?.projectType ?? q.serviceCategory,
                        location: [project?.address, project?.city, project?.province].filter(Boolean).join(", "),
                        status: project?.status,
                        completionRequestedAt: project?.completion?.requestedAt,
                        completionConfirmedAt: project?.completion?.confirmedAt,
                        lastIssue: project?.revisions?.length
                            ? project.revisions[project.revisions.length - 1].reason
                            : undefined,
                    },
                }
            })
            return res.status(200).json(data)
        } catch (exception) {
            next(exception)
        }
    }

    // Called when the customer opens a quotation — clears its notification.
    markSeen = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const customerId = (req as AuthRequest).LoggedInUserDetail?.id

            if (!customerId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const id = req.params.id
            if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({ message: "Invalid quotation id" })
            }

            // Scoped by customer so nobody can mark someone else's quotes.
            const quotation = await QuotationModel.findOneAndUpdate(
                { _id: id, customer: customerId },
                { seenByCustomer: true },
                { returnDocument: "after" }
            )

            if (!quotation) {
                return res.status(404).json({ message: "Quotation not found" })
            }

            return res.status(200).json(quotation)
        } catch (exception) {
            next(exception)
        }
    }

    // The customer picks one quotation.
    //   - the project becomes "accepted" and is waiting for the contractor's answer
    //   - the chosen quotation becomes "accepted"
    //   - every other open quotation on the project becomes "rejected"
    //   - the chosen contractor, the other contractors and the customer are notified
    selectQuotation = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = (req as AuthRequest).LoggedInUserDetail
            const customerId = user?.id

            if (!customerId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const id = req.params.id
            if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({ message: "Invalid quotation id" })
            }

            // Scoped by customer so nobody can select on someone else's project.
            const quotation = await QuotationModel.findOne({ _id: id, customer: customerId })
            if (!quotation) {
                return res.status(404).json({ message: "Quotation not found" })
            }

            if (quotation.status !== "submitted") {
                return res.status(400).json({ message: "This quotation has already been decided" })
            }

            // Claim the project in one atomic step: it only matches while the
            // project is still "open", so two quick clicks can't select twice.
            const project = await ProjectModel.findOneAndUpdate(
                { _id: quotation.project, owner: customerId, status: "open" },
                {
                    $set: {
                        status: "accepted",
                        contractor: {
                            user: quotation.contractor,
                            quotation: quotation._id,
                            company: quotation.contractorInfo?.businessName || "",
                            managerName: quotation.contractorInfo?.contactPerson || "",
                            phone: quotation.contractorInfo?.phone || "",
                            email: quotation.contractorInfo?.email || "",
                            agreedAmount: quotation.grandTotal || 0,
                            response: "pending",
                        },
                    },
                },
                { returnDocument: "after" }
            )

            if (!project) {
                return res
                    .status(400)
                    .json({ message: "This project already has a contractor" })
            }

            quotation.status = "accepted"
            quotation.seenByCustomer = true
            await quotation.save()

            // Find the others first, so we know who to notify.
            const others: any[] = await QuotationModel.find({
                project: quotation.project,
                _id: { $ne: quotation._id },
                status: "submitted",
            }).select("contractor")

            if (others.length > 0) {
                await QuotationModel.updateMany(
                    { _id: { $in: others.map((o) => o._id) } },
                    { $set: { status: "rejected" } }
                )
            }

            const customerName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "The customer"
            await notifyUsers([
                {
                    user: quotation.contractor,
                    type: "quotation_accepted",
                    title: "Your quotation was accepted",
                    message: `${customerName} accepted your quotation for "${project.title}". Please confirm that you can take the job.`,
                    project: project._id,
                    quotation: quotation._id,
                },
                ...others.map((o) => ({
                    user: o.contractor,
                    type: "customer_chose_other" as const,
                    title: "The customer chose another contractor",
                    message: `"${project.title}" was given to another contractor.`,
                    project: project._id,
                    quotation: o._id,
                })),
                {
                    user: customerId,
                    type: "contractor_selected",
                    title: "Contractor selected",
                    message: `You selected ${companyOf(quotation)} for "${project.title}". They will confirm that they can take the job.`,
                    project: project._id,
                    quotation: quotation._id,
                },
            ])

            return res.status(200).json({ project, quotation })
        } catch (exception) {
            next(exception)
        }
    }

    // The selected contractor answers: accept the job, or decline it with a reason.
    //   accept  -> the customer is told the contractor confirmed
    //   decline -> the project is open again, the other quotations are active again,
    //              and the customer is told so they can choose someone else
    respondToSelection = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const contractorId = (req as AuthRequest).LoggedInUserDetail?.id

            if (!contractorId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const id = req.params.id
            if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({ message: "Invalid quotation id" })
            }

            const decision = req.body?.decision
            if (decision !== "accept" && decision !== "decline") {
                return res.status(400).json({ message: "Choose accept or decline." })
            }

            const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 300) : ""
            if (decision === "decline" && reason.length < 3) {
                return res.status(400).json({ message: "Please tell the customer why you are declining." })
            }

            // Scoped by contractor so nobody can answer for someone else.
            const quotation = await QuotationModel.findOne({ _id: id, contractor: contractorId })
            if (!quotation) {
                return res.status(404).json({ message: "Quotation not found" })
            }
            if (quotation.status !== "accepted") {
                return res.status(400).json({ message: "This job isn't waiting for your answer." })
            }

            // Only matches while the job is still waiting for this contractor's answer.
            // Typed loosely on purpose: the dotted keys and the plain strings would not match the model's strict types.
            const waiting: any = {
                _id: quotation.project,
                status: "accepted",
                "contractor.user": contractorId,
                "contractor.response": "pending",
            }
            const company = companyOf(quotation)

            if (decision === "accept") {
                const project = await ProjectModel.findOneAndUpdate(
                    waiting,
                    { $set: { "contractor.response": "confirmed", "contractor.respondedAt": new Date() } },
                    { returnDocument: "after" }
                )
                if (!project) {
                    return res.status(400).json({ message: "This job isn't waiting for your answer." })
                }

                // Remember when the contractor accepted (shown in their Recent Activities).
                quotation.respondedAt = new Date()
                await quotation.save()

                await notifyUsers([
                    {
                        user: quotation.customer,
                        type: "contractor_confirmed",
                        title: "Contractor confirmed",
                        message: `${company} confirmed that they can take "${project.title}".`,
                        project: project._id,
                        quotation: quotation._id,
                    },
                ])
                return res.status(200).json({ project })
            }

            // ---- decline ----
            const project = await ProjectModel.findOneAndUpdate(
                waiting,
                { $set: { status: "open" }, $unset: { contractor: "" } },
                { returnDocument: "after" }
            )
            if (!project) {
                return res.status(400).json({ message: "This job isn't waiting for your answer." })
            }

            quotation.status = "declined"
            quotation.declineReason = reason
            quotation.respondedAt = new Date()
            quotation.seenByCustomer = false // so the customer sees it highlighted
            await quotation.save()

            // The quotations that were closed by this selection are active again.
            const reopened: any[] = await QuotationModel.find({
                project: quotation.project,
                status: "rejected",
            }).select("contractor")
            if (reopened.length > 0) {
                await QuotationModel.updateMany(
                    { _id: { $in: reopened.map((o) => o._id) } },
                    { $set: { status: "submitted" } }
                )
            }

            await notifyUsers([
                {
                    user: quotation.customer,
                    type: "contractor_declined",
                    title: "Contractor declined the job",
                    message: `${company} declined "${project.title}": ${reason} Your other quotations are active again, so you can choose another contractor.`,
                    project: project._id,
                    quotation: quotation._id,
                },
                ...reopened.map((o) => ({
                    user: o.contractor,
                    type: "project_reopened" as const,
                    title: "Your quotation is active again",
                    message: `The customer's first choice for "${project.title}" declined, so your quotation is active again.`,
                    project: project._id,
                    quotation: o._id,
                })),
            ])

            return res.status(200).json({ project })
        } catch (exception) {
            next(exception)
        }
    }
}