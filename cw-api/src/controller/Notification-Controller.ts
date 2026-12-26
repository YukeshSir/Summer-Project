import { type NextFunction, type Request, type Response } from "express"
import mongoose from "mongoose"
import NotificationModel, { NOTIFICATION_TYPES } from "../model/notificationModel" // must match the file name exactly (src/model/notificationModel.ts)
import { AuthRequest } from "../types/Request"

type NotificationInput = {
    user: unknown
    type: (typeof NOTIFICATION_TYPES)[number]
    title: string
    message?: string
    project?: unknown
    quotation?: unknown
}

// Used by the other controllers. A failure here must never break the action that
// caused it (selecting a contractor, applying...), so errors are only logged.
export async function notifyUsers(items: NotificationInput[]) {
    if (items.length === 0) return
    try {
        await NotificationModel.insertMany(items)
    } catch (error) {
        console.error("Couldn't save notifications:", error)
    }
}

export default class NotificationController {
    // The logged-in user's latest notifications plus how many are unread.
    getMine = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const userId = (req as AuthRequest).LoggedInUserDetail?.id
            if (!userId) return res.status(401).json({ message: "Unauthorized" })

            const [data, unreadCount] = await Promise.all([
                NotificationModel.find({ user: userId }).sort({ createdAt: -1 }).limit(30).lean(),
                NotificationModel.countDocuments({ user: userId, read: false }),
            ])
            return res.status(200).json({ data, unreadCount })
        } catch (exception) {
            next(exception)
        }
    }

    markRead = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const userId = (req as AuthRequest).LoggedInUserDetail?.id
            if (!userId) return res.status(401).json({ message: "Unauthorized" })

            const id = req.params.id
            if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({ message: "Invalid notification id" })
            }

            // Scoped by user so nobody can touch someone else's notifications.
            await NotificationModel.updateOne({ _id: id, user: userId }, { $set: { read: true } })
            return res.status(200).json({ ok: true })
        } catch (exception) {
            next(exception)
        }
    }

    // Delete one notification. Only a read notification can be deleted, so nothing
    // new is lost by accident.
    remove = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const userId = (req as AuthRequest).LoggedInUserDetail?.id
            if (!userId) return res.status(401).json({ message: "Unauthorized" })

            const id = req.params.id
            if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({ message: "Invalid notification id" })
            }

            // Scoped by user so nobody can delete someone else's notifications.
            const notification: any = await NotificationModel.findOne({ _id: id, user: userId })
            if (!notification) return res.status(404).json({ message: "Notification not found" })
            if (!notification.read) {
                return res.status(400).json({ message: "Open this notification before deleting it." })
            }

            await NotificationModel.deleteOne({ _id: id, user: userId })
            return res.status(200).json({ ok: true })
        } catch (exception) {
            next(exception)
        }
    }

    // Delete every notification the user has already read.
    clearRead = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const userId = (req as AuthRequest).LoggedInUserDetail?.id
            if (!userId) return res.status(401).json({ message: "Unauthorized" })

            const result = await NotificationModel.deleteMany({ user: userId, read: true })
            return res.status(200).json({ deleted: result.deletedCount })
        } catch (exception) {
            next(exception)
        }
    }

    markAllRead = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const userId = (req as AuthRequest).LoggedInUserDetail?.id
            if (!userId) return res.status(401).json({ message: "Unauthorized" })

            await NotificationModel.updateMany({ user: userId, read: false }, { $set: { read: true } })
            return res.status(200).json({ ok: true })
        } catch (exception) {
            next(exception)
        }
    }
}