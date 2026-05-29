import { Router, Response } from "express";
import { protect, AuthRequest } from "../middleware/auth";
import { UserProfile } from "../models/UserProfile";
import { User } from "../models/User";
import bcrypt from "bcryptjs";

const router = Router();
router.use(protect);

// GET /api/profile
router.get("/", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const profile = await UserProfile.findOne({ userId: req.user!._id });
    res.json({ success: true, profile: profile || {} });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to fetch profile" });
  }
});

// PUT /api/profile
router.put("/", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { age, goal, weight, height, activityLevel, bio, name, fcmToken } = req.body;
    // Update user name if provided
    if (name) await User.findByIdAndUpdate(req.user!._id, { name });
    const profile = await UserProfile.findOneAndUpdate(
      { userId: req.user!._id },
      { age, goal, weight, height, activityLevel, bio, fcmToken },
      { upsert: true, new: true }
    );
    res.json({ success: true, profile });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to update profile" });
  }
});

// PUT /api/profile/password
router.put("/password", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ success: false, message: "New password must be at least 6 characters" });
      return;
    }
    const user = await User.findById(req.user!._id).select("+password");
    if (!user) { res.status(404).json({ success: false, message: "User not found" }); return; }

    // If user has a password, verify old one
    if (user.password && !(await user.comparePassword(oldPassword))) {
      res.status(400).json({ success: false, message: "Current password is incorrect" });
      return;
    }
    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save({ validateBeforeSave: false }); // skip hash-again pre-hook
    res.json({ success: true, message: "Password updated" });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to update password" });
  }
});

// POST /api/profile/fcm-token  — register FCM device token
router.post("/fcm-token", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { token } = req.body;
    if (!token) { res.status(400).json({ success: false, message: "Token required" }); return; }
    await UserProfile.findOneAndUpdate(
      { userId: req.user!._id },
      { fcmToken: token },
      { upsert: true, new: true }
    );
    res.json({ success: true, message: "FCM token registered" });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to register FCM token" });
  }
});

export default router;
