import Router from "express"
import AuthCheck from "../middleware/Auth"
import { projectPhotosUpload } from "../middleware/upload"
import ProjectController from "../controller/Project-Controller"
import QuotationController from "../controller/Quotation-Controller"
import NotificationController from "../controller/Notification-Controller"

const projectRouter = Router()
const projectCtrl = new ProjectController()
const quotationCtrl = new QuotationController()
const notificationCtrl = new NotificationController()

// Static routes first
projectRouter.get('/recent', projectCtrl.getRecentProjects)   // public, no auth
// CHANGED: multipart/form-data (text in a JSON field called "data", photos in "photos").
// The old zod ProjectSchema checked a JSON body, so it no longer applies here; the controller
// validates the painting form itself.
projectRouter.post('/post-project', AuthCheck(), projectPhotosUpload, projectCtrl.create)
projectRouter.get('/my-projects', AuthCheck(), projectCtrl.getMyProjects)
projectRouter.get('/open', AuthCheck(), projectCtrl.getOpenProjects)
projectRouter.get('/my-quotations', AuthCheck(), quotationCtrl.getMine)
projectRouter.get('/my-applications', AuthCheck(), quotationCtrl.getMyApplications)
projectRouter.patch('/quotations/:id/seen', AuthCheck(), quotationCtrl.markSeen)
projectRouter.post('/quotations/:id/respond', AuthCheck(), quotationCtrl.respondToSelection)
projectRouter.get('/notifications', AuthCheck(), notificationCtrl.getMine)
projectRouter.post('/notifications/read-all', AuthCheck(), notificationCtrl.markAllRead)
projectRouter.patch('/notifications/:id/read', AuthCheck(), notificationCtrl.markRead)
projectRouter.delete('/notifications/read', AuthCheck(), notificationCtrl.clearRead)
projectRouter.delete('/notifications/:id', AuthCheck(), notificationCtrl.remove)
projectRouter.post('/quotations/:id/select', AuthCheck(), quotationCtrl.selectQuotation)

// Dynamic routes last
projectRouter.post('/:id/apply', AuthCheck(), projectCtrl.applyToProject)
projectRouter.post('/:id/complete', AuthCheck(), projectCtrl.markCompleted)
projectRouter.post('/:id/completion-review', AuthCheck(), projectCtrl.reviewCompletion)
projectRouter.post('/:id/review', AuthCheck(), projectCtrl.reviewContractor)
projectRouter.get('/:id', AuthCheck(), projectCtrl.getById)
projectRouter.delete('/:id', AuthCheck(), projectCtrl.deleteProject)

export default projectRouter