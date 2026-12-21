import "dotenv/config";
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

declare global {
  namespace Express {
    interface Request {
      userId?: number;
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not set. Add it to server/.env");
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Please log in to continue",
    });
    return;
  }

  const token = header.slice(7);

  try {
    const payload = jwt.verify(token, JWT_SECRET as string);

    if (typeof payload === "string" || typeof payload.userId !== "number") {
      res.status(401).json({
        success: false,
        message: "Invalid login. Please log in again",
      });
      return;
    }

    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Login expired or invalid. Please log in again",
    });
  }
}