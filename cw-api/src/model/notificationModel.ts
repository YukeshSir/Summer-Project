import mongoose, { Schema } from "mongoose"

// One row per notification, addressed to one user.
// Created by the controllers when something happens (see Notification-Controller.notifyUsers).

export const NOTIFICATION_TYPES = [
    "new_quotation", //        customer: a contractor sent a quotation
    "contractor_selected", //  customer: you selected a contractor
    "contractor_confirmed", // customer: the contractor accepted the job
    "contractor_declined", //  customer: the contractor declined the job
    "quotation_accepted", //   contractor: the customer selected you
    "customer_chose_other", // contractor: the customer selected someone else
    "project_reopened", //     contractor: the first choice declined, your quotation is active again
    "work_completed", //       customer: the contractor reports the work is finished, please review
    "completion_confirmed", // contractor: the customer confirmed the work, project completed
    "revision_requested", //   contractor: the customer reported an issue, fix it and report again
    "review_received", //      contractor: the customer rated and reviewed your work
] as const

const NotificationSchema = new Schema(
    {
        user: { type: Schema.Types.ObjectId, ref: "User", required: true },
        type: { type: String, enum: NOTIFICATION_TYPES, required: true },
        title: { type: String, required: true, maxlength: 120 },
        message: { type: String, default: "", maxlength: 500 },
        project: { type: Schema.Types.ObjectId, ref: "Project" },
        quotation: { type: Schema.Types.ObjectId, ref: "Quotation" },
        read: { type: Boolean, default: false },
    },
    { timestamps: true }
)

NotificationSchema.index({ user: 1, createdAt: -1 })
NotificationSchema.index({ user: 1, read: 1 })

const NotificationModel =
    mongoose.models.Notification || mongoose.model("Notification", NotificationSchema)

export default NotificationModel