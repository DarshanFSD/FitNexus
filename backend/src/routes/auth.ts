import { Router, Request, Response } from "express";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import passport from "passport";
import { Strategy as JwtStrategy, ExtractJwt } from "passport-jwt";
import { User, IUser } from "../models/User";
import { protect, AuthRequest } from "../middleware/auth";
import { sendResetCode } from "../utils/mailer";
import rateLimit from "express-rate-limit";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "Too many auth attempts.",
});
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: "Too many reset attempts. Try again in an hour.",
});

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) throw new Error("JWT_SECRET is not set in .env");

function generateToken(userId: string): string {
  return jwt.sign({ userId }, jwtSecret!, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  } as jwt.SignOptions);
}
function userToJSON(user: IUser) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    createdAt: user.createdAt,
  };
}

passport.use(
  new JwtStrategy(
    {
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: jwtSecret,
    },
    async (payload: { userId: string }, done) => {
      try {
        const user = await User.findById(payload.userId);
        return user ? done(null, user) : done(null, false);
      } catch (err) {
        return done(err, false);
      }
    },
  ),
);

// POST /api/auth/register
router.post(
  "/register",
  authLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, email, password } = req.body as {
        name: string;
        email: string;
        password: string;
      };
      if (!name?.trim() || !email?.trim() || !password) {
        res.status(400).json({
          success: false,
          message: "Name, email and password are required",
        });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({
          success: false,
          message: "Password must be at least 6 characters",
        });
        return;
      }
      const exists = await User.findOne({ email: email.toLowerCase().trim() });
      if (exists) {
        res.status(409).json({
          success: false,
          message: "An account with this email already exists",
        });
        return;
      }
      const user = await User.create({
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password,
      });
      const token = generateToken(String(user._id));
      res.status(201).json({ success: true, token, user: userToJSON(user) });
    } catch (err) {
      res.status(500).json({
        success: false,
        message: err instanceof Error ? err.message : "Registration failed",
      });
    }
  },
);

// POST /api/auth/login
router.post(
  "/login",
  authLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, password } = req.body as {
        email: string;
        password: string;
      };
      if (!email?.trim() || !password) {
        res
          .status(400)
          .json({ success: false, message: "Email and password are required" });
        return;
      }
      const user = await User.findOne({
        email: email.toLowerCase().trim(),
      }).select("+password");
      if (!user || !(await user.comparePassword(password))) {
        res
          .status(401)
          .json({ success: false, message: "Invalid email or password" });
        return;
      }
      const token = generateToken(String(user._id));
      res.json({ success: true, token, user: userToJSON(user) });
    } catch (err) {
      res.status(500).json({
        success: false,
        message: err instanceof Error ? err.message : "Login failed",
      });
    }
  },
);

// GET /api/auth/me
router.get("/me", protect, (req: AuthRequest, res: Response): void => {
  if (!req.user) {
    res.status(401).json({ success: false, message: "Not authenticated" });
    return;
  }
  res.json({ success: true, user: userToJSON(req.user) });
});

// POST /api/auth/forgot-password
// Generates a 6-digit code, stores hashed version in DB, emails it to user.
// In dev mode (no email configured) the code is returned in the response
// AND printed to the server console.
router.post(
  "/forgot-password",
  resetLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email } = req.body as { email: string };
      if (!email?.trim()) {
        res.status(400).json({ success: false, message: "Email is required" });
        return;
      }

      const user = await User.findOne({ email: email.toLowerCase().trim() });
      if (!user) {
        // Don't reveal whether the email exists
        res.json({
          success: true,
          emailSent: false,
          message: "If that email is registered, a reset code has been sent.",
        });
        return;
      }

      // Generate 6-digit code
      const plainCode = Math.floor(100000 + Math.random() * 900000).toString();
      const hashedCode = crypto
        .createHash("sha256")
        .update(plainCode)
        .digest("hex");

      user.resetToken = hashedCode;
      user.resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 min
      await user.save({ validateBeforeSave: false });

      // Send email (or log to console in dev)
      const result = await sendResetCode(user.email, user.name, plainCode);

      if (result.sent) {
        // Email was sent — don't include code in response
        res.json({
          success: true,
          emailSent: true,
          message: `Reset code sent to ${user.email}. Check your inbox (and spam folder).`,
        });
      } else {
        // No email configured — return code in response for dev/testing
        res.json({
          success: true,
          emailSent: false,
          devCode: result.devCode,
          message:
            "No email service configured. Reset code is shown below (dev mode only).",
        });
      }
    } catch (err) {
      console.error("forgot-password error:", err);
      res
        .status(500)
        .json({ success: false, message: "Failed to generate reset code" });
    }
  },
);

// POST /api/auth/reset-password
router.post(
  "/reset-password",
  resetLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { email, code, newPassword } = req.body as {
        email: string;
        code: string;
        newPassword: string;
      };
      if (!email?.trim() || !code?.trim() || !newPassword) {
        res.status(400).json({
          success: false,
          message: "Email, reset code and new password are required",
        });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({
          success: false,
          message: "New password must be at least 6 characters",
        });
        return;
      }

      const hashedCode = crypto
        .createHash("sha256")
        .update(code.trim())
        .digest("hex");
      const user = await User.findOne({
        email: email.toLowerCase().trim(),
        resetToken: hashedCode,
        resetTokenExpiry: { $gt: new Date() },
      }).select("+password +resetToken +resetTokenExpiry");

      if (!user) {
        res.status(400).json({
          success: false,
          message: "Invalid or expired reset code. Please request a new one.",
        });
        return;
      }

      user.password = newPassword;
      user.resetToken = undefined;
      user.resetTokenExpiry = undefined;
      await user.save();

      const token = generateToken(String(user._id));
      res.json({
        success: true,
        token,
        user: userToJSON(user),
        message: "Password reset successfully!",
      });
    } catch (err) {
      res
        .status(500)
        .json({ success: false, message: "Failed to reset password" });
    }
  },
);

// GET /api/auth/lookup?email=... — find user by email (for friend add)
// Returns: { success, user: { _id, name, email } }
router.get("/lookup", protect, async (req, res): Promise<void> => {
  try {
    const { email } = req.query as { email: string };
    if (!email?.trim()) {
      res.status(400).json({ success: false, error: "Email required" });
      return;
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select("_id name email")
      .lean();
    if (!user) {
      res.status(404).json({ success: false, error: "User not found" });
      return;
    }
    res.json({
      success: true,
      user: { _id: user._id.toString(), name: user.name, email: user.email },
    });
  } catch {
    res.status(500).json({ success: false, error: "Lookup failed" });
  }
});

export default router;
