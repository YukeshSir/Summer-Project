import mongoose from "mongoose";

type RoleContext = { role: string };

// Shape of every stored file. `destination` is relative on purpose (don't leak server paths).
// Returns a fresh object each time so schemas never share one literal.
const fileShape = () => ({
    originalName: String,
    fileName: String,
    size: Number,
    destination: String,
});

const UserSchema = new mongoose.Schema(
    {
        firstName: {
            type: String,
            required: true,
            minlength: 2,
            maxlength: 20,
        },

        maidenName: {
            type: String,
            required: false,
        },

        lastName: {
            type: String,
            required: true,
            minlength: 2,
            maxlength: 20,
        },

        birthDate: Date, // fixed typo: was "bithDate"

        email: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },

        username: {
            type: String,
            unique: true,
            index: true,
        },

        password: {
            type: String,
            required: true,
        },

        gender: {
            type: String,
            enum: ["male", "female", "other"],
        },

        phone: {
            type: String,
        },

        image: fileShape(),

        address: {
            address: String,
            city: {
                type: String,
            },
            state: String,
            coordinates: {
                lat: Number,
                lng: Number,
            },
            country: String,
        },

        role: {
            type: String,
            enum: ["admin", "customer", "contractor"],
            default: "customer",
        },

        // ---------- Contractor-only fields ----------

        businessName: {
            type: String,
            trim: true,
            required: function (this: RoleContext) {
                return this.role === "contractor";
            },
        },

        // CHANGED: no longer required. Many contractors (painters, helpers) have no licence,
        // and the wizard only asks for an optional licence DOCUMENT, not a number.
        licenseNumber: {
            type: String,
            trim: true,
        },

        // Kept in the older trade names (Painting, Plumbing, Flooring & Tiling...) so
        // anything that already matches contractors to jobs by trade keeps working.
        // The profile wizard fills this from mainSpecialization + additionalServices.
        trades: {
            type: [String],
            default: [],
            validate: {
                validator: function (this: RoleContext, value: string[]) {
                    if (this.role !== "contractor") return true;
                    return Array.isArray(value) && value.length > 0;
                },
                message: "Select at least one trade",
            },
        },

        serviceCity: {
            type: String,
            trim: true,
            required: function (this: RoleContext) {
                return this.role === "contractor";
            },
        },

        bio: {
            type: String,
            trim: true,
            maxlength: 600,
        },

        yearsExperience: {
            type: Number,
            min: 0,
        },

        // ---------- NEW: profile wizard (steps 1 and 2) ----------

        contractorType: {
            type: String,
            enum: ["individual", "team", "company"],
            default: "individual",
        },

        mainSpecialization: {
            type: String,
            enum: [
                "Painting",
                "Tiling and Flooring",
                "Carpentry and Woodwork",
                "Electrical Works",
                "Plumbing Installation",
                "Minor Renovation",
            ],
        },

        additionalServices: {
            type: [String],
            default: [],
        },

        workingLocation: {
            province: String,
            district: String,
            city: String,
        },

        serviceAreas: {
            type: [String],
            default: [],
        },

        // Band label such as "4–5 members". Only used for teams and companies.
        teamSize: {
            type: String,
            trim: true,
        },

        // ---------- Step 3: portfolio ----------
        portfolio: {
            type: [
                {
                    photo: fileShape(), // cover photo (first image), kept for older code
                    images: { type: [fileShape()], default: [] },
                    title: { type: String, trim: true, maxlength: 100 },
                    caption: { type: String, trim: true, maxlength: 200 },
                    description: { type: String, trim: true, maxlength: 600 },
                    trade: { type: String },
                    completionYear: Number,
                    completedAt: Date,
                },
            ],
            default: [],
        },

        // ---------- Step 4: qualifications ----------
        // The certificate file is private. The public profile only shows name,
        // issuer, year and `hasDocument`. Admins can open the file.
        qualifications: {
            type: [
                {
                    name: { type: String, trim: true, maxlength: 100 },
                    issuer: { type: String, trim: true, maxlength: 100 },
                    year: Number,
                    hasDocument: { type: Boolean, default: false },
                    document: fileShape(),
                },
            ],
            default: [],
        },

        rating: {
            average: { type: Number, default: 0 },
            count: { type: Number, default: 0 },
        },

        // ---------- Step 5: verification ----------

        verificationStatus: {
            type: String,
            enum: ["unverified", "pending", "verified"],
            default: "unverified",
        },

        // Which checks an admin has approved. Safe to show publicly (badges only).
        verification: {
            identity: { type: Boolean, default: false },
            business: { type: Boolean, default: false },
            license: { type: Boolean, default: false },
            pan: { type: Boolean, default: false },
        },

        // PRIVATE. Never returned by normal queries (select: false). Only the
        // contractor's save route and the admin routes read it with "+verificationDocs".
        verificationDocs: {
            type: new mongoose.Schema(
                {
                    idType: String,
                    idNumber: String,
                    idDocument: fileShape(),
                    businessRegistration: fileShape(),
                    license: fileShape(),
                    submittedAt: Date,
                },
                { _id: false }
            ),
            select: false,
        },

        verifiedAt: Date,

        verificationNote: {
            type: String,
            trim: true,
            maxlength: 300,
        },
    },
    {
        autoCreate: true,
        autoIndex: true,
        timestamps: true,
    }
);

const Usermodel = mongoose.model("User", UserSchema);

export default Usermodel;