import { Router, Response } from "express";
import { protect, AuthRequest } from "../middleware/auth";
import { NutritionLog } from "../models/NutritionLog";

const router = Router();
router.use(protect);

// GET /api/nutrition?date=YYYY-MM-DD  — logs for a specific day
router.get("/", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { date } = req.query as { date?: string };
    const query: Record<string, unknown> = { userId: req.user!._id };
    if (date) query.date = date;
    const logs = await NutritionLog.find(query).sort({ timestamp: 1 });
    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to fetch nutrition logs" });
  }
});

// POST /api/nutrition  — create a log entry
router.post("/", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { foodName, calories, protein, carbs, fats, date, timestamp } = req.body;
    if (!foodName || calories === undefined || !date) {
      res.status(400).json({ success: false, message: "foodName, calories, date required" });
      return;
    }
    const log = await NutritionLog.create({
      userId: req.user!._id, foodName, calories, protein: protein || 0,
      carbs: carbs || 0, fats: fats || 0, date,
      timestamp: timestamp || new Date().toISOString(),
    });
    res.status(201).json({ success: true, log });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to save nutrition log" });
  }
});

// DELETE /api/nutrition/:id
router.delete("/:id", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const log = await NutritionLog.findOneAndDelete({ _id: req.params.id, userId: req.user!._id });
    if (!log) { res.status(404).json({ success: false, message: "Log not found" }); return; }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to delete log" });
  }
});

// GET /api/nutrition/weekly  — last 7 days summary
router.get("/weekly", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const days: Record<string, { calories: number; protein: number; carbs: number; fats: number; meals: number }> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      days[d.toISOString().split("T")[0]] = { calories: 0, protein: 0, carbs: 0, fats: 0, meals: 0 };
    }
    const logs = await NutritionLog.find({ userId: req.user!._id, date: { $in: Object.keys(days) } });
    logs.forEach(l => {
      if (days[l.date]) {
        days[l.date].calories += l.calories;
        days[l.date].protein += l.protein;
        days[l.date].carbs += l.carbs;
        days[l.date].fats += l.fats;
        days[l.date].meals += 1;
      }
    });
    res.json({ success: true, weekly: days });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to fetch weekly nutrition" });
  }
});

export default router;
