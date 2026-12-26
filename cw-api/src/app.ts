import express, {type Request,type Response,type NextFunction, type Application } from "express"
import { UPLOAD_DIR } from "./middleware/upload"
import router from "./router"
import { ErrorHandling } from "./middleware/ErrorHandling"
import "./config/mongodb"
import cors from "cors"
import helmet from "helmet"
import {rateLimit} from "express-rate-limit"
const app: Application = express() //server side application


app.use(cors({
    origin: "http://localhost:5173",
    credentials: true,
  }));

app.use(helmet({
    xXssProtection:true
}))

app.use(
    "/uploads",
    (req: Request, res: Response, next: NextFunction) => {
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin")
        next()
    },
    express.static(UPLOAD_DIR, { index: false, dotfiles: "deny", maxAge: "7d" })
)

const limiter=rateLimit({
    limit:150,
    windowMs:300000
})

app.use(limiter)

app.use(express.json({
    limit:"3mb"
})) //parse , here where the data is received

app.use(express.urlencoded({
    limit:"3mb"
}))
app.use(router)


//error handling middle ware
app.use((req:Request,res:Response,next:NextFunction)=>{
    next({
        code:404,
        message:"Route Not Found",
    })
})
app.use(ErrorHandling)



export default app