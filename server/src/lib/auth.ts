import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { Role } from "@prisma/client";
import { prisma } from "./prisma";

export interface AuthedRequest extends Request { userId: string }

export const signToken = (userId: string) =>
  jwt.sign({ sub: userId }, process.env.JWT_SECRET!, { expiresIn: "7d" });

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization?.replace("Bearer ", "");
  try {
    const payload = jwt.verify(header ?? "", process.env.JWT_SECRET!) as { sub: string };
    (req as unknown as AuthedRequest).userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Not signed in" });
  }
}

const WRITE_ROLES: Role[] = ["OWNER", "ADMIN", "MEMBER"];

/** Returns the member row if the user may access the project, else null. */
export async function getAccess(userId: string, projectId: string, write = false) {
  const m = await prisma.member.findUnique({ where: { userId_projectId: { userId, projectId } } });
  if (!m) return null;
  if (write && !WRITE_ROLES.includes(m.role)) return null;
  return m;
}
