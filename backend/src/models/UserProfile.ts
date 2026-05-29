import mongoose, { Document, Schema } from "mongoose";

export interface IUserProfile extends Document {
  userId: mongoose.Types.ObjectId;
  age: string;
  goal: string;
  weight: string;
  height: string;
  activityLevel: string;
  bio: string;
  fcmToken?: string;      // Firebase Cloud Messaging device token
  updatedAt: Date;
}

const userProfileSchema = new Schema<IUserProfile>(
  {
    userId:        { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    age:           { type: String, default: "" },
    goal:          { type: String, default: "" },
    weight:        { type: String, default: "" },
    height:        { type: String, default: "" },
    activityLevel: { type: String, default: "" },
    bio:           { type: String, default: "" },
    fcmToken:      { type: String },              // stores device push token
  },
  { timestamps: true }
);

export const UserProfile = mongoose.model<IUserProfile>("UserProfile", userProfileSchema);
