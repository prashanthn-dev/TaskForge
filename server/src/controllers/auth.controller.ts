import "dotenv/config";
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { randomBytes } from "crypto";
import { prisma } from "../lib/prisma.js";

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not set. Add it to server/.env");
}

const ONE_WEEK_IN_SECONDS = 60 * 60 * 24 * 7;

function createToken(userId: number) {
  return jwt.sign({ userId }, JWT_SECRET as string, {
    expiresIn: ONE_WEEK_IN_SECONDS,
  });
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body ?? {};

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 191) {
      res.status(400).json({
        success: false,
        message: "Please enter a valid email",
      });
      return;
    }

    if (name.trim().length > 191) {
      res.status(400).json({
        success: false,
        message: "Name must be 191 characters or less",
      });
      return;
    }

    if (password.length < 8 || password.length > 72) {
      res.status(400).json({
        success: false,
        message: "Password must be between 8 and 72 characters",
      });
      return;
    }

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existing) {
      res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        passwordHash,
      },
    });

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      token: createToken(user.id),
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    // P2002 = unique value already used (two people registering at once)
    if ((error as { code?: string })?.code === "P2002") {
      res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
      return;
    }

    console.error("Register error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create account",
    });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || typeof password !== "string") {
      res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    const passwordMatches = user
      ? await bcrypt.compare(password, user.passwordHash)
      : false;

    if (!user || !passwordMatches) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Logged in successfully",
      token: createToken(user.id),
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to log in",
    });
  }
};

export const googleLogin = async (req: Request, res: Response) => {
  try {
    const googleClientId = process.env.GOOGLE_CLIENT_ID;

    if (!googleClientId) {
      console.error("GOOGLE_CLIENT_ID is not set in server/.env");
      res.status(500).json({
        success: false,
        message: "Google sign-in is not set up on the server",
      });
      return;
    }

    const { accessToken, credential } = req.body ?? {};

    const hasAccessToken =
      typeof accessToken === "string" && accessToken.length > 0;
    const hasCredential =
      typeof credential === "string" && credential.length > 0;

    if (!hasAccessToken && !hasCredential) {
      res.status(400).json({
        success: false,
        message: "Google credential is required",
      });
      return;
    }

    const googleClient = new OAuth2Client(googleClientId);

    let email: string | undefined;
    let emailVerified = false;
    let displayName: string | undefined;

    try {
      if (hasAccessToken) {
        // Ask Google who this token was issued to, and make sure it is our app
        const info = await googleClient.getTokenInfo(accessToken);

        if (info.aud !== googleClientId) {
          throw new Error("Token was not issued for this app");
        }

        const profileResponse = await fetch(
          "https://www.googleapis.com/oauth2/v3/userinfo",
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );

        if (!profileResponse.ok) {
          throw new Error("Could not read the Google profile");
        }

        const profile = (await profileResponse.json()) as {
          email?: string;
          email_verified?: boolean | string;
          name?: string;
        };

        email = profile.email;
        emailVerified =
          profile.email_verified === true || profile.email_verified === "true";
        displayName = profile.name;
      } else {
        const ticket = await googleClient.verifyIdToken({
          idToken: credential,
          audience: googleClientId,
        });
        const payload = ticket.getPayload();

        email = payload?.email;
        emailVerified = payload?.email_verified === true;
        displayName = payload?.name;
      }
    } catch {
      res.status(401).json({
        success: false,
        message: "Google sign-in failed. Please try again",
      });
      return;
    }

    if (!email || !emailVerified) {
      res.status(401).json({
        success: false,
        message: "Your Google email could not be verified",
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const name = (displayName ?? cleanEmail.split("@")[0]).slice(0, 191);

    let user = await prisma.user.findUnique({ where: { email: cleanEmail } });

    if (!user) {
      // Google users have no password. Store a random value nobody can use.
      const unusablePassword = randomBytes(32).toString("hex");
      const passwordHash = await bcrypt.hash(unusablePassword, 10);

      user = await prisma.user.create({
        data: { name, email: cleanEmail, passwordHash },
      });
    }

    res.status(200).json({
      success: true,
      message: "Logged in with Google",
      token: createToken(user.id),
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Google login error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to log in with Google",
    });
  }
};