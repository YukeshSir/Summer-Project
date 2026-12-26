import { Router } from "express"
import authRouter from "./auth-router"
import projectRouter from "./project-router"
import userRouter from "./User-router"
const router = Router()

// CHANGED: mount the full auth router (it has BodyValidator on login/register and
// GET /auth/me) instead of the two bare routes that skipped validation.
router.use("/auth", authRouter)
router.use("/users", userRouter)
router.use("/projects", projectRouter)

export default router