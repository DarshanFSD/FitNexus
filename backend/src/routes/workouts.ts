import { Router, Response } from "express";
import { protect, AuthRequest } from "../middleware/auth";
import { WorkoutEntry } from "../models/WorkoutEntry";

const router = Router();
router.use(protect);

// GET /api/workouts?date=YYYY-MM-DD
router.get("/", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { date } = req.query as { date?: string };
    const query: Record<string, unknown> = { userId: req.user!._id };
    if (date) query.date = date;
    const workouts = await WorkoutEntry.find(query).sort({ createdAt: -1 });
    res.json({ success: true, workouts });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to fetch workouts" });
  }
});

// POST /api/workouts
router.post("/", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { type, muscle, duration, calories, sets, reps, notes, date } = req.body;
    if (!type || !duration || !date) {
      res.status(400).json({ success: false, message: "type, duration, date required" });
      return;
    }
    const workout = await WorkoutEntry.create({
      userId: req.user!._id, type, muscle: muscle || "", duration,
      calories: calories || 0, sets, reps, notes,
      date,
    });
    res.status(201).json({ success: true, workout });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to save workout" });
  }
});

// DELETE /api/workouts/:id
router.delete("/:id", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workout = await WorkoutEntry.findOneAndDelete({ _id: req.params.id, userId: req.user!._id });
    if (!workout) { res.status(404).json({ success: false, message: "Workout not found" }); return; }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to delete workout" });
  }
});

// GET /api/workouts/stats — lifetime stats
router.get("/stats", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const workouts = await WorkoutEntry.find({ userId: req.user!._id }).sort({ date: 1 });
    const totalWorkouts = workouts.length;
    const caloriesBurnt = workouts.reduce((s, w) => s + (w.calories || 0), 0);
    const uniqueDays = new Set(workouts.map(w => w.date)).size;

    // Calculate streak
    let streak = 0;
    const today = new Date().toISOString().split("T")[0];
    const days = new Set(workouts.map(w => w.date));
    let checkDate = new Date(today);
    while (days.has(checkDate.toISOString().split("T")[0])) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    }

    res.json({ success: true, stats: { totalWorkouts, caloriesBurnt, daysActive: uniqueDays, streak } });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to fetch stats" });
  }
});

export default router;
