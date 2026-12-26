import Router from "express"
import AuthCheck from "../middleware/Auth"
import UserController from "../controller/User-Controller"
import upload, { profileUpload } from "../middleware/upload"

const userRouter = Router()
const userCtrl = new UserController()

// ---- Public list for the landing page. Must stay above "/:id" so "featured" isn't read as an id.
userRouter.get("/featured", userCtrl.getFeaturedContractors)

// ---- Logged-in contractor. These MUST stay above "/:id", or Express would
// ---- read the word "me" as an id. AuthCheck runs before any file is accepted.
userRouter.get("/me", AuthCheck(), userCtrl.getMyProfile)
userRouter.put("/me/profile", AuthCheck(), profileUpload, userCtrl.saveProfile)
userRouter.patch("/me", AuthCheck(), userCtrl.updateMe)
userRouter.post("/me/image", AuthCheck(), upload.single("image"), userCtrl.uploadImage)
userRouter.post("/me/portfolio", AuthCheck(), upload.single("photo"), userCtrl.addPortfolioItem)
userRouter.delete("/me/portfolio/:itemId", AuthCheck(), userCtrl.deletePortfolioItem)
userRouter.delete("/me/qualifications/:itemId", AuthCheck(), userCtrl.deleteQualification)
userRouter.post("/me/verification", AuthCheck(), userCtrl.submitForVerification)

// ---- Admin only (the controller checks the role)
userRouter.patch("/:id/verification", AuthCheck(), userCtrl.adminSetVerification)
userRouter.get("/:id/verification", AuthCheck(), userCtrl.adminGetVerification)
userRouter.get("/:id/documents/:doc", AuthCheck(), userCtrl.adminDownloadDocument)

// ---- Logged-in users
userRouter.get("/:id/contact", AuthCheck(), userCtrl.getContact)

// ---- Public
userRouter.get("/:id", userCtrl.getById)

export default userRouter