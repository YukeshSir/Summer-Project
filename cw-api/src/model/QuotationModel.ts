import mongoose, { Schema } from "mongoose"

// NOTE: `ref` names below assume your models are registered as "Project" and
// "User". Nothing in the controllers populates them (quotations store
// snapshots of the names/titles instead), so a mismatch won't break anything,
// but change them if your model names differ.

const LineItemSchema = new Schema(
    {
        description: { type: String, required: true },
        quantity: { type: Number, default: 0 },
        unit: { type: String, default: "" },
        rate: { type: Number, default: 0 },
        amount: { type: Number, default: 0 },
    },
    { _id: false }
)

const QuotationSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
        contractor: { type: Schema.Types.ObjectId, ref: "User", required: true },
        customer: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },

        contractorInfo: {
            businessName: { type: String, default: "" },
            contactPerson: { type: String, default: "" },
            phone: { type: String, default: "" },
            email: { type: String, default: "" },
            address: { type: String, default: "" },
        },

        quotationNumber: { type: String, required: true },
        quotationDate: { type: String, default: "" },
        validUntil: { type: String, default: "" },

        client: {
            name: { type: String, default: "" },
            contact: { type: String, default: "" },
        },
        projectTitle: { type: String, default: "" },
        siteLocation: { type: String, default: "" },
        serviceCategory: { type: String, default: "" },

        // NEW (simplified quotation form)
        // simple   = one total price. detailed = itemised work items.
        pricingMode: { type: String, enum: ["simple", "detailed"], default: "detailed" },
        priceNote: { type: String, default: "" }, // short description of the price (simple mode)
        // final = reliable price, preliminary = may change after inspection,
        // inspection_required = contractor must visit the site first.
        inspectionStatus: {
            type: String,
            enum: ["final", "preliminary", "inspection_required"],
            default: "final",
        },

        // Who buys the materials. Older quotations don't have this.
        materialsResponsibility: { type: String, enum: ["contractor", "customer", "shared"] },
        materialsNote: { type: String, default: "" },

        lineItems: { type: [LineItemSchema], default: [] },
        subtotal: { type: Number, default: 0 },
        discount: { type: Number, default: 0 },
        taxPercent: { type: Number, default: 0 },
        taxAmount: { type: Number, default: 0 },
        otherCharges: { type: Number, default: 0 },
        grandTotal: { type: Number, default: 0 },

        paymentSchedule: { type: String, default: "" },
        advancePaymentPercent: { type: Number, default: 0 },
        estimatedCompletionDate: { type: String, default: "" }, // older quotations only
        // NEW: free text such as "2-3 days" or "1 week"
        estimatedDuration: { type: String, default: "" },
        startDate: { type: String, default: "" },
        validityDays: { type: Number, default: 7 },
        warranty: { type: String, default: "" },

        inclusions: { type: String, default: "" },
        exclusions: { type: String, default: "" },
        termsAndConditions: { type: String, default: "" },
        // NEW
        workNotes: { type: String, default: "" }, // extra explanation of the proposed work
        additionalNotes: { type: String, default: "" }, // notes for the customer

        declarationAccepted: { type: Boolean, default: false },
        contractorSignatureName: { type: String, default: "" },
        signedDate: { type: String, default: "" },

        // Drives the customer's notification badge.
        seenByCustomer: { type: Boolean, default: false },
        // Placeholder for a future accept/reject flow.
        status: {
            type: String,
            enum: ["submitted", "accepted", "rejected", "declined"],
            default: "submitted",
        },
        // "declined" = the selected contractor said no after being chosen.
        declineReason: { type: String, default: "" },
        respondedAt: { type: Date },
    },
    { timestamps: true }
)

// One quotation per contractor per project.
QuotationSchema.index({ project: 1, contractor: 1 }, { unique: true })

const QuotationModel =
    mongoose.models.Quotation || mongoose.model("Quotation", QuotationSchema)

export default QuotationModel