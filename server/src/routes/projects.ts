import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, getAccess, requireAuth } from "../lib/auth";
import { broadcast } from "../lib/io";

export const projectRouter = Router();
projectRouter.use(requireAuth);

projectRouter.get("/", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  const projects = await prisma.project.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: "desc" },
  });
  res.json(projects);
});

projectRouter.post("/", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  const parsed = z.object({ name: z.string().min(1), key: z.string().min(2).max(5) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Name and a 2-5 letter key are required" });

  const project = await prisma.project.create({
    data: {
      name: parsed.data.name,
      key: parsed.data.key.toUpperCase(),
      members: { create: { userId, role: "OWNER" } },
      columns: {
        create: ["Backlog", "In progress", "Review", "Done"].map((name, i) => ({
          name, rank: (i + 1) * 1024, wipLimit: name === "In progress" ? 5 : null,
        })),
      },
    },
  });
  res.status(201).json(project);
});

projectRouter.get("/:id", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  if (!(await getAccess(userId, req.params.id))) return res.status(404).json({ error: "Not found" });
  const project = await prisma.project.findUnique({
    where: { id: req.params.id },
    include: {
      columns: {
        orderBy: { rank: "asc" },
        include: { tasks: { orderBy: { rank: "asc" }, include: { assignee: { select: { id: true, name: true } } } } },
      },
    },
  });
  res.json(project);
});

projectRouter.get("/:id/activity", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  if (!(await getAccess(userId, req.params.id))) return res.status(404).json({ error: "Not found" });
  res.json(
    await prisma.activity.findMany({
      where: { projectId: req.params.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { actor: { select: { name: true } } },
    })
  );
});

projectRouter.get("/:id/members", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  if (!(await getAccess(userId, req.params.id))) return res.status(404).json({ error: "Not found" });
  res.json(
    await prisma.member.findMany({
      where: { projectId: req.params.id },
      include: { user: { select: { id: true, name: true, email: true } } },
    })
  );
});

projectRouter.post("/:id/members", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  const me = await getAccess(userId, req.params.id);
  if (!me) return res.status(404).json({ error: "Not found" });
  if (me.role !== "OWNER" && me.role !== "ADMIN")
    return res.status(403).json({ error: "Only owners and admins can invite people" });

  const parsed = z.object({ email: z.string().email(), role: z.enum(["ADMIN", "MEMBER", "VIEWER"]) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a valid email and role" });

  const invitee = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (!invitee) return res.status(404).json({ error: "No account uses that email yet" });

  await prisma.member.upsert({
    where: { userId_projectId: { userId: invitee.id, projectId: req.params.id } },
    create: { userId: invitee.id, projectId: req.params.id, role: parsed.data.role },
    update: { role: parsed.data.role },
  });
  broadcast(req.params.id, "board:changed", { type: "member.added", actorId: userId });
  res.json({ ok: true });
});
