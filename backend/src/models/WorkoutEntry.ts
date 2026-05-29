import mongoose, { Document, Schema } from "mongoose";

export interface IWorkoutEntry extends Document {
  userId: mongoose.Types.ObjectId;
  type: string;
  muscle: string;
  duration: number;
  calories: number;
  sets?: number;
  reps?: number;
  notes?: string;
  date: string;
  createdAt: Date;
}

const workoutEntrySchema = new Schema<IWorkoutEntry>(
  {
    userId:   { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type:     { type: String, required: true },
    muscle:   { type: String, default: "" },
    duration: { type: Number, required: true, min: 0 },
    calories: { type: Number, default: 0, min: 0 },
    sets:     { type: Number },
    reps:     { type: Number },
    notes:    { type: String },
    date:     { type: String, required: true },
  },
  { timestamps: true }
);

export const WorkoutEntry = mongoose.model<IWorkoutEntry>("WorkoutEntry", workoutEntrySchema);
