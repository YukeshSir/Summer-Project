import mongoose from "mongoose";

const ProjectSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },

        projectType: {
            type: String,
            required: true,
        },

        // CHANGED: no longer required. The painting form stores its "type of painting"
        // here (New Painting / Repainting / Touch-up / Repair).
        constructionType: {
            type: String,
        },

        shortDescription: {
            type: String,
            required: true,
            maxlength: 1000,
        },

        address: {
            type: String,
            required: true,
        },

        // CHANGED: city and province are optional. The painting form asks for a single
        // "Location / Area" and stores it in `address`.
        city: {
            type: String,
        },

        province: {
            type: String,
        },

        landArea: {
            type: String,
        },

        builtUpArea: {
            type: String,
        },

        floors: {
            type: String,
        },

        requirements: {
            type: [String],
            default: [],
        },

        // Per-trade work details from the "Work Details" step, e.g.
        // { Painting: { scope: "Entire house", areaSqft: "1200" } }.
        // Mixed because each trade has different fields.
        details: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },

        // CHANGED: the budget is optional. When a customer enters one estimate,
        // budgetMin and budgetMax are both set to it. Empty means "not specified".
        budgetMin: {
            type: Number,
        },

        budgetMax: {
            type: Number,
        },

        startDate: {
            type: String,
        },

        duration: {
            type: String,
        },

        // NEW (painting form)
        urgency: {
            type: String,
            enum: ["Flexible", "Within a Week", "As Soon As Possible"],
        },

        // NEW: project photos (public images, served from /uploads)
        photos: {
            type: [
                {
                    originalName: String,
                    fileName: String,
                    size: Number,
                    destination: String,
                },
            ],
            default: [],
        },

        // NEW: reference photos (e.g. a carpentry design the customer likes). Written by
        // ProjectController.create; without this field Mongoose silently drops them.
        referencePhotos: {
            type: [
                {
                    originalName: String,
                    fileName: String,
                    size: Number,
                    destination: String,
                },
            ],
            default: [],
        },

        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        status: {
            type: String,
            // CHANGED: "assigned" added. selectQuotation sets it when the customer picks a contractor.
            // accepted = the customer selected a contractor (see contractor.response).
            // "assigned" is kept only so older projects still load.
            // Job flow: open -> accepted -> (in_progress) -> awaiting_customer_approval
            //   -> completed, or -> revision_required -> awaiting_customer_approval again.
            enum: [
                "open",
                "accepted",
                "assigned",
                "in_progress",
                "awaiting_customer_approval",
                "revision_required",
                "completed",
                "cancelled",
            ],
            default: "open",
        },

        // NEW: the contractor the customer selected (written by QuotationController.selectQuotation).
        // Without this field Mongoose silently drops the data, because the schema is strict.
        contractor: {
            user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            quotation: { type: mongoose.Schema.Types.ObjectId, ref: "Quotation" },
            company: String,
            managerName: String,
            phone: String,
            email: String,
            agreedAmount: Number,
            // pending = waiting for the contractor to accept or decline; confirmed = they accepted.
            response: { type: String, enum: ["pending", "confirmed"], default: "pending" },
            respondedAt: Date,
        },

        // NEW: the contractor reports the work as finished; the customer then confirms it.
        completion: {
            requestedAt: Date,
            note: String,
            confirmedAt: Date,
        },

        // NEW: every time the customer reported an issue (newest last).
        revisions: {
            type: [{ reason: String, reportedAt: Date }],
            default: [],
        },

    
        applicants: {
            type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
            default: [],
        },
    },
    {
        autoCreate: true,
        autoIndex: true,
        timestamps: true,
    }
);

const ProjectModel = mongoose.model("Project", ProjectSchema);

export default ProjectModel;