import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import mongoose, { HydratedDocument } from "mongoose";
import { User } from "../models/User";

export interface AuthRequest extends Request {
  user?: HydratedDocument<any>;
}

interface JwtPayload extends jwt.JwtPayload {
  userId: string;
}

export async function protect(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Not authorized. No token.",
      });
      return;
    }

    const token = authHeader.split(" ")[1];

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET not configured");
    }

    const decoded = jwt.verify(token, secret) as JwtPayload;

    if (!decoded.userId || !mongoose.Types.ObjectId.isValid(decoded.userId)) {
      res.status(401).json({
        success: false,
        message: "Invalid token payload",
      });
      return;
    }

    const user = await User.findById(decoded.userId).select("-password");

    if (!user) {
      res.status(401).json({
        success: false,
        message: "User not found",
      });
      return;
    }

    req.user = user;

    next();
  } catch (err) {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
}
