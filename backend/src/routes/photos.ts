import { Router, Response } from "express";
import { ProgressPhoto } from "../models/ProgressPhoto";
import { protect, AuthRequest } from "../middleware/auth";

const router = Router();

// 🔐 Apply auth middleware to all routes
router.use(protect);

// ─────────────────────────────────────────────
// 📸 GET /api/photos
// ─────────────────────────────────────────────
router.get("/", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      console.error("❌ No userId in request");
      res.status(401).json({ success: false, error: "Unauthorized" });
      return;
    }

    const photos = await ProgressPhoto.find({ userId })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      photos: photos.map((p: any) => ({
        id: p._id.toString(),
        date: p.date,
        weight: p.weight,
        note: p.note,
        dataUrl: p.imageData,
        createdAt: p.createdAt,
      })),
    });
  } catch (err) {
    console.error("GET /photos error:", err);
    res.status(500).json({ success: false, error: "Failed to fetch photos" });
  }
});

// ─────────────────────────────────────────────
// 📤 POST /api/photos
// ─────────────────────────────────────────────
router.post("/", async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user?._id;

    if (!userId) {
      console.error("❌ No userId in POST");
      res.status(401).json({ success: false, error: "Unauthorized" });
      return;
    }

    const { date, weight, note, dataUrl } = req.body as {
      date?: string;
      weight?: string;
      note?: string;
      dataUrl?: string;
    };

    // ❌ Validate image
    if (!dataUrl || !dataUrl.startsWith("data:image/")) {
      console.error("❌ Invalid image data");
      res.status(400).json({
        success: false,
        error: "Invalid image data (must be base64)",
      });
      return;
    }

    // ❌ Limit size (~6–8MB)
    if (dataUrl.length > 8 * 1024 * 1024) {
      console.error("❌ Image too large");
      res.status(413).json({
        success: false,
        error: "Image too large (max ~6MB)",
      });
      return;
    }

    const photo = await ProgressPhoto.create({
      userId,
      date: date || new Date().toISOString().split("T")[0],
      weight: weight || "",
      note: note || "",
      imageData: dataUrl,
    });

    res.status(201).json({
      success: true,
      photo: {
        id: photo._id.toString(),
        date: photo.date,
        weight: photo.weight,
        note: photo.note,
        dataUrl: photo.imageData,
      },
    });
  } catch (err) {
    console.error("POST /photos error:", err);
    res.status(500).json({ success: false, error: "Failed to save photo" });
  }
});

// ─────────────────────────────────────────────
// 🗑 DELETE /api/photos/:id
// ─────────────────────────────────────────────
router.delete(
  "/:id",
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user?._id;
      const { id } = req.params;

      if (!userId) {
        console.error("❌ No userId in DELETE");
        res.status(401).json({ success: false, error: "Unauthorized" });
        return;
      }

      const deleted = await ProgressPhoto.findOneAndDelete({
        _id: id,
        userId,
      });

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: "Photo not found",
        });
        return;
      }

      res.json({ success: true });
    } catch (err) {
      console.error("DELETE /photos error:", err);
      res.status(500).json({ success: false, error: "Failed to delete photo" });
    }
  },
);

export default router;
