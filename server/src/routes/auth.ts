import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { signToken } from "../lib/auth";

export const authRouter = Router();

const credentials = z.object({ email: z.string().email(), password: z.string().min(8) });

authRouter.post("/register", async (req, res) => {
  const parsed = credentials.extend({ name: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a name, a valid email and a password of 8+ characters" });
  const { email, password, name } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } }))
    return res.status(409).json({ error: "Email already registered" });
  const user = await prisma.user.create({
    data: { email, name, passwordHash: await bcrypt.hash(password, 10) },
  });
  res.json({ token: signToken(user.id), user: { id: user.id, name, email } });
});

authRouter.post("/login", async (req, res) => {
  const parsed = credentials.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a valid email and password" });
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash)))
    return res.status(401).json({ error: "Wrong email or password" });
  res.json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
});
