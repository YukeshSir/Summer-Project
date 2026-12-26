import { type Request, type Response, type NextFunction } from "express";

export const ErrorHandling = (error: any, req: Request, res: Response, next: NextFunction) => {
    console.error(error); 

    let status = error.status || error.statusCode || error.code || 500;

    if (typeof status !== "number" || status < 100 || status > 599) {
        status = 500;
    }

    let detail = error.detail || error.details || null;
    let errmessage = error.message || "Internal app error";

    res.status(status).json({
        errors: detail,
        message: errmessage,
        status: false
    });
};