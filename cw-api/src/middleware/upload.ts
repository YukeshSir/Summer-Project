import multer from "multer"
import path from "path"
import fs from "fs"
import { fileURLToPath } from "url"
import { type Request, type Response, type NextFunction } from "express"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// PUBLIC: images only. Served by app.ts at /uploads.
export const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads")

// PRIVATE: ID documents, certificates, licences. NEVER served statically.
// Only the admin download route in User-Controller reads from here.
export const PRIVATE_DIR = path.join(__dirname, "..", "..", "private-uploads")

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}
if (!fs.existsSync(PRIVATE_DIR)) {
    fs.mkdirSync(PRIVATE_DIR, { recursive: true, mode: 0o700 })
}

const MAX_FILE_BYTES = 5 * 1024 * 1024

// The extension comes from the checked MIME type, not from the uploaded file name,
// so nobody can store something like "evil.html" in the uploads folder.
const IMAGE_EXT: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
const DOC_EXT: Record<string, string> = { ...IMAGE_EXT, "application/pdf": ".pdf" }

const uniqueName = () => `${Date.now()}-${Math.round(Math.random() * 1e9)}`

// ---------------------------------------------------------------------------
// 1) Single public image (avatar, one portfolio photo). Same behaviour as before.
// ---------------------------------------------------------------------------
const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => cb(null, UPLOAD_DIR),
        filename: (req, file, cb) => cb(null, `${uniqueName()}${IMAGE_EXT[file.mimetype]}`),
    }),
    fileFilter: (req, file, cb) => {
        if (IMAGE_EXT[file.mimetype]) cb(null, true)
        else cb(new Error("Only JPEG, PNG, and WEBP images are allowed"))
    },
    limits: { fileSize: MAX_FILE_BYTES },
})

export default upload

// ---------------------------------------------------------------------------
// 2) The profile wizard: one request, many files, two destinations.
//    Field names decide where a file goes:
//      profilePicture, projectImages_<n>                         -> public, images only
//      qualificationDoc_<n>, idImage, businessRegDoc, licenseDoc -> private, images or PDF
//    Any other field name is rejected.
// ---------------------------------------------------------------------------
const PUBLIC_FIELD = /^(profilePicture|projectImages_\d{1,2})$/
const PRIVATE_FIELD = /^(qualificationDoc_\d{1,2}|idImage|businessRegDoc|licenseDoc)$/

const profileMulter = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) =>
            cb(null, PRIVATE_FIELD.test(file.fieldname) ? PRIVATE_DIR : UPLOAD_DIR),
        filename: (req, file, cb) => cb(null, `${uniqueName()}${DOC_EXT[file.mimetype] ?? ""}`),
    }),
    fileFilter: (req, file, cb) => {
        if (PUBLIC_FIELD.test(file.fieldname)) {
            if (IMAGE_EXT[file.mimetype]) return cb(null, true)
            return cb(new Error("Photos must be JPEG, PNG or WEBP images."))
        }
        if (PRIVATE_FIELD.test(file.fieldname)) {
            if (DOC_EXT[file.mimetype]) return cb(null, true)
            return cb(new Error("Documents must be PDF, JPEG, PNG or WEBP files."))
        }
        return cb(new Error("Unexpected file field."))
    },
    limits: { fileSize: MAX_FILE_BYTES, files: 60, fields: 10 },
}).any()

// Wraps multer so its errors reach your ErrorHandling middleware as { code, message }.
// (multer deletes files it already wrote when it fails.)
export const profileUpload = (req: Request, res: Response, next: NextFunction) => {
    profileMulter(req, res, (err: unknown) => {
        if (!err) return next()
        const message =
            err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
                ? "Each file must be 5 MB or smaller."
                : err instanceof Error
                ? err.message
                : "Upload failed."
        return next({ code: 400, message })
    })
}

// ---------------------------------------------------------------------------
// 3) Project photos: up to 8 public images in "photos", plus up to 3 "referencePhotos"
//    (carpentry reference designs).
//    Used by POST /projects/post-project.
// ---------------------------------------------------------------------------
const photosMulter = upload.fields([
    { name: "photos", maxCount: 8 },
    { name: "referencePhotos", maxCount: 3 },
])

export const projectPhotosUpload = (req: Request, res: Response, next: NextFunction) => {
    photosMulter(req, res, (err: unknown) => {
        if (!err) return next()
        const message =
            err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE"
                ? "Each photo must be 5 MB or smaller."
                : err instanceof multer.MulterError && err.code === "LIMIT_UNEXPECTED_FILE"
                ? "Too many photos, or an unexpected file."
                : err instanceof Error
                ? err.message
                : "Upload failed."
        return next({ code: 400, message })
    })
}