// controller/User-Controller.ts   (REPLACES your current file)
import { type NextFunction, type Request, type Response } from "express"
import fs from "fs"
import path from "path"
import mongoose from "mongoose"
import Usermodel from "../model/UserModel"
import ProjectModel from "../model/projectModel"
import ReviewModel from "../model/ReviewModel"
import { AuthRequest } from "../types/Request"
import { UPLOAD_DIR, PRIVATE_DIR } from "../middleware/upload"

// ---------------------------------------------------------------------------
// Allowed values (keep in sync with ProfileWizard.jsx)
// ---------------------------------------------------------------------------
const CONTRACTOR_TYPES = ["individual", "team", "company"]

const SPECIALIZATIONS = [
    "Painting",
    "Tiling and Flooring",
    "Carpentry and Woodwork",
    "Electrical Works",
    "Plumbing Installation",
    "Minor Renovation",
]

// Wizard names -> the older trade names stored in User.trades.
const TO_TRADE: Record<string, string> = {
    Painting: "Painting",
    "Tiling and Flooring": "Flooring & Tiling",
    "Carpentry and Woodwork": "Carpentry",
    "Electrical Works": "Electrical",
    "Plumbing Installation": "Plumbing",
    "Minor Renovation": "Renovation / Remodeling",
}

// Band -> number stored in yearsExperience (the lower end of the band).
const EXPERIENCE_YEARS: Record<string, number> = {
    "Less than 1 year": 0,
    "1–2 years": 1,
    "3–5 years": 3,
    "6–10 years": 6,
    "More than 10 years": 11,
}

const PROVINCES = ["Koshi", "Madhesh", "Bagmati", "Gandaki", "Lumbini", "Karnali", "Sudurpashchim"]
const TEAM_SIZES = ["2–3 members", "4–5 members", "6–10 members", "More than 10 members"]
const ID_TYPES = ["Citizenship", "National ID", "Passport", "Other accepted identification"]

const PHONE_RE = /^\+?[0-9\s-]{8,16}$/
const MAX_PROJECTS = 30
const MAX_QUALIFICATIONS = 20
const MAX_IMAGES_PER_PROJECT = 8

// ---- What the PUBLIC may see. Anything not listed (email, phone, licence number,
// ---- private documents, admin notes) stays private.
const PUBLIC_FIELDS =
    "firstName lastName image businessName bio trades contractorType mainSpecialization " +
    "additionalServices serviceCity workingLocation serviceAreas yearsExperience teamSize " +
    "portfolio qualifications.name qualifications.issuer qualifications.year qualifications.hasDocument " +
    "rating verificationStatus verification verifiedAt role createdAt"

// ---- What PATCH /me may edit. rating / verification / role are NOT here. ----
const TEXT_FIELDS = ["businessName", "bio", "serviceCity", "phone", "licenseNumber"] as const
const NUMBER_FIELDS = ["yearsExperience"] as const
const ARRAY_FIELDS = ["trades", "serviceAreas"] as const

// ---------------------------------------------------------------------------
// File helpers
// ---------------------------------------------------------------------------
type Dir = "public" | "private"

const removeFile = (name?: string | null, dir: Dir = "public") => {
    if (!name) return
    const base = dir === "private" ? PRIVATE_DIR : UPLOAD_DIR
    fs.unlink(path.join(base, path.basename(name)), () => {})
}

const discard = (files: Express.Multer.File[]) => files.forEach((f) => fs.unlink(f.path, () => {}))

const toFile = (f: Express.Multer.File, dir: Dir = "public") => ({
    originalName: f.originalname,
    fileName: f.filename,
    size: f.size,
    destination: dir === "private" ? "private-uploads" : "uploads", // relative on purpose
})

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------

// Never sends the password or private files. Tells the owner only WHETHER each
// private document was submitted.
const clean = (u: any) => {
    const o = u.toObject ? u.toObject() : u
    delete o.password
    const d = o.verificationDocs
    o.verificationSubmitted = {
        id: !!d?.idDocument?.fileName,
        businessRegistration: !!d?.businessRegistration?.fileName,
        license: !!d?.license?.fileName,
    }
    delete o.verificationDocs
    if (Array.isArray(o.qualifications)) {
        o.qualifications = o.qualifications.map(({ document, ...rest }: any) => rest)
    }
    return o
}

function summarize(u: any) {
    const checklist = [
        { key: "photo", label: "Profile picture", required: true, done: !!u.image?.fileName },
        { key: "businessName", label: "Business or team name", required: true, done: !!u.businessName },
        { key: "phone", label: "Phone number", required: true, done: !!u.phone },
        { key: "specialization", label: "Main specialization", required: true, done: !!u.mainSpecialization },
        { key: "yearsExperience", label: "Years of experience", required: true, done: u.yearsExperience != null },
        { key: "location", label: "Working location", required: true, done: !!u.serviceCity },
        { key: "serviceAreas", label: "Service areas", required: true, done: (u.serviceAreas?.length ?? 0) > 0 },
        { key: "bio", label: "Short introduction", required: true, done: !!u.bio },
        { key: "license", label: "Licence or registration number", required: false, done: !!u.licenseNumber },
        { key: "portfolio", label: "At least one past project", required: false, done: (u.portfolio?.length ?? 0) >= 1 },
        { key: "qualifications", label: "Qualifications or certificates", required: false, done: (u.qualifications?.length ?? 0) >= 1 },
        { key: "identity", label: "Identity document submitted", required: false, done: !!u.verificationSubmitted?.id },
    ]
    const done = checklist.filter((c) => c.done).length
    return {
        completeness: Math.round((done / checklist.length) * 100),
        missing: checklist.filter((c) => !c.done),
        canSubmit: checklist.filter((c) => c.required).every((c) => c.done),
    }
}

const payload = (user: any) => {
    const profile = clean(user)
    return { profile, ...summarize(profile) }
}

// Loads the logged-in contractor, or sends the error response and returns null.
async function loadContractor(req: Request, res: Response, withDocs = false) {
    const id = (req as AuthRequest).LoggedInUserDetail?.id
    if (!id) {
        res.status(401).json({ message: "Unauthorized" })
        return null
    }
    const query = Usermodel.findById(id)
    if (withDocs) query.select("+verificationDocs")
    const user = await query
    if (!user) {
        res.status(404).json({ message: "User not found" })
        return null
    }
    if (user.role !== "contractor") {
        res.status(403).json({ message: "Only contractors can do this." })
        return null
    }
    return user
}

const isAdmin = (req: Request) => (req as AuthRequest).LoggedInUserDetail?.role === "admin"

const validId = (id: unknown): id is string => typeof id === "string" && mongoose.Types.ObjectId.isValid(id)

// ---------------------------------------------------------------------------
// Parsing + validating the wizard's JSON (the files are checked separately)
// ---------------------------------------------------------------------------
type Parsed = {
    contractorType: string
    firstName: string
    lastName: string
    businessName: string
    phone: string
    intro: string
    mainSpecialization: string
    additionalServices: string[]
    yearsExperience: number
    location: { province: string; district: string; city: string }
    serviceAreas: string[]
    teamSize: string
    portfolio: { title: string; category: string; description: string; completionYear?: number }[]
    qualifications: { name: string; issuer: string; year?: number }[]
    verification: { idType: string; idNumber: string }
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

// "" / missing -> undefined, a valid year -> number, anything else -> NaN
function parseYear(v: unknown) {
    if (v === "" || v == null) return undefined
    const n = Number(v)
    return Number.isInteger(n) && n >= 1980 && n <= new Date().getFullYear() ? n : NaN
}

function parseProfile(d: any): { error: string } | { value: Parsed } {
    if (!d || typeof d !== "object") return { error: "Invalid form data." }

    if (!CONTRACTOR_TYPES.includes(d.contractorType)) return { error: "Choose a contractor type." }

    const parts = str(d.fullName, 60).split(/\s+/).filter(Boolean)
    if (parts.length < 2) return { error: "Enter a first and last name." }
    const firstName = parts[0]
    const lastName = parts.slice(1).join(" ")
    if (firstName.length < 2 || firstName.length > 20 || lastName.length < 2 || lastName.length > 20) {
        return { error: "First and last name must each be 2 to 20 characters." }
    }

    const businessName = str(d.businessName, 80)
    if (d.contractorType !== "individual" && !businessName) {
        return { error: d.contractorType === "team" ? "Enter your team name." : "Enter your company name." }
    }

    const phone = str(d.phone, 20)
    if (!PHONE_RE.test(phone)) return { error: "Enter a valid phone number." }

    const intro = str(d.intro, 200)
    if (!intro) return { error: "Write a short introduction." }

    if (!SPECIALIZATIONS.includes(d.mainSpecialization)) return { error: "Choose your main specialization." }
    const additionalServices = Array.isArray(d.additionalServices)
        ? [...new Set<string>(d.additionalServices.filter((s: unknown) => typeof s === "string" && SPECIALIZATIONS.includes(s)))].filter(
              (s) => s !== d.mainSpecialization
          )
        : []

    if (typeof d.yearsExperience !== "string" || !Object.prototype.hasOwnProperty.call(EXPERIENCE_YEARS, d.yearsExperience)) {
        return { error: "Select your years of experience." }
    }

    const province = str(d.location?.province, 40)
    const district = str(d.location?.district, 60)
    const city = str(d.location?.city, 60)
    if (!PROVINCES.includes(province) || !district || !city) {
        return { error: "Enter your province, district and city / municipality." }
    }

    const serviceAreas = Array.isArray(d.serviceAreas)
        ? [...new Set<string>(d.serviceAreas.map((a: unknown) => str(a, 40)).filter(Boolean))].slice(0, 30)
        : []
    if (serviceAreas.length === 0) return { error: "Select at least one service area." }

    let teamSize = ""
    if (d.contractorType === "team") {
        if (!TEAM_SIZES.includes(d.teamSize)) return { error: "Select your team size." }
        teamSize = d.teamSize
    } else if (d.contractorType === "company" && d.teamSize) {
        if (!TEAM_SIZES.includes(d.teamSize)) return { error: "Select a valid team size." }
        teamSize = d.teamSize
    }

    const rawProjects = Array.isArray(d.portfolio) ? d.portfolio : []
    const portfolio: Parsed["portfolio"] = []
    for (const p of rawProjects) {
        const title = str(p?.title, 100)
        if (!title || !SPECIALIZATIONS.includes(p?.category)) {
            return { error: "Each project needs a title and a category." }
        }
        const completionYear = parseYear(p?.completionYear)
        if (Number.isNaN(completionYear)) return { error: "A project has an invalid completion year." }
        portfolio.push({ title, category: p.category, description: str(p?.description, 600), completionYear })
    }

    const rawQuals = Array.isArray(d.qualifications) ? d.qualifications : []
    const qualifications: Parsed["qualifications"] = []
    for (const q of rawQuals) {
        const name = str(q?.name, 100)
        const issuer = str(q?.issuingOrganization, 100)
        if (!name || !issuer) return { error: "Each qualification needs a name and an issuing organization." }
        const year = parseYear(q?.yearObtained)
        if (Number.isNaN(year)) return { error: "A qualification has an invalid year." }
        qualifications.push({ name, issuer, year })
    }

    const v = d.verification && typeof d.verification === "object" ? d.verification : {}
    const verification = { idType: str(v.idType, 40), idNumber: str(v.idNumber, 40) }

    return {
        value: {
            contractorType: d.contractorType,
            firstName,
            lastName,
            businessName,
            phone,
            intro,
            mainSpecialization: d.mainSpecialization,
            additionalServices,
            yearsExperience: EXPERIENCE_YEARS[d.yearsExperience],
            location: { province, district, city },
            serviceAreas,
            teamSize,
            portfolio,
            qualifications,
            verification,
        },
    }
}

export default class UserController {
    // ---------- PUBLIC: contractors for the landing page ----------
    // No login needed, so it returns public fields only (never email, phone, documents).
    // Order: highest average rating first, then the one with more reviews, then verified,
    // then most completed jobs, then newest. Contractors with no reviews come last.
    // Contractors without an intro (bio) are skipped so the cards never look empty.
    getFeaturedContractors = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const LIMIT = 6

            const candidates: any[] = await Usermodel.find({
                role: "contractor",
                bio: { $type: "string", $ne: "" },
            })
                .select(
                    "firstName lastName image businessName bio trades contractorType mainSpecialization " +
                        "additionalServices serviceCity workingLocation yearsExperience verificationStatus createdAt"
                )
                .sort({ createdAt: -1 })
                .limit(500) // enough to cover every contractor for now, so top-rated ones are never missed
                .lean()

            if (candidates.length === 0) return res.status(200).json({ data: [] })

            const ids = candidates.map((c) => c._id)
            const [reviewStats, completedStats] = await Promise.all([
                ReviewModel.aggregate([
                    { $match: { contractor: { $in: ids } } },
                    { $group: { _id: "$contractor", count: { $sum: 1 }, average: { $avg: "$rating" } } },
                ]),
                ProjectModel.aggregate([
                    { $match: { "contractor.user": { $in: ids }, status: "completed" } },
                    { $group: { _id: "$contractor.user", count: { $sum: 1 } } },
                ]),
            ])
            const reviews = new Map(reviewStats.map((r: any) => [String(r._id), r]))
            const completed = new Map(completedStats.map((r: any) => [String(r._id), r.count as number]))

            const cards = candidates.map((c) => {
                const review: any = reviews.get(String(c._id))
                const wl = c.workingLocation ?? {}
                const main = [c.mainSpecialization, ...(c.additionalServices ?? [])].filter(Boolean)

                return {
                    id: String(c._id),
                    name: c.businessName || [c.firstName, c.lastName].filter(Boolean).join(" "),
                    contractorType: c.contractorType || "individual",
                    image: c.image?.fileName || null,
                    location: [...new Set([wl.city || c.serviceCity, wl.district].filter(Boolean))].join(", "),
                    bio: c.bio,
                    services: main.length ? [...new Set(main)] : [...new Set(c.trades ?? [])],
                    yearsExperience: typeof c.yearsExperience === "number" ? c.yearsExperience : null,
                    completedProjects: completed.get(String(c._id)) ?? 0,
                    // Only real reviews. No reviews means no rating at all.
                    rating: review ? { average: Math.round(review.average * 10) / 10, count: review.count } : null,
                    verified: c.verificationStatus === "verified",
                }
            })

            // Array.sort is stable, so ties keep the "newest first" order from the query.
            // No reviews counts as -1, so unreviewed contractors always come after reviewed ones.
            cards.sort(
                (a, b) =>
                    (b.rating?.average ?? -1) - (a.rating?.average ?? -1) ||
                    (b.rating?.count ?? 0) - (a.rating?.count ?? 0) ||
                    Number(b.verified) - Number(a.verified) ||
                    b.completedProjects - a.completedProjects
            )

            return res.status(200).json({ data: cards.slice(0, LIMIT) })
        } catch (e) {
            next(e)
        }
    }

    // ---------- PUBLIC: reviews written about a contractor ----------
    // Customer names are shortened to "First L." so no full names are exposed.
    getReviews = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = req.params.id
            if (!validId(id)) return res.status(400).json({ message: "Invalid user id" })

            const exists = await Usermodel.exists({ _id: id, role: "contractor" })
            if (!exists) return res.status(404).json({ message: "Contractor not found" })

            const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), 20)
            const page = Math.max(Number(req.query.page) || 1, 1)
            const filter = { contractor: id }

            const [total, docs] = await Promise.all([
                ReviewModel.countDocuments(filter),
                ReviewModel.find(filter)
                    .sort({ createdAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .populate("customer", "firstName lastName")
                    .populate("project", "projectType")
                    .lean(),
            ])

            const shortName = (u: any) => {
                if (!u) return "A customer"
                const last = (u.lastName || "").charAt(0)
                return [u.firstName, last ? `${last}.` : ""].filter(Boolean).join(" ") || "A customer"
            }

            const data = docs.map((r: any) => ({
                id: String(r._id),
                rating: r.rating,
                comment: r.comment || "",
                wouldHireAgain: r.wouldHireAgain !== false,
                createdAt: r.createdAt,
                projectType: r.project?.projectType || "",
                customerName: shortName(r.customer),
            }))

            return res.status(200).json({ data, total, page, limit })
        } catch (e) {
            next(e)
        }
    }

    // ---------- PUBLIC PROFILE ----------
    getById = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = req.params.id
            if (!validId(id)) return res.status(400).json({ message: "Invalid user id" })

            const user = await Usermodel.findById(id).select(PUBLIC_FIELDS)
            if (!user || user.role !== "contractor") {
                return res.status(404).json({ message: "Contractor not found" })
            }

            const [completedProjects, reviewAgg] = await Promise.all([
                ProjectModel.countDocuments({ "contractor.user": id, status: "completed" }),
                ReviewModel.aggregate([
                    { $match: { contractor: new mongoose.Types.ObjectId(id) } },
                    { $group: { _id: null, count: { $sum: 1 }, average: { $avg: "$rating" }, again: { $sum: { $cond: ["$wouldHireAgain", 1, 0] } } } },
                ]),
            ])
            const r = reviewAgg[0]

            return res.status(200).json({
                ...user.toObject(),
                stats: {
                    completedProjects,
                    reviewCount: r?.count ?? 0,
                    averageRating: r?.average != null ? Math.round(r.average * 10) / 10 : null,
                    wouldHireAgainPct: r ? Math.round((r.again / r.count) * 100) : null,
                },
            })
        } catch (e) {
            next(e)
        }
    }

    // Phone number is only revealed to a logged-in user.
    getContact = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = req.params.id
            if (!validId(id)) return res.status(400).json({ message: "Invalid user id" })
            const user = await Usermodel.findById(id).select("phone businessName role")
            if (!user || user.role !== "contractor") return res.status(404).json({ message: "Contractor not found" })
            return res.status(200).json({ businessName: user.businessName, phone: user.phone || null })
        } catch (e) {
            next(e)
        }
    }

    // ---------- CONTRACTOR: OWN PROFILE ----------
    getMyProfile = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = await loadContractor(req, res, true)
            if (!user) return
            return res.status(200).json(payload(user))
        } catch (e) {
            next(e)
        }
    }

    // PUT /users/me/profile  (multipart/form-data)
    //   data              JSON string with the wizard's fields
    //   profilePicture, projectImages_<n>, qualificationDoc_<n>,
    //   idImage, businessRegDoc, licenseDoc    files
    //
    // Portfolio projects and qualifications in the request are ADDED to what is
    // already saved (the wizard starts empty, so re-saving never wipes old ones).
    saveProfile = async (req: Request, res: Response, next: NextFunction) => {
        const files = ((req as any).files as Express.Multer.File[] | undefined) ?? []
        try {
            const user = await loadContractor(req, res, true)
            if (!user) return discard(files)
            const u = user as any

            let raw: any
            try {
                raw = JSON.parse(req.body?.data ?? "")
            } catch {
                discard(files)
                return res.status(400).json({ message: "Invalid form data." })
            }

            const parsed = parseProfile(raw)
            if ("error" in parsed) {
                discard(files)
                return res.status(400).json({ message: parsed.error })
            }
            const d = parsed.value

            const used = new Set<Express.Multer.File>()
            const all = (field: string) => files.filter((f) => f.fieldname === field)
            const one = (field: string) => {
                const f = all(field)[0]
                if (f) used.add(f)
                return f
            }
            const toDelete: { name?: string | null; dir: Dir }[] = []

            // ----- checks that need the files and the saved profile -----
            const photo = one("profilePicture")
            if (!photo && !u.image?.fileName) {
                discard(files)
                return res.status(400).json({ message: "Please upload a profile picture." })
            }
            if ((u.portfolio?.length ?? 0) + d.portfolio.length > MAX_PROJECTS) {
                discard(files)
                return res.status(400).json({ message: `You can have up to ${MAX_PROJECTS} projects.` })
            }
            if ((u.qualifications?.length ?? 0) + d.qualifications.length > MAX_QUALIFICATIONS) {
                discard(files)
                return res.status(400).json({ message: `You can have up to ${MAX_QUALIFICATIONS} qualifications.` })
            }
            for (let i = 0; i < d.portfolio.length; i++) {
                if (all(`projectImages_${i}`).length > MAX_IMAGES_PER_PROJECT) {
                    discard(files)
                    return res.status(400).json({ message: `A project can have up to ${MAX_IMAGES_PER_PROJECT} images.` })
                }
            }

            // Verification documents
            const docs = u.verificationDocs?.toObject ? u.verificationDocs.toObject() : { ...(u.verificationDocs ?? {}) }
            const idFile = one("idImage")
            const regFile = d.contractorType === "company" ? one("businessRegDoc") : undefined
            const licFile = one("licenseDoc")

            const wantsIdentity = !!(d.verification.idType || d.verification.idNumber || idFile)
            if (wantsIdentity) {
                if (
                    !ID_TYPES.includes(d.verification.idType) ||
                    d.verification.idNumber.length < 4 ||
                    (!idFile && !docs.idDocument?.fileName)
                ) {
                    discard(files)
                    return res.status(400).json({
                        message: "To request verification, add the document type, a valid number and an image of the document.",
                    })
                }
            }

            // ----- apply -----
            if (photo) {
                toDelete.push({ name: u.image?.fileName, dir: "public" })
                u.image = toFile(photo)
            }

            u.contractorType = d.contractorType
            u.firstName = d.firstName
            u.lastName = d.lastName
            // Individuals keep the business name from signup; teams/companies set their own.
            if (d.contractorType !== "individual") u.businessName = d.businessName
            else if (!u.businessName) u.businessName = `${d.firstName} ${d.lastName}` // model requires one
            u.phone = d.phone
            u.bio = d.intro

            u.mainSpecialization = d.mainSpecialization
            u.additionalServices = d.additionalServices
            u.trades = [d.mainSpecialization, ...d.additionalServices].map((s) => TO_TRADE[s])
            u.yearsExperience = d.yearsExperience
            u.workingLocation = d.location
            u.serviceCity = d.location.city
            u.serviceAreas = d.serviceAreas
            u.teamSize = d.teamSize

            d.portfolio.forEach((p, i) => {
                const imgs = all(`projectImages_${i}`)
                imgs.forEach((f) => used.add(f))
                u.portfolio.push({
                    title: p.title,
                    caption: p.title,
                    trade: p.category,
                    description: p.description,
                    completionYear: p.completionYear,
                    completedAt: p.completionYear ? new Date(p.completionYear, 0, 1) : undefined,
                    images: imgs.map((f) => toFile(f)),
                    photo: imgs[0] ? toFile(imgs[0]) : undefined,
                })
            })

            d.qualifications.forEach((q, i) => {
                const doc = one(`qualificationDoc_${i}`)
                u.qualifications.push({
                    name: q.name,
                    issuer: q.issuer,
                    year: q.year,
                    hasDocument: !!doc,
                    document: doc ? toFile(doc, "private") : undefined,
                })
            })

            if (wantsIdentity) {
                docs.idType = d.verification.idType
                docs.idNumber = d.verification.idNumber
                docs.submittedAt = new Date()
                if (idFile) {
                    toDelete.push({ name: docs.idDocument?.fileName, dir: "private" })
                    docs.idDocument = toFile(idFile, "private")
                }
                // New identity details need an admin to look at them again.
                u.verificationStatus = "pending"
                u.verifiedAt = undefined
            }
            if (regFile) {
                toDelete.push({ name: docs.businessRegistration?.fileName, dir: "private" })
                docs.businessRegistration = toFile(regFile, "private")
            }
            if (licFile) {
                toDelete.push({ name: docs.license?.fileName, dir: "private" })
                docs.license = toFile(licFile, "private")
            }
            u.verificationDocs = docs

            await user.save()

            toDelete.forEach((x) => removeFile(x.name, x.dir))
            discard(files.filter((f) => !used.has(f))) // files that matched nothing
            return res.status(200).json(payload(user))
        } catch (e) {
            discard(files)
            if (e instanceof mongoose.Error.ValidationError) {
                const first = Object.values(e.errors)[0]
                return res.status(400).json({ message: first?.message ?? "Validation failed" })
            }
            next(e)
        }
    }

    // Small edits without the wizard.
    updateMe = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = await loadContractor(req, res, true)
            if (!user) return
            const body = req.body ?? {}
            const oldLicense = user.licenseNumber

            for (const f of TEXT_FIELDS) if (typeof body[f] === "string") (user as any)[f] = body[f].trim()
            for (const f of NUMBER_FIELDS) {
                if (body[f] === "" || body[f] === null) (user as any)[f] = undefined
                else if (body[f] !== undefined && !Number.isNaN(Number(body[f]))) (user as any)[f] = Number(body[f])
            }
            for (const f of ARRAY_FIELDS) {
                if (Array.isArray(body[f])) (user as any)[f] = body[f].filter((x: unknown) => typeof x === "string").slice(0, 30)
            }

            // A verified contractor who changes their licence number must be re-checked.
            if (user.verificationStatus === "verified" && user.licenseNumber !== oldLicense) {
                user.verificationStatus = "unverified"
                user.verifiedAt = undefined
                ;(user as any).verification.license = false
            }

            await user.save()
            return res.status(200).json(payload(user))
        } catch (e) {
            next(e)
        }
    }

    // Moves a complete profile with an ID document into the admin's review queue.
    submitForVerification = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = await loadContractor(req, res, true)
            if (!user) return
            const view = payload(user)
            if (!view.canSubmit) {
                return res.status(400).json({ message: "Finish the required profile fields before requesting verification." })
            }
            if (!view.profile.verificationSubmitted.id) {
                return res.status(400).json({ message: "Upload an identity document before requesting verification." })
            }
            if (user.verificationStatus === "verified") {
                return res.status(400).json({ message: "Your profile is already verified." })
            }
            user.verificationStatus = "pending"
            await user.save()
            return res.status(200).json(payload(user))
        } catch (e) {
            next(e)
        }
    }

    // POST /users/me/image   multipart: image=<file>   (replaces the profile picture)
    uploadImage = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const file = (req as any).file as Express.Multer.File | undefined
            if (!file) return res.status(400).json({ message: "Choose an image to upload." })

            const user = await loadContractor(req, res, true)
            if (!user) return discard([file])

            removeFile(user.image?.fileName)
            ;(user as any).image = toFile(file)
            await user.save()
            return res.status(200).json(payload(user))
        } catch (e) {
            next(e)
        }
    }

    addPortfolioItem = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const file = (req as any).file as Express.Multer.File | undefined
            if (!file) return res.status(400).json({ message: "Choose a photo of the finished work." })

            const user = await loadContractor(req, res, true)
            if (!user) return discard([file])
            if ((user.portfolio?.length ?? 0) >= MAX_PROJECTS) {
                discard([file])
                return res.status(400).json({ message: `You can add up to ${MAX_PROJECTS} projects.` })
            }

            const { caption, trade, completedAt } = req.body
            const photo = toFile(file)
            user.portfolio.push({
                photo,
                images: [photo],
                caption,
                title: caption,
                trade,
                completedAt: completedAt || undefined,
            } as any)
            await user.save()
            return res.status(200).json(payload(user))
        } catch (e) {
            next(e)
        }
    }

    deletePortfolioItem = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = await loadContractor(req, res, true)
            if (!user) return
            const item = (user.portfolio as any).id(req.params.itemId)
            if (!item) return res.status(404).json({ message: "Project not found" })
            const names = new Set<string>([item.photo?.fileName, ...(item.images ?? []).map((i: any) => i.fileName)].filter(Boolean))
            names.forEach((n) => removeFile(n))
            item.deleteOne()
            await user.save()
            return res.status(200).json(payload(user))
        } catch (e) {
            next(e)
        }
    }

    deleteQualification = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = await loadContractor(req, res, true)
            if (!user) return
            const item = (user.qualifications as any).id(req.params.itemId)
            if (!item) return res.status(404).json({ message: "Qualification not found" })
            removeFile(item.document?.fileName, "private")
            item.deleteOne()
            await user.save()
            return res.status(200).json(payload(user))
        } catch (e) {
            next(e)
        }
    }

    // ---------- ADMIN ----------
    // PATCH /users/:id/verification  { identity, business, pan, license, status, note }
    adminSetVerification = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!isAdmin(req)) return res.status(403).json({ message: "Admins only." })
            const id = req.params.id
            if (!validId(id)) return res.status(400).json({ message: "Invalid user id" })

            const set: Record<string, unknown> = {}
            for (const k of ["identity", "business", "pan", "license"]) {
                if (typeof req.body[k] === "boolean") set[`verification.${k}`] = req.body[k]
            }
            if (["unverified", "pending", "verified"].includes(req.body.status)) {
                set.verificationStatus = req.body.status
                set.verifiedAt = req.body.status === "verified" ? new Date() : null
            }
            if (typeof req.body.note === "string") set.verificationNote = req.body.note.trim().slice(0, 300)

            const user = await Usermodel.findOneAndUpdate({ _id: id, role: "contractor" }, { $set: set }, { returnDocument: "after" }).select(
                "verification verificationStatus verifiedAt verificationNote"
            )
            if (!user) return res.status(404).json({ message: "Contractor not found" })
            return res.status(200).json(user)
        } catch (e) {
            next(e)
        }
    }

    // GET /users/:id/verification   -> what the contractor submitted (admins only)
    adminGetVerification = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!isAdmin(req)) return res.status(403).json({ message: "Admins only." })
            const id = req.params.id
            if (!validId(id)) return res.status(400).json({ message: "Invalid user id" })

            const user: any = await Usermodel.findOne({ _id: id, role: "contractor" }).select(
                "+verificationDocs firstName lastName email phone businessName contractorType licenseNumber " +
                    "verificationStatus verification verificationNote verifiedAt qualifications"
            )
            if (!user) return res.status(404).json({ message: "Contractor not found" })

            const d = user.verificationDocs
            return res.status(200).json({
                id: user._id,
                name: `${user.firstName} ${user.lastName}`,
                email: user.email,
                phone: user.phone,
                businessName: user.businessName,
                contractorType: user.contractorType,
                licenseNumber: user.licenseNumber,
                status: user.verificationStatus,
                flags: user.verification,
                note: user.verificationNote,
                idType: d?.idType ?? null,
                idNumber: d?.idNumber ?? null,
                submittedAt: d?.submittedAt ?? null,
                documents: {
                    id: !!d?.idDocument?.fileName,
                    businessRegistration: !!d?.businessRegistration?.fileName,
                    license: !!d?.license?.fileName,
                },
                qualifications: (user.qualifications ?? []).map((q: any) => ({
                    id: q._id,
                    name: q.name,
                    issuer: q.issuer,
                    year: q.year,
                    hasDocument: !!q.document?.fileName,
                })),
            })
        } catch (e) {
            next(e)
        }
    }

    // GET /users/:id/documents/:doc   doc = id | businessRegistration | license | qualification-<id>
    // Admins only. The files live in a folder that is never served publicly.
    adminDownloadDocument = async (req: Request, res: Response, next: NextFunction) => {
        try {
            if (!isAdmin(req)) return res.status(403).json({ message: "Admins only." })
            const id = req.params.id
            if (!validId(id)) return res.status(400).json({ message: "Invalid user id" })

            const user: any = await Usermodel.findOne({ _id: id, role: "contractor" }).select("+verificationDocs qualifications")
            if (!user) return res.status(404).json({ message: "Contractor not found" })

            const doc = String(req.params.doc)
            let fileName: string | undefined
            if (doc.startsWith("qualification-")) {
                fileName = user.qualifications?.id(doc.slice("qualification-".length))?.document?.fileName
            } else {
                const keys: Record<string, string> = { id: "idDocument", businessRegistration: "businessRegistration", license: "license" }
                const key = Object.prototype.hasOwnProperty.call(keys, doc) ? keys[doc] : undefined
                fileName = key ? user.verificationDocs?.[key]?.fileName : undefined
            }
            if (!fileName) return res.status(404).json({ message: "Document not found" })

            res.setHeader("Cache-Control", "private, no-store")
            res.setHeader("X-Content-Type-Options", "nosniff")
            return res.sendFile(path.basename(fileName), { root: PRIVATE_DIR, dotfiles: "deny" }, (err) => {
                if (err) next(err)
            })
        } catch (e) {
            next(e)
        }
    }
}