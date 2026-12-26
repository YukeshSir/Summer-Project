import z from "zod"


const PROJECT_TYPES = [
    "Painting",
    "Plumbing",
    "Electrical",
    "Carpentry",
    "Flooring & Tiling",
    "Masonry & Plastering",
    "Roofing",
    "Waterproofing",
    "Renovation / Remodeling",
] as const

const CONSTRUCTION_TYPES = [
    "Repair / Fix",
    "New Installation",
    "Renovation / Remodeling",
    "Full Redo of this area",
    "Maintenance / Servicing",
] as const

const REQUIREMENT_OPTIONS = [
    "Painting",
    "Plumbing",
    "Electrical",
    "Carpentry",
    "Flooring & Tiling",
    "Masonry & Plastering",
    "Roofing",
    "Waterproofing",
    "Renovation / Remodeling",
] as const

const ProjectSchema = z.object({
    
    title: z.string().min(1, "Title is required").max(200),
    projectType: z.enum(PROJECT_TYPES, {
        message: "Select a valid project type",
    }),
    constructionType: z.enum(CONSTRUCTION_TYPES, {
        message: "Select a valid construction type",
    }),
    shortDescription: z.string().min(1, "Description is required").max(1000),


    address: z.string().min(1, "Address is required"),
    city: z.string().min(1, "City is required"),
    province: z.string().min(1, "Province is required"),
    landArea: z.string().optional(),

 
    builtUpArea: z.string().optional(),
    floors: z.string().optional(),

 
    requirements: z
        .array(z.enum(REQUIREMENT_OPTIONS))
        .min(1, "Select at least one requirement"),

    // Per-trade work details from the "Work Details" step, e.g.
    // { Painting: { scope: "Entire house", areaSqft: "1200" }, ... }
    // Zod strips unknown keys, so this MUST be listed here or it is
    // silently dropped before it reaches the database.
    details: z
        .record(
            z.string(),
            z.record(z.string(), z.union([z.string(), z.number()]))
        )
        .optional(),


    budgetMin: z.coerce
        .number({ message: "Minimum budget must be a number" })
        .positive("Minimum budget must be greater than 0"),
    budgetMax: z.coerce
        .number({ message: "Maximum budget must be a number" })
        .positive("Maximum budget must be greater than 0"),
    startDate: z.string().optional(),
    duration: z.string().optional(),
}).refine((data) => data.budgetMax >= data.budgetMin, {
    message: "Maximum budget must be greater than or equal to minimum budget",
    path: ["budgetMax"],
})

export type ProjectInput = z.infer<typeof ProjectSchema>

export default ProjectSchema