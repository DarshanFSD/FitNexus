import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import cron from "node-cron";
import jwt from "jsonwebtoken";

import authRoutes from "./routes/auth";
import aiRoutes from "./routes/ai";
import spotifyRoutes from "./routes/spotify";
import nutritionRoutes from "./routes/nutrition";
import workoutRoutes from "./routes/workouts";
import profileRoutes from "./routes/profile";
import photoRoutes from "./routes/photos";

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 5000;

// ── CORS ──────────────────────────────────────────────────────
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
app.use(
  cors({
    origin: [
      "https://fit-nexus-frontend-wt3z.vercel.app",
      "http://localhost:5173",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ── Global rate limiter ───────────────────────────────────────
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  }),
);

// ── Routes ────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/spotify", spotifyRoutes);
app.use("/api/nutrition", nutritionRoutes);
app.use("/api/workouts", workoutRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/photos", photoRoutes);

app.get("/api/health", (_req, res) =>
  res.json({
    success: true,
    message: "FitNexus API running",
    timestamp: new Date().toISOString(),
  }),
);
app.use((_req, res) =>
  res.status(404).json({ success: false, message: "Route not found" }),
);
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("Unhandled error:", err.message);
    res.status(500).json({ success: false, message: "Internal server error" });
  },
);

// ════════════════════════════════════════════════════════════
// SOCKET.IO — Real-time features:
//   • live-workout  : friends see your workout as you log it
//   • challenge     : live rep/calorie competition updates
//   • activity-feed : home feed updates without refresh
//   • notification  : server → client push (fallback to FCM)
// ════════════════════════════════════════════════════════════
const io = new SocketServer(httpServer, {
  cors: { origin: CLIENT_URL, methods: ["GET", "POST"], credentials: true },
});

// Authenticate every socket connection with the JWT
io.use((socket, next) => {
  const token = socket.handshake.auth?.token as string | undefined;
  if (!token) return next(new Error("No token"));
  try {
    const secret = process.env.JWT_SECRET!;
    const payload = jwt.verify(token, secret) as { userId: string };
    socket.data.userId = payload.userId;
    next();
  } catch {
    next(new Error("Invalid token"));
  }
});

// Track online users:  userId → Set<socketId>
const onlineUsers = new Map<string, Set<string>>();

io.on("connection", (socket) => {
  const userId: string = socket.data.userId;
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId)!.add(socket.id);

  // Join a personal room so server can push to this user easily
  socket.join(`user:${userId}`);
  console.log(`🔌 Socket connected: user ${userId}`);

  // ── LIVE WORKOUT ──────────────────────────────────────────
  // Client emits when they log a workout; broadcast to friends' rooms
  socket.on(
    "workout:logged",
    (data: { workout: Record<string, unknown>; friendIds: string[] }) => {
      data.friendIds?.forEach((fid) => {
        io.to(`user:${fid}`).emit("friend:workout", {
          userId,
          workout: data.workout,
        });
      });
      // Also broadcast to home feed room
      io.to(`user:${userId}`).emit("activity:update", {
        type: "workout",
        data: data.workout,
      });
    },
  );

  // ── NUTRITION UPDATE ──────────────────────────────────────
  socket.on("nutrition:logged", (data: Record<string, unknown>) => {
    io.to(`user:${userId}`).emit("activity:update", {
      type: "nutrition",
      data,
    });
  });

  // ── LIVE CHALLENGE ────────────────────────────────────────
  // Join a challenge room by ID
  socket.on("challenge:join", (challengeId: string) => {
    socket.join(`challenge:${challengeId}`);
    socket
      .to(`challenge:${challengeId}`)
      .emit("challenge:peer-joined", { userId });
  });

  // Broadcast progress update — challenge room + personal rooms as fallback
  socket.on(
    "challenge:progress",
    (data: {
      challengeId: string;
      value: number;
      metric: string;
      participantIds?: string[];
    }) => {
      const payload = {
        userId,
        challengeId: data.challengeId,
        value: data.value,
        metric: data.metric,
      };
      // 1. Push to challenge socket room (fast path — for users already in the room)
      socket
        .to(`challenge:${data.challengeId}`)
        .emit("challenge:update", payload);
      // 2. FIX: Also push to each participant's personal room (reliable fallback)
      //    Handles users who are connected but NOT currently in the challenge room
      if (Array.isArray(data.participantIds)) {
        data.participantIds.forEach((pid) => {
          io.to(`user:${pid}`).emit("challenge:update", payload);
        });
      }
    },
  );

  // Creator broadcasts a new challenge — deliver to each friend's personal room
  socket.on(
    "challenge:created",
    (data: { challenge: Record<string, unknown>; friendIds: string[] }) => {
      data.friendIds?.forEach((fid) => {
        io.to(`user:${fid}`).emit("challenge:received", {
          from: userId,
          challenge: data.challenge,
        });
      });
    },
  );

  // Friend lookup by email — returns userId + name so frontend can use real ID
  socket.on("friend:lookup", (data: { email: string }) => {
    // Emit back to requester — actual lookup is via REST API; this is just a relay
    socket.emit("friend:lookup-ack", { email: data.email });
  });

  // Mutual friend add — notify the other user they have a new friend
  socket.on(
    "friend:added",
    (data: { friendId: string; myProfile: Record<string, unknown> }) => {
      io.to(`user:${data.friendId}`).emit("friend:new", {
        from: userId,
        profile: data.myProfile,
      });
    },
  );

  // ── DISCONNECT ────────────────────────────────────────────
  socket.on("disconnect", () => {
    onlineUsers.get(userId)?.delete(socket.id);
    if (onlineUsers.get(userId)?.size === 0) onlineUsers.delete(userId);
    console.log(`🔌 Socket disconnected: user ${userId}`);
  });
});

// ── FCM Push Notification helper (used by routes) ────────────
// Import firebase-admin only if FIREBASE_SERVICE_ACCOUNT_JSON is set
let fcmSend:
  | ((
      token: string,
      title: string,
      body: string,
      data?: Record<string, string>,
    ) => Promise<void>)
  | null = null;

if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const admin = require("firebase-admin");
    const serviceAccount = JSON.parse(
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    );
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

    fcmSend = async (token, title, body, data = {}) => {
      await admin.messaging().send({
        token,
        notification: { title, body },
        data,
        android: { priority: "high" },
        apns: { payload: { aps: { sound: "default" } } },
      });
    };
    console.log("🔔 Firebase FCM initialized");
  } catch (e) {
    console.warn("⚠️  Firebase init failed:", (e as Error).message);
  }
}

// Export for use in route files if needed
export { io, fcmSend };

// ── Connect MongoDB & start HTTP server ───────────────────────

// ── Daily workout reminder (node-cron) ───────────────────
// Fires at the configured REMINDER_TIME and pushes an FCM
// notification to every user who has a registered device token.
function scheduleDailyReminders() {
  const reminderTime = process.env.REMINDER_TIME || "07:00";
  const [hour, minute] = reminderTime.split(":");
  const cronExpr = `${minute} ${hour} * * *`; // "0 7 * * *" for 07:00

  cron.schedule(cronExpr, async () => {
    if (!fcmSend) return; // FCM not configured
    try {
      const { UserProfile } = await import("./models/UserProfile");
      const profiles = await UserProfile.find({
        fcmToken: { $exists: true, $ne: "" },
      });
      const results = await Promise.allSettled(
        profiles.map((p) =>
          fcmSend!(
            p.fcmToken!,
            "💪 Time to Train, Athlete!",
            "Your daily workout reminder. Stay consistent — results come with time.",
            { type: "workout_reminder" },
          ),
        ),
      );
      const sent = results.filter((r) => r.status === "fulfilled").length;
      console.log(`🔔 Sent ${sent}/${profiles.length} workout reminders`);
    } catch (err) {
      console.warn("Reminder job failed:", (err as Error).message);
    }
  });

  console.log(`⏰ Daily workout reminder scheduled at ${reminderTime}`);
}

async function start(): Promise<void> {
  try {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) throw new Error("MONGODB_URI not set in .env");
    await mongoose.connect(mongoUri);
    console.log("✅ MongoDB connected");
    scheduleDailyReminders();

    httpServer.listen(PORT, () => {
      console.log(`🚀 FitNexus API + Socket.io  →  http://localhost:${PORT}`);
      console.log(`📡 Socket.io real-time enabled`);
    });
  } catch (err) {
    console.error("❌ Failed to start:", err);
    process.exit(1);
  }
}

start();
export default app;
