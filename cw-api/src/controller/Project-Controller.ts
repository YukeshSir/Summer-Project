import { type NextFunction, type Request, type Response } from "express"
import ProjectModel from "../model/projectModel"
import QuotationModel from "../model/QuotationModel"
import { AuthRequest } from "../types/Request"
import mongoose from "mongoose"
import Usermodel from "../model/UserModel"
import fs from "fs"
import path from "path"
import { UPLOAD_DIR } from "../middleware/upload"
import { notifyUsers } from "./Notification-Controller"
import ReviewModel from "../model/ReviewModel"

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "")

// ---------------------------------------------------------------------------
// Quotation (simplified form)
// The server recalculates every amount itself, so the totals can never disagree with
// the line items, whatever the browser sends. Contractor and client details are NOT read
// from the request: they come from the logged-in contractor and the project.
// ---------------------------------------------------------------------------
const INSPECTION_STATUSES = ["final", "preliminary", "inspection_required"] as const
type InspectionStatus = (typeof INSPECTION_STATUSES)[number]
const MATERIALS_OPTIONS = ["contractor", "customer", "shared"] as const
type MaterialsResponsibility = (typeof MATERIALS_OPTIONS)[number]
const MAX_LINE_ITEMS = 50
const MAX_AMOUNT = 100_000_000

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

// "" / missing -> 0. Anything that is not a finite, non-negative number -> null (invalid).
const money = (v: unknown): number | null => {
    if (v === "" || v === null || v === undefined) return 0
    const n = Number(String(v).replace(/,/g, ""))
    return Number.isFinite(n) && n >= 0 && n <= MAX_AMOUNT ? n : null
}

type QuotationInput = {
    pricingMode: "simple" | "detailed"
    priceNote: string
    inspectionStatus: InspectionStatus
    materialsResponsibility: MaterialsResponsibility
    materialsNote: string
    lineItems: { description: string; quantity: number; unit: string; rate: number; amount: number }[]
    subtotal: number
    discount: number
    taxPercent: number
    taxAmount: number
    otherCharges: number
    grandTotal: number
    inclusions: string
    exclusions: string
    workNotes: string
    estimatedDuration: string
    startDate: string
    advancePaymentPercent: number
    paymentSchedule: string
    validityDays: number
    warranty: string
    additionalNotes: string
}

function buildQuotation(b: any): { error: string } | { value: QuotationInput } {
    if (!b || typeof b !== "object") return { error: "Invalid quotation data." }

    const inspectionRaw = str(b.inspectionStatus) || "final"
    if (!(INSPECTION_STATUSES as readonly string[]).includes(inspectionRaw)) {
        return { error: "Choose whether this is a final, preliminary or site-inspection quotation." }
    }
    const inspectionStatus = inspectionRaw as InspectionStatus
    const needsAmount = inspectionStatus !== "inspection_required"

    const pricingMode: "simple" | "detailed" = b.pricingMode === "simple" ? "simple" : "detailed"

    // ---- base price ----
    let base = 0
    const lineItems: QuotationInput["lineItems"] = []

    if (pricingMode === "detailed") {
        const raw: any[] = Array.isArray(b.lineItems) ? b.lineItems : []
        if (raw.length > MAX_LINE_ITEMS) return { error: `Add at most ${MAX_LINE_ITEMS} work items.` }
        if (raw.length === 0 && needsAmount) {
            return { error: "Add at least one work item, or switch to a simple quotation." }
        }
        for (const li of raw) {
            const description = str(li?.description).slice(0, 200)
            if (!description) return { error: "Every work item needs a description." }
            const quantity = money(li?.quantity)
            const rate = money(li?.rate)
            if (quantity === null || quantity <= 0) {
                return { error: `Quantity must be a number greater than 0 (“${description}”).` }
            }
            if (rate === null) return { error: `Rate must be a valid number, not negative (“${description}”).` }
            lineItems.push({
                description,
                quantity,
                unit: str(li?.unit).slice(0, 20),
                rate,
                amount: round2(quantity * rate),
            })
        }
        base = round2(lineItems.reduce((sum, li) => sum + li.amount, 0))
    } else {
        const total = money(b.totalAmount)
        if (total === null) return { error: "Enter a valid total amount in NPR." }
        base = round2(total)
    }

    // ---- optional adjustments ----
    const discount = money(b.discount)
    const otherCharges = money(b.otherCharges)
    const taxPercent = money(b.taxPercent) // 0 = VAT not applicable
    if (discount === null) return { error: "Discount must be a valid amount, not negative." }
    if (otherCharges === null) return { error: "Additional charges must be a valid amount, not negative." }
    if (taxPercent === null || taxPercent > 100) return { error: "VAT must be between 0 and 100%." }
    if (discount > base) return { error: "The discount can’t be more than the price." }

    const afterDiscount = round2(base - discount)
    const taxAmount = round2((afterDiscount * taxPercent) / 100)
    const grandTotal = round2(afterDiscount + taxAmount + otherCharges)

    if (needsAmount && grandTotal <= 0) return { error: "Enter your total quotation amount." }

    // ---- materials ----
    const materialsRaw = str(b.materialsResponsibility)
    if (!(MATERIALS_OPTIONS as readonly string[]).includes(materialsRaw)) {
        return { error: "Choose who supplies the materials." }
    }
    const materialsResponsibility = materialsRaw as MaterialsResponsibility

    // ---- work details ----
    const inclusions = str(b.inclusions).slice(0, 2000)
    if (!inclusions) return { error: "Tell the customer what is included in your quotation." }

    // ---- timeline & payment ----
    const estimatedDuration = str(b.estimatedDuration).slice(0, 60)
    // Optional only when a site inspection is needed first.
    if (needsAmount && !estimatedDuration) return { error: "Enter the estimated completion duration." }

    const advance = money(b.advancePaymentPercent)
    if (advance === null || advance > 100) return { error: "Advance payment must be between 0 and 100%." }

    const validityRaw = b.validityDays === "" || b.validityDays == null ? 7 : Number(b.validityDays)
    if (!Number.isInteger(validityRaw) || validityRaw < 1 || validityRaw > 90) {
        return { error: "Quotation validity must be a whole number of days from 1 to 90." }
    }

    const startDate = str(b.startDate).slice(0, 10)
    if (startDate && (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || Number.isNaN(new Date(startDate).getTime()))) {
        return { error: "Enter a valid start date." }
    }

    if (b.declarationAccepted !== true) {
        return { error: "Please confirm the quotation information before submitting." }
    }

    return {
        value: {
            pricingMode,
            priceNote: str(b.priceNote).slice(0, 300),
            inspectionStatus,
            materialsResponsibility,
            materialsNote: materialsResponsibility === "shared" ? str(b.materialsNote).slice(0, 300) : "",
            lineItems,
            subtotal: base,
            discount,
            taxPercent,
            taxAmount,
            otherCharges,
            grandTotal,
            inclusions,
            exclusions: str(b.exclusions).slice(0, 2000),
            workNotes: str(b.workNotes).slice(0, 2000),
            estimatedDuration,
            startDate,
            advancePaymentPercent: advance,
            paymentSchedule: str(b.paymentSchedule).slice(0, 1000),
            validityDays: validityRaw,
            warranty: str(b.warranty).slice(0, 300),
            additionalNotes: str(b.additionalNotes).slice(0, 2000),
        },
    }
}


// ---------------------------------------------------------------------------
// Service request forms (what the customer fills in on /post-project)
//
// Every service shares the same basic fields (title, description, location, budget,
// start date, urgency, photos) and has its own "details" parser. To add a service,
// write a parser and list it in SERVICE_PARSERS.
// Keep the option lists in sync with PostProject.jsx.
// ---------------------------------------------------------------------------
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

const removePhoto = (name?: string | null) => {
    if (!name) return
    fs.unlink(path.join(UPLOAD_DIR, path.basename(name)), () => {})
}

type Parsed<T> = { error: string } | { value: T }
type ServiceDetails = {
    subtype: string
    details: Record<string, unknown>
    allowsReferencePhotos?: boolean // true when the customer chose to upload reference photos
}

const URGENCIES = ["Flexible", "Within a Week", "As Soon As Possible"]

function parseCommon(d: any): Parsed<{
    title: string
    shortDescription: string
    location: string
    budget?: number
    startDate: string
    urgency: string
}> {
    const title = text(d.title, 100)
    if (!title) return { error: "Enter a project title." }

    const shortDescription = text(d.shortDescription, 1000)
    if (!shortDescription) return { error: "Describe the work you need." }

    const location = text(d.location, 150)
    if (!location) return { error: "Enter the location or area." }

    let budget: number | undefined
    if (d.budget !== "" && d.budget != null) {
        const n = Number(String(d.budget).replace(/,/g, ""))
        if (!Number.isFinite(n) || n <= 0 || n > 100_000_000) {
            return { error: "Enter a valid budget in NPR, or leave it empty." }
        }
        budget = Math.round(n)
    }

    const startDate = text(d.startDate, 10)
    if (startDate && (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || Number.isNaN(new Date(startDate).getTime()))) {
        return { error: "Enter a valid start date." }
    }

    const urgency = text(d.urgency, 30) || "Flexible"
    if (!URGENCIES.includes(urgency)) return { error: "Choose how urgent the job is." }

    return { value: { title, shortDescription, location, budget, startDate, urgency } }
}

// ---- Painting ----
const SURFACES = [
    "Bedroom",
    "Living Room",
    "Kitchen",
    "Bathroom",
    "Entire House",
    "Exterior Walls",
    "Office / Commercial Space",
    "Other",
]
// Surfaces where "number of rooms" makes sense
const ROOM_SURFACES = ["Bedroom", "Living Room", "Kitchen", "Bathroom", "Entire House", "Office / Commercial Space"]
const WALL_AREAS = ["Below 500 sq. ft.", "500–1,000 sq. ft.", "1,000–2,000 sq. ft.", "Above 2,000 sq. ft.", "I don't know"]
const PAINTING_TYPES = ["New Painting", "Repainting", "Touch-up / Repair"]
const PAINT_TYPES = ["Emulsion", "Distemper", "Enamel", "Not Sure"]

function parsePainting(d: any): Parsed<ServiceDetails> {
    const surfaces: string[] = Array.isArray(d.surfaces)
        ? [...new Set<string>(d.surfaces.filter((s: unknown) => typeof s === "string" && SURFACES.includes(s)))]
        : []
    if (surfaces.length === 0) return { error: "Select what needs painting." }

    const otherSurface = surfaces.includes("Other") ? text(d.otherSurface, 100) : ""
    if (surfaces.includes("Other") && !otherSurface) return { error: "Tell us what else needs painting." }

    let rooms: number | undefined
    if (surfaces.some((s) => ROOM_SURFACES.includes(s)) && d.rooms !== "" && d.rooms != null) {
        const n = Number(d.rooms)
        if (!Number.isInteger(n) || n < 1 || n > 50) return { error: "Number of rooms must be a whole number from 1 to 50." }
        rooms = n
    }

    const wallArea = text(d.wallArea, 40)
    if (wallArea && !WALL_AREAS.includes(wallArea)) return { error: "Choose a valid wall area." }

    const paintingType = text(d.paintingType, 40)
    if (!PAINTING_TYPES.includes(paintingType)) return { error: "Select the type of painting." }

    const paintType = text(d.paintType, 40)
    if (paintType && !PAINT_TYPES.includes(paintType)) return { error: "Choose a valid paint type." }

    return {
        value: {
            subtype: paintingType,
            details: {
                surfaces,
                ...(otherSurface ? { otherSurface } : {}),
                ...(rooms ? { rooms } : {}),
                ...(wallArea ? { wallArea } : {}),
                paintingType,
                ...(paintType ? { paintType } : {}),
            },
        },
    }
}

// ---- Tiling and Flooring ----
const TILING_TARGETS = ["Floor", "Wall", "Bathroom", "Kitchen", "Living room", "Balcony", "Other"]
const TILING_WORK_TYPES = ["New installation", "Replacement", "Repair"]
const TILING_SIZES = ["Below 100 sq. ft.", "100–300 sq. ft.", "300–500 sq. ft.", "Above 500 sq. ft.", "I don't know"]
const SURFACE_CONDITIONS = ["Bare surface", "Existing tiles", "Damaged/cracked surface", "Other / Not sure"]
const TILE_MATERIALS = ["Ceramic", "Porcelain", "Marble", "Granite", "Wooden flooring", "Not sure"]
const REMOVAL_OPTIONS = ["Yes", "No", "Not sure"]

function parseTiling(d: any): Parsed<ServiceDetails> {
    const areas: string[] = Array.isArray(d.tilingAreas)
        ? [...new Set<string>(d.tilingAreas.filter((a: unknown) => typeof a === "string" && TILING_TARGETS.includes(a)))]
        : []
    if (areas.length === 0) return { error: "Select what needs tiling or flooring." }
    const otherArea = areas.includes("Other") ? text(d.tilingOther, 100) : ""
    if (areas.includes("Other") && !otherArea) return { error: "Tell us what else needs tiling or flooring." }

    const workType = text(d.tilingWorkType, 40)
    if (!TILING_WORK_TYPES.includes(workType)) return { error: "Select the type of work." }

    const areaSize = text(d.tilingSize, 40)
    if (areaSize && !TILING_SIZES.includes(areaSize)) return { error: "Choose a valid area size." }

    const surfaceCondition = text(d.surfaceCondition, 60)
    if (surfaceCondition && !SURFACE_CONDITIONS.includes(surfaceCondition)) {
        return { error: "Choose a valid surface condition." }
    }

    const preferredMaterial = text(d.tileMaterial, 40)
    if (preferredMaterial && !TILE_MATERIALS.includes(preferredMaterial)) return { error: "Choose a valid material." }

    const removal = text(d.removal, 20)
    if (removal && !REMOVAL_OPTIONS.includes(removal)) return { error: "Choose a valid answer for flooring removal." }

    return {
        value: {
            subtype: workType,
            details: {
                areas,
                ...(otherArea ? { otherArea } : {}),
                workType,
                ...(areaSize ? { areaSize } : {}),
                ...(surfaceCondition ? { surfaceCondition } : {}),
                ...(preferredMaterial ? { preferredMaterial } : {}),
                ...(removal ? { removal } : {}),
            },
        },
    }
}

// ---- Carpentry and Woodwork ----
const CARPENTRY_WORK = ["Door", "Window", "Wardrobe", "Kitchen cabinet", "Furniture", "Wooden partition", "Repair", "Other"]
const CARPENTRY_TYPES = ["New installation", "Repair", "Replacement", "Custom-made"]
const CARPENTRY_MATERIALS = ["Solid wood", "Plywood", "MDF", "Laminate", "Not sure"]
const YES_NO = ["Yes", "No"]
const REFERENCE_OPTIONS = ["Upload photo", "No"]

// "" -> undefined, a positive number up to 1000 -> number, anything else -> NaN
function parseMeasurement(v: unknown) {
    if (v === "" || v == null) return undefined
    const n = Number(v)
    return Number.isFinite(n) && n > 0 && n <= 1000 ? Math.round(n * 10) / 10 : NaN
}

function parseCarpentry(d: any): Parsed<ServiceDetails> {
    const work: string[] = Array.isArray(d.carpentryWork)
        ? [...new Set<string>(d.carpentryWork.filter((w: unknown) => typeof w === "string" && CARPENTRY_WORK.includes(w)))]
        : []
    if (work.length === 0) return { error: "Select the type of work that is needed." }
    const otherWork = work.includes("Other") ? text(d.carpentryOther, 100) : ""
    if (work.includes("Other") && !otherWork) return { error: "Tell us what else you need." }

    const workType = text(d.carpentryType, 40)
    if (!CARPENTRY_TYPES.includes(workType)) return { error: "Select the type of work." }

    let itemCount: number | undefined
    if (d.carpentryItems !== "" && d.carpentryItems != null) {
        const n = Number(d.carpentryItems)
        if (!Number.isInteger(n) || n < 1 || n > 100) return { error: "Number of items must be a whole number from 1 to 100." }
        itemCount = n
    }

    const hasMeasurements = text(d.hasMeasurements, 5)
    if (hasMeasurements && !YES_NO.includes(hasMeasurements)) return { error: "Choose Yes or No for measurements." }
    let length: number | undefined
    let width: number | undefined
    let height: number | undefined
    if (hasMeasurements === "Yes") {
        length = parseMeasurement(d.lengthFt)
        width = parseMeasurement(d.widthFt)
        height = parseMeasurement(d.heightFt)
        if ([length, width, height].some((m) => Number.isNaN(m))) {
            return { error: "Measurements must be numbers greater than 0, or left empty." }
        }
    }

    const preferredMaterial = text(d.carpentryMaterial, 40)
    if (preferredMaterial && !CARPENTRY_MATERIALS.includes(preferredMaterial)) return { error: "Choose a valid material." }

    const referenceDesign = text(d.referenceDesign, 20)
    if (referenceDesign && !REFERENCE_OPTIONS.includes(referenceDesign)) return { error: "Choose a valid reference design option." }

    return {
        value: {
            subtype: workType,
            allowsReferencePhotos: referenceDesign === "Upload photo",
            details: {
                workNeeded: work,
                ...(otherWork ? { otherWork } : {}),
                workType,
                ...(itemCount ? { itemCount } : {}),
                ...(hasMeasurements ? { hasMeasurements } : {}),
                ...(length ? { length } : {}),
                ...(width ? { width } : {}),
                ...(height ? { height } : {}),
                ...(preferredMaterial ? { preferredMaterial } : {}),
                ...(referenceDesign ? { referenceDesign: referenceDesign === "Upload photo" ? "Photos attached" : "No" } : {}),
            },
        },
    }
}

// ---- Electrical Works ----
const ELECTRICAL_WORK = [
    "New wiring",
    "Light installation",
    "Fan installation",
    "Switch/socket installation",
    "Repair",
    "Inspection",
    "Other",
]
const ELECTRICAL_WHERE = ["Bedroom", "Living room", "Kitchen", "Bathroom", "Entire house", "Office", "Other"]
const ELECTRICAL_POINTS = ["1–5", "6–10", "11–20", "Above 20", "I don't know"]
const ELECTRICAL_TYPES = ["New installation", "Repair", "Replacement"]
const ELECTRICAL_MATERIALS = ["Yes", "No", "Some materials available", "Not sure"]
const PROBLEM_OPTIONS = ["Yes", "No", "Not sure"]

function parseElectrical(d: any): Parsed<ServiceDetails> {
    const work: string[] = Array.isArray(d.electricalWork)
        ? [...new Set<string>(d.electricalWork.filter((w: unknown) => typeof w === "string" && ELECTRICAL_WORK.includes(w)))]
        : []
    if (work.length === 0) return { error: "Select the type of electrical work needed." }
    const otherWork = work.includes("Other") ? text(d.electricalWorkOther, 100) : ""
    if (work.includes("Other") && !otherWork) return { error: "Tell us what else you need." }

    const locations: string[] = Array.isArray(d.electricalWhere)
        ? [...new Set<string>(d.electricalWhere.filter((w: unknown) => typeof w === "string" && ELECTRICAL_WHERE.includes(w)))]
        : []
    if (locations.length === 0) return { error: "Select where the work is needed." }
    const otherLocation = locations.includes("Other") ? text(d.electricalWhereOther, 100) : ""
    if (locations.includes("Other") && !otherLocation) return { error: "Tell us where else the work is needed." }

    const pointCount = text(d.electricalPoints, 20)
    if (pointCount && !ELECTRICAL_POINTS.includes(pointCount)) return { error: "Choose a valid number of points." }

    const workType = text(d.electricalType, 30)
    if (!ELECTRICAL_TYPES.includes(workType)) return { error: "Select whether this is new installation, repair or replacement." }

    const materialsAvailable = text(d.electricalMaterials, 40)
    if (materialsAvailable && !ELECTRICAL_MATERIALS.includes(materialsAvailable)) {
        return { error: "Choose a valid answer for materials." }
    }

    const existingProblem = text(d.electricalProblem, 20)
    if (existingProblem && !PROBLEM_OPTIONS.includes(existingProblem)) return { error: "Choose a valid answer for the existing problem." }
    const problemDescription = existingProblem === "Yes" ? text(d.electricalProblemText, 300) : ""

    return {
        value: {
            subtype: workType,
            details: {
                workNeeded: work,
                ...(otherWork ? { otherWork } : {}),
                locations,
                ...(otherLocation ? { otherLocation } : {}),
                ...(pointCount ? { pointCount } : {}),
                workType,
                ...(materialsAvailable ? { materialsAvailable } : {}),
                ...(existingProblem ? { existingProblem } : {}),
                ...(problemDescription ? { problemDescription } : {}),
            },
        },
    }
}

// ---- Plumbing Installation ----
const PLUMBING_WORK = [
    "Pipe installation",
    "Leak repair",
    "Tap installation",
    "Sink installation",
    "Toilet installation",
    "Shower installation",
    "Water tank installation",
    "Drainage work",
    "Other",
]
const PLUMBING_WHERE = ["Bathroom", "Kitchen", "Outdoor", "Entire house", "Other"]
const PLUMBING_TYPES = ["New installation", "Repair", "Replacement"]
const PLUMBING_CONDITIONS = ["New construction", "Existing plumbing", "Damaged/leaking", "Not sure"]
const PLUMBING_MATERIALS = ["Yes", "No", "Some available", "Not sure"]

function parsePlumbing(d: any): Parsed<ServiceDetails> {
    const work: string[] = Array.isArray(d.plumbingWork)
        ? [...new Set<string>(d.plumbingWork.filter((w: unknown) => typeof w === "string" && PLUMBING_WORK.includes(w)))]
        : []
    if (work.length === 0) return { error: "Select the type of plumbing work needed." }
    const otherWork = work.includes("Other") ? text(d.plumbingWorkOther, 200) : ""
    if (work.includes("Other") && !otherWork) return { error: "Please describe the work." }

    const locations: string[] = Array.isArray(d.plumbingWhere)
        ? [...new Set<string>(d.plumbingWhere.filter((w: unknown) => typeof w === "string" && PLUMBING_WHERE.includes(w)))]
        : []
    if (locations.length === 0) return { error: "Select where the work is needed." }
    const otherLocation = locations.includes("Other") ? text(d.plumbingWhereOther, 100) : ""
    if (locations.includes("Other") && !otherLocation) return { error: "Tell us where else the work is needed." }

    const workType = text(d.plumbingType, 30)
    if (!PLUMBING_TYPES.includes(workType)) return { error: "Select whether this is new installation, repair or replacement." }

    const currentCondition = text(d.plumbingCondition, 40)
    if (currentCondition && !PLUMBING_CONDITIONS.includes(currentCondition)) return { error: "Choose a valid current condition." }

    const materialsAvailable = text(d.plumbingMaterials, 30)
    if (materialsAvailable && !PLUMBING_MATERIALS.includes(materialsAvailable)) {
        return { error: "Choose a valid answer for fixtures and materials." }
    }

    let fixtureCount: number | undefined
    if (d.plumbingCount !== "" && d.plumbingCount != null) {
        const n = Number(d.plumbingCount)
        if (!Number.isInteger(n) || n < 1 || n > 100) return { error: "Number of fixtures must be a whole number from 1 to 100." }
        fixtureCount = n
    }

    return {
        value: {
            subtype: workType,
            details: {
                workNeeded: work,
                ...(otherWork ? { otherWork } : {}),
                locations,
                ...(otherLocation ? { otherLocation } : {}),
                workType,
                ...(currentCondition ? { currentCondition } : {}),
                ...(materialsAvailable ? { materialsAvailable } : {}),
                ...(fixtureCount ? { fixtureCount } : {}),
            },
        },
    }
}

const SERVICE_PARSERS: Record<string, (d: any) => Parsed<ServiceDetails>> = {
    Painting: parsePainting,
    "Tiling and Flooring": parseTiling,
    "Carpentry and Woodwork": parseCarpentry,
    "Electrical Works": parseElectrical,
    "Plumbing Installation": parsePlumbing,
}

export default class ProjectController {

    // POST /projects/post-project   (multipart/form-data)
    //   data    JSON string with the form's fields (including "service")
    //   photos  up to 8 images (optional)
    // CHANGED: only known fields are saved. Before, the whole request body went into the
    // database, so a customer could set things like status or applicants themselves.
    create = async (req: Request, res: Response, next: NextFunction) => {
        // multer .fields() gives { photos: [...], referencePhotos: [...] }
        const rawFiles = (req as any).files
        const uploaded: Record<string, Express.Multer.File[]> = Array.isArray(rawFiles) ? { photos: rawFiles } : rawFiles ?? {}
        const photoFiles = uploaded.photos ?? []
        const referenceFiles = uploaded.referencePhotos ?? []
        const files = [...photoFiles, ...referenceFiles]
        const discard = () => files.forEach((f) => fs.unlink(f.path, () => {}))
        try {
            const ownerId = (req as AuthRequest).LoggedInUserDetail?.id
            if (!ownerId) {
                discard()
                return res.status(401).json({ message: "Unauthorized" })
            }

            let raw: any
            try {
                raw = JSON.parse(req.body?.data ?? "")
            } catch {
                discard()
                return res.status(400).json({ message: "Invalid form data." })
            }
            if (!raw || typeof raw !== "object") {
                discard()
                return res.status(400).json({ message: "Invalid form data." })
            }

            // Older clients don't send a service; they only ever posted painting jobs.
            const service = typeof raw.service === "string" && raw.service ? raw.service : "Painting"
            const parseService = Object.prototype.hasOwnProperty.call(SERVICE_PARSERS, service)
                ? SERVICE_PARSERS[service]
                : undefined
            if (!parseService) {
                discard()
                return res.status(400).json({ message: "This service isn't available yet." })
            }

            const common = parseCommon(raw)
            if ("error" in common) {
                discard()
                return res.status(400).json({ message: common.error })
            }
            const svc = parseService(raw)
            if ("error" in svc) {
                discard()
                return res.status(400).json({ message: svc.error })
            }
            const c = common.value

            // Reference photos only belong to services that ask for them (carpentry).
            const keptReference = svc.value.allowsReferencePhotos ? referenceFiles : []
            if (!svc.value.allowsReferencePhotos) referenceFiles.forEach((f) => fs.unlink(f.path, () => {}))
            const toStored = (f: Express.Multer.File) => ({
                originalName: f.originalname,
                fileName: f.filename,
                size: f.size,
                destination: "uploads", // relative on purpose
            })

            const project = await ProjectModel.create({
                title: c.title,
                projectType: service,
                constructionType: svc.value.subtype,
                shortDescription: c.shortDescription,
                address: c.location,
                requirements: [service],
                details: { [service]: svc.value.details },
                budgetMin: c.budget,
                budgetMax: c.budget,
                startDate: c.startDate || undefined,
                // validated against URGENCIES above; the model types it as that exact list
                urgency: c.urgency as "Flexible" | "Within a Week" | "As Soon As Possible",
                photos: photoFiles.map(toStored),
                referencePhotos: keptReference.map(toStored),
                owner: ownerId,
            })

            return res.status(201).json(project)
        } catch (exception) {
            discard()
            next(exception)
        }
    }

    getMyProjects = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const ownerId = (req as AuthRequest).LoggedInUserDetail?.id

            if (!ownerId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const projects: any[] = await ProjectModel.find({ owner: ownerId }).sort({ createdAt: -1 }).lean()

            // Attach the customer's review of the contractor, so the dashboard knows whether to ask for one.
            const reviews: any[] = await ReviewModel.find({ project: { $in: projects.map((p) => p._id) } })
                .select("project rating comment wouldHireAgain createdAt")
                .lean()
            const reviewByProject = new Map(reviews.map((r) => [String(r.project), r]))

            return res.status(200).json(
                projects.map((p) => ({ ...p, review: reviewByProject.get(String(p._id)) ?? null }))
            )
        } catch (exception) {
            next(exception)
        }
    }


    // Contractors browse all open jobs, not just one customer's —
    // deliberately unscoped by owner, unlike getMyProjects.
    getOpenProjects = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const projects = await ProjectModel.find({ status: "open" })
                .populate("owner", "firstName lastName")
                .sort({ createdAt: -1 })
            return res.status(200).json(projects)
        } catch (exception) {
            next(exception)
        }
    }

    // Contractor applies to an open job with a full quotation. The quotation
    // is saved in its own collection and linked to the project's owner so the
    // customer can be notified. Reapplying is a no-op (the first quotation is
    // kept), so the frontend can call this freely.
    applyToProject = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const contractorId = (req as AuthRequest).LoggedInUserDetail?.id

            if (!contractorId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const rawId = req.params.id
            const projectId = Array.isArray(rawId) ? rawId[0] : rawId
            if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
                return res.status(400).json({ message: "Invalid project id" })
            }

            // Contractor details come from the account, never from the request body.
            const contractor = await Usermodel.findById(contractorId).select(
                "firstName lastName businessName phone email role address serviceCity"
            )
            if (!contractor) {
                return res.status(401).json({ message: "Unauthorized" })
            }
            if (contractor.role !== "contractor") {
                return res.status(403).json({ message: "Only contractor accounts can submit quotations" })
            }

            const project = await ProjectModel.findById(projectId)
            if (!project) {
                return res.status(404).json({ message: "Project not found" })
            }

            if (project.status !== "open") {
                return res.status(400).json({ message: "This project is no longer accepting applications" })
            }

            const parsed = buildQuotation(req.body)
            if ("error" in parsed) {
                return res.status(400).json({ message: parsed.error })
            }
            const q = parsed.value

            // Client name comes from the project owner (name only, no contact details).
            const owner = await Usermodel.findById(project.owner).select("firstName lastName")

            const fullName = [contractor.firstName, contractor.lastName].filter(Boolean).join(" ")
            const contractorAddress = [
                (contractor as any).address?.address,
                (contractor as any).address?.city || (contractor as any).serviceCity,
            ]
                .filter(Boolean)
                .join(", ")

            const now = new Date()
            const quotationDate = now.toISOString().slice(0, 10)
            const validUntil = new Date(now.getTime() + q.validityDays * 86_400_000)
                .toISOString()
                .slice(0, 10)
            const quotationNumber = `QT-${now.getFullYear()}-${String(
                Math.floor(Math.random() * 1_000_000)
            ).padStart(6, "0")}`

            // Only a first quotation notifies the customer; reapplying is a no-op.
            const isFirstQuotation = !(await QuotationModel.exists({
                project: project._id,
                contractor: contractorId,
            }))

            // $setOnInsert + upsert => only created if this contractor has no
            // quotation on this project yet. Reapplying keeps the first one.
            const savedQuotation: any = await QuotationModel.findOneAndUpdate(
                { project: project._id, contractor: contractorId },
                {
                    $setOnInsert: {
                        ...q,
                        contractorInfo: {
                            businessName: contractor.businessName || fullName,
                            contactPerson: fullName,
                            phone: contractor.phone || "",
                            email: contractor.email || "",
                            address: contractorAddress,
                        },
                        quotationNumber,
                        quotationDate,
                        validUntil,
                        client: {
                            name: [owner?.firstName, owner?.lastName].filter(Boolean).join(" "),
                            contact: "",
                        },
                        projectTitle: project.title,
                        siteLocation: [project.address, project.city, project.province]
                            .filter(Boolean)
                            .join(", "),
                        serviceCategory: project.projectType,
                        declarationAccepted: true,
                        project: project._id,
                        contractor: contractorId,
                        customer: project.owner,
                        seenByCustomer: false,
                    },
                },
                { upsert: true, returnDocument: "after", runValidators: true }
            )

            if (isFirstQuotation) {
                await notifyUsers([
                    {
                        user: project.owner,
                        type: "new_quotation",
                        title: "New quotation received",
                        message: `${contractor.businessName || fullName} sent a quotation for "${project.title}".`,
                        project: project._id,
                        quotation: savedQuotation?._id,
                    },
                ])
            }

            const alreadyApplied = project.applicants.some(
                (applicantId) => applicantId.toString() === contractorId
            )
            if (!alreadyApplied) {
                project.applicants.push(new mongoose.Types.ObjectId(contractorId))
                await project.save()
            }

            return res.status(200).json(project)
        } catch (exception) {
            next(exception)
        }
    }

    getById = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const project = await ProjectModel.findById(req.params.id)
            if (!project) {
                return res.status(404).json({ message: "Project not found" })
            }
            return res.status(200).json(project)
        } catch (exception) {
            next(exception)
        }
    }

    deleteProject = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const ownerId = (req as AuthRequest).LoggedInUserDetail?.id

            if (!ownerId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const rawId = req.params.id
            const projectId = Array.isArray(rawId) ? rawId[0] : rawId

            if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
                return res.status(400).json({ message: "Invalid project id" })
            }

            const project = await ProjectModel.findOneAndDelete({
                _id: projectId,
                owner: ownerId,
            })

            if (!project) {
                return res.status(404).json({ message: "Project not found" })
            }

            await QuotationModel.deleteMany({ project: project._id })
            ;(project.photos ?? []).forEach((p: any) => removePhoto(p?.fileName))
            ;((project as any).referencePhotos ?? []).forEach((p: any) => removePhoto(p?.fileName))

            return res.status(200).json({ message: "Project deleted" })
        } catch (exception) {
            next(exception)
        }
    }

    // ---------- Work completion ----------

    // The selected contractor reports that the work is finished. Also used again after the
    // customer asked for a revision. The customer is notified and asked to review the work.
    markCompleted = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const contractorId = (req as AuthRequest).LoggedInUserDetail?.id
            if (!contractorId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const rawId = req.params.id
            const projectId = Array.isArray(rawId) ? rawId[0] : rawId
            if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
                return res.status(400).json({ message: "Invalid project id" })
            }

            const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 500) : ""

            // Matches only the selected contractor, on a job that is under way, after they
            // confirmed it. Older projects have no "response" field, which also matches.
            const filter: any = {
                _id: projectId,
                "contractor.user": contractorId,
                status: { $in: ["accepted", "assigned", "in_progress", "revision_required"] },
                "contractor.response": { $ne: "pending" },
            }
            const project = await ProjectModel.findOneAndUpdate(
                filter,
                {
                    $set: {
                        status: "awaiting_customer_approval",
                        completion: { requestedAt: new Date(), note },
                    },
                },
                { returnDocument: "after" }
            )

            if (!project) {
                return res
                    .status(400)
                    .json({ message: "You can't mark this project as completed right now." })
            }

            await notifyUsers([
                {
                    user: project.owner,
                    type: "work_completed",
                    title: "Work completed: please review",
                    message: `${project.contractor?.company || "Your contractor"} reported that the work on "${project.title}" is completed. Please review the work.`,
                    project: project._id,
                },
            ])

            return res.status(200).json({ project })
        } catch (exception) {
            next(exception)
        }
    }

    // The customer answers the completion report:
    //   decision "confirm" -> the project is completed
    //   decision "issue"   -> the project needs a revision (a description is required)
    reviewCompletion = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = (req as AuthRequest).LoggedInUserDetail
            const customerId = user?.id
            if (!customerId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const rawId = req.params.id
            const projectId = Array.isArray(rawId) ? rawId[0] : rawId
            if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
                return res.status(400).json({ message: "Invalid project id" })
            }

            const decision = req.body?.decision
            if (decision !== "confirm" && decision !== "issue") {
                return res.status(400).json({ message: "Choose confirm or report an issue." })
            }

            const description =
                typeof req.body?.description === "string" ? req.body.description.trim().slice(0, 500) : ""
            if (decision === "issue" && description.length < 5) {
                return res
                    .status(400)
                    .json({ message: "Please describe the issue so the contractor knows what to fix." })
            }

            // Only the owner, and only while the work is waiting for their review.
            const filter: any = { _id: projectId, owner: customerId, status: "awaiting_customer_approval" }
            const customerName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "The customer"

            const project =
                decision === "confirm"
                    ? await ProjectModel.findOneAndUpdate(
                          filter,
                          { $set: { status: "completed", "completion.confirmedAt": new Date() } },
                          { returnDocument: "after" }
                      )
                    : await ProjectModel.findOneAndUpdate(
                          filter,
                          {
                              $set: { status: "revision_required" },
                              $push: { revisions: { reason: description, reportedAt: new Date() } },
                          },
                          { returnDocument: "after" }
                      )

            if (!project) {
                return res.status(400).json({ message: "This project isn't waiting for your review." })
            }

            if (project.contractor?.user) {
                await notifyUsers([
                    decision === "confirm"
                        ? {
                              user: project.contractor.user,
                              type: "completion_confirmed" as const,
                              title: "Project completed",
                              message: `${customerName} confirmed that the work on "${project.title}" is completed.`,
                              project: project._id,
                          }
                        : {
                              user: project.contractor.user,
                              type: "revision_requested" as const,
                              title: "Revision required",
                              message: `${customerName} reported an issue with "${project.title}": ${description} Please fix it and mark the work as completed again.`,
                              project: project._id,
                          },
                ])
            }

            return res.status(200).json({ project })
        } catch (exception) {
            next(exception)
        }
    }

    // ---------- Review of the contractor ----------

    // After the customer confirmed the work, they rate the contractor once per project.
    // The contractor's average rating and review count are then recalculated from all reviews.
    reviewContractor = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = (req as AuthRequest).LoggedInUserDetail
            const customerId = user?.id
            if (!customerId) {
                return res.status(401).json({ message: "Unauthorized" })
            }

            const rawId = req.params.id
            const projectId = Array.isArray(rawId) ? rawId[0] : rawId
            if (!projectId || !mongoose.Types.ObjectId.isValid(projectId)) {
                return res.status(400).json({ message: "Invalid project id" })
            }

            const rating = Number(req.body?.rating)
            if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
                return res.status(400).json({ message: "Choose a rating from 1 to 5 stars." })
            }
            const comment = typeof req.body?.comment === "string" ? req.body.comment.trim().slice(0, 1000) : ""
            const wouldHireAgain = req.body?.wouldHireAgain !== false

            const project = await ProjectModel.findOne({ _id: projectId, owner: customerId })
            if (!project) {
                return res.status(404).json({ message: "Project not found" })
            }
            if (project.status !== "completed" || !project.contractor?.user) {
                return res.status(400).json({ message: "You can review the contractor once the project is completed." })
            }
            if (await ReviewModel.exists({ project: project._id })) {
                return res.status(400).json({ message: "You already reviewed this project." })
            }

            const contractorId = project.contractor.user
            try {
                await ReviewModel.create({
                    project: project._id,
                    contractor: contractorId,
                    customer: customerId,
                    rating,
                    comment,
                    wouldHireAgain,
                })
            } catch (error: any) {
                // Two quick clicks: the unique index on "project" stops the second one.
                if (error?.code === 11000) {
                    return res.status(400).json({ message: "You already reviewed this project." })
                }
                throw error
            }

            // Keep the contractor's stored rating in step with their reviews.
            const [stats] = await ReviewModel.aggregate([
                { $match: { contractor: contractorId } },
                { $group: { _id: null, count: { $sum: 1 }, average: { $avg: "$rating" } } },
            ])
            if (stats) {
                await Usermodel.updateOne(
                    { _id: contractorId },
                    { $set: { "rating.average": Math.round(stats.average * 10) / 10, "rating.count": stats.count } }
                )
            }

            const customerName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "A customer"
            await notifyUsers([
                {
                    user: contractorId,
                    type: "review_received",
                    title: "You received a review",
                    message: `${customerName} rated you ${rating} ${rating === 1 ? "star" : "stars"} for "${project.title}".`,
                    project: project._id,
                },
            ])

            return res.status(201).json({ ok: true })
        } catch (exception) {
            next(exception)
        }
    }

    // Public (no auth): latest projects for the homepage.
    // FIXED: the select list now includes photos, address and shortDescription. Before, the
    // homepage never received them, so cards showed no photo, no location and no description.
    getRecentProjects = async (req: Request, res: Response, next: NextFunction) => {
        try {
            // Only projects that still accept quotations. Once a customer selects a contractor
            // (status "accepted") the card leaves the homepage, and it comes back if the contractor declines.
            const projects = await ProjectModel.find({ status: "open" })
                .select(
                    "title projectType shortDescription address city province budgetMin budgetMax status photos createdAt"
                )
                .sort({ createdAt: -1 })
                .limit(4)
                .lean()

            res.json({ data: projects })
        } catch (error) {
            next(error)
        }
    }
}