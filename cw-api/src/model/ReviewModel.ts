import mongoose, { Schema } from "mongoose"

// One review per finished project, written by the customer about the contractor
// who did the job. Used for:
//   - the average rating and review count on contractor cards and profiles
//   - "would hire again" on the public profile
//
// If an older "reviews" collection exists in MongoDB from the previous model, drop it
// once (mongosh: db.reviews.drop()) so old indexes don't clash with this schema.

const ReviewSchema = new Schema(
    {
        project: { type: Schema.Types.ObjectId, ref: "Project", required: true, unique: true },
        contractor: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        customer: { type: Schema.Types.ObjectId, ref: "User", required: true },

        // Whole stars, 1 to 5.
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: { validator: Number.isInteger, message: "Rating must be a whole number from 1 to 5" },
        },

        comment: { type: String, trim: true, maxlength: 1000, default: "" },

        wouldHireAgain: { type: Boolean, default: true },
    },
    { timestamps: true }
)

const ReviewModel = mongoose.models.Review || mongoose.model("Review", ReviewSchema)

export default ReviewModel