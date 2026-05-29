import mongoose, { Document, Schema } from "mongoose";

export interface INutritionLog extends Document {
  userId: mongoose.Types.ObjectId;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  date: string;          // YYYY-MM-DD
  timestamp: string;
  createdAt: Date;
}

const nutritionLogSchema = new Schema<INutritionLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    foodName: { type: String, required: true, trim: true },
    calories: { type: Number, required: true, min: 0 },
    protein:  { type: Number, default: 0, min: 0 },
    carbs:    { type: Number, default: 0, min: 0 },
    fats:     { type: Number, default: 0, min: 0 },
    date:     { type: String, required: true },   // "2025-03-15"
    timestamp:{ type: String, required: true },
  },
  { timestamps: true }
);

export const NutritionLog = mongoose.model<INutritionLog>("NutritionLog", nutritionLogSchema);
