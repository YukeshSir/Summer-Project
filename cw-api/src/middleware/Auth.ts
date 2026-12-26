import { type Request, type Response, type NextFunction } from "express"
import Jwt from "jsonwebtoken"
import { Secrets } from "../config/app-env"
import Usermodel from "../model/UserModel"
import { AuthRequest } from "../types/Request"

const AuthCheck = () => {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      let token = req.headers.authorization || null

      if (!token) {
        return next({ code: 401, message: "Login required" })
      }

      token = token.replace("Bearer ", "")
      const data = Jwt.verify(token, Secrets.jwtSecret as string)

      const userDetail = await Usermodel.findById(data.sub)

      if (!userDetail) {
        return next({ code: 404, message: "User not found." })
      }

      req.LoggedInUserDetail = {
        id: userDetail._id.toString(),
        firstName: userDetail.firstName,
        lastName: userDetail.lastName,
        email: userDetail.email,
        role: userDetail.role,
      }

      return next()
    } catch (exception) {
      console.log(exception)
      if (exception instanceof Jwt.TokenExpiredError) {
        return next({ code: 401, message: "Token expired" })
      } else if (exception instanceof Jwt.JsonWebTokenError) {
        return next({ code: 401, message: "Jwt Error: " + exception.message })
      } else {
        return next(exception)
      }
    }
  }
}

export default AuthCheck