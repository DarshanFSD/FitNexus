import mongoose, { Document, Schema } from "mongoose";

export interface IProgressPhoto extends Document {
  userId: mongoose.Types.ObjectId;
  date: string;
  weight: string;
  note: string;
  imageData: string;   // base64 data URL stored in MongoDB
  createdAt: Date;
}

const progressPhotoSchema = new Schema<IProgressPhoto>(
  {
    userId:    { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    date:      { type: String, required: true },
    weight:    { type: String, default: "" },
    note:      { type: String, default: "" },
    imageData: { type: String, required: true }, // base64 data URL
  },
  { timestamps: true }
);

progressPhotoSchema.index({ userId: 1, createdAt: -1 });

export const ProgressPhoto = mongoose.model<IProgressPhoto>("ProgressPhoto", progressPhotoSchema);
