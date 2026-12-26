import { type NextFunction, type Request, type Response, Router } from "express"
import bcrypt from "bcryptjs"
import Usermodel from "../model/UserModel"
import jwt from "jsonwebtoken"
import { Secrets } from "../config/app-env"
import { AuthRequest } from "../types/Request"

// Fields a person may set when they sign up. Everything else (rating, verification,
// portfolio, documents, username...) is set by the server or by an admin.
const SIGNUP_FIELDS = [
    "firstName",
    "lastName",
    "maidenName",
    "email",
    "password",
    "role",
    "phone",
    "gender",
    "birthDate",
    "address",
    // contractor signup
    "businessName",
    "licenseNumber",
    "trades",
    "serviceCity",
    "bio",
    "yearsExperience",
] as const

class AuthController {
    register = async (req: Request, res: Response, next: NextFunction) => {
        try {
            // CHANGED: copy only the fields a new account may set. Before, the whole request
            // body went into the database, so anyone could send things like
            // "verificationStatus": "verified" or "role": "admin" when signing up.
            const body = req.body ?? {}
            const data: Record<string, any> = {}
            for (const key of SIGNUP_FIELDS) {
                if (body[key] !== undefined) data[key] = body[key]
            }

            if (typeof data.email !== "string" || typeof data.password !== "string") {
                throw { code: 422, message: "Email and password are required." }
            }
            if (data.role !== undefined && !["customer", "contractor"].includes(data.role)) {
                throw { code: 422, message: "Invalid account type." }
            }

            data.password = bcrypt.hashSync(data.password, 12)
            data.username = data.email.split("@")[0];

            // dbstore
            const user = new Usermodel(data)
            await user.save() 

            
            const token = jwt.sign({
                sub: user._id,
                typ: "Bearer",
                role: user.role,
            }, Secrets.jwtSecret as string, {
                expiresIn: `180 minutes`,
            })

            res.json({
                data: {
                    token: token,
                    user: {
                        id: user._id,
                        firstName: user.firstName,
                        lastName: user.lastName,
                        email: user.email,
                        username: user.username,
                        role: user.role,
                    }
                },
                message: "User Account registered Successfully",
                meta: null
            })

        } catch (exception) {
            next(exception)
        }
    }

    login = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const credentials = req.body

            const userDetail = await Usermodel.findOne({
                email: credentials.email
            })

            if (!userDetail) {
                throw { code: 422, message: "User Not Found." }
            }

            // password verify
            if (!bcrypt.compareSync(credentials.password, userDetail.password)) {
                throw { code: 422, message: "Credentials doesnot match." }
            }

            const token = jwt.sign({
                sub: userDetail._id,
                typ: "Bearer",
                role: userDetail.role,
            }, Secrets.jwtSecret as string, {
                expiresIn: `${credentials.expireInMinutes || 180} minutes`,
            })

         
            res.json({
                data: {
                    token: token,
                    user: {
                        id: userDetail._id,
                        firstName: userDetail.firstName,
                        lastName: userDetail.lastName,
                        email: userDetail.email,
                        username: userDetail.username,
                        role: userDetail.role,
                    }
                },
                message: "Success",
                meta: null
            })
        } catch (exception) {
            next(exception)
        }
    }

    getLoggedInUserDetail = (req: AuthRequest, res: Response, next: NextFunction) => {
        res.json({
            data: req.LoggedInUserDetail,
            message: "UserDetail",
            meta: null
        })
    }
}
export default AuthController