import Router from "express"
import AuthCheck from "../middleware/Auth"
import { BodyValidator } from "../middleware/Validator"
import AuthController from "../controller/Auth-Controller"
import LoginSchema, { RegisterSchema } from "../request/auth-request"
const authRouter =Router()
const authCtrl= new AuthController()

authRouter.post('/login',BodyValidator(LoginSchema),authCtrl.login)
authRouter.post('/register',BodyValidator(RegisterSchema),authCtrl.register)
authRouter.get('/me',AuthCheck(),authCtrl.getLoggedInUserDetail)

export default authRouter