import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { AuthedRequest, getAccess, requireAuth } from "../lib/auth";
import { rankBetween } from "../lib/rank";
import { broadcast } from "../lib/io";

export const taskRouter = Router();
taskRouter.use(requireAuth);

async function log(projectId: string, actorId: string, type: string, payload: object) {
  await prisma.activity.create({ data: { projectId, actorId, type, payload } });
  broadcast(projectId, "board:changed", { type, actorId });
}

// Create a task at the bottom of a column. A transaction gives each project an atomic sequence (STR-1, STR-2...).
taskRouter.post("/projects/:projectId/tasks", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  const { projectId } = req.params;
  if (!(await getAccess(userId, projectId, true))) return res.status(403).json({ error: "You can't edit this project" });

  const parsed = z.object({
    columnId: z.string(),
    title: z.string().min(1).max(200),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "A title (max 200 characters) is required" });

  const task = await prisma.$transaction(async (tx) => {
    const project = await tx.project.update({ where: { id: projectId }, data: { taskSeq: { increment: 1 } } });
    const last = await tx.task.findFirst({ where: { columnId: parsed.data.columnId }, orderBy: { rank: "desc" } });
    return tx.task.create({
      data: { ...parsed.data, projectId, number: project.taskSeq, rank: rankBetween(last?.rank, null) },
    });
  });
  await log(projectId, userId, "task.created", { taskId: task.id, title: task.title });
  res.status(201).json(task);
});

taskRouter.patch("/tasks/:id", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  const existing = await prisma.task.findUnique({ where: { id: req.params.id } });
  if (!existing || !(await getAccess(userId, existing.projectId, true)))
    return res.status(404).json({ error: "Not found" });

  const parsed = z.object({
    title: z.string().min(1).max(200).optional(),
    body: z.string().optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
    points: z.number().int().nullable().optional(),
    assigneeId: z.string().nullable().optional(),
    dueDate: z.coerce.date().nullable().optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid task fields" });

  const task = await prisma.task.update({ where: { id: existing.id }, data: parsed.data });
  await log(existing.projectId, userId, "task.updated", { taskId: task.id, title: task.title, fields: Object.keys(parsed.data) });
  res.json(task);
});

// Move / reorder. `beforeId` = place directly above that task; omit to drop at the bottom.
taskRouter.post("/tasks/:id/move", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  const task = await prisma.task.findUnique({ where: { id: req.params.id } });
  if (!task || !(await getAccess(userId, task.projectId, true)))
    return res.status(404).json({ error: "Not found" });

  const parsed = z.object({ columnId: z.string(), beforeId: z.string().nullable().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid move" });
  const { columnId, beforeId } = parsed.data;

  const column = await prisma.column.findFirst({ where: { id: columnId, projectId: task.projectId } });
  if (!column) return res.status(400).json({ error: "Column is not in this project" });

  const siblings = await prisma.task.findMany({
    where: { columnId, id: { not: task.id } },
    orderBy: { rank: "asc" },
    select: { id: true, rank: true },
  });

  if (column.wipLimit && task.columnId !== columnId && siblings.length >= column.wipLimit)
    return res.status(409).json({ error: `"${column.name}" is at its limit of ${column.wipLimit}` });

  const idx = beforeId ? siblings.findIndex((s) => s.id === beforeId) : -1;
  const rank = idx >= 0
    ? rankBetween(siblings[idx - 1]?.rank, siblings[idx].rank)
    : rankBetween(siblings.at(-1)?.rank, null);

  const moved = await prisma.task.update({ where: { id: task.id }, data: { columnId, rank } });
  if (task.columnId !== columnId) {
    const from = await prisma.column.findUnique({ where: { id: task.columnId } });
    await log(task.projectId, userId, "task.moved", { taskId: task.id, title: task.title, from: from?.name, to: column.name });
  }
  else broadcast(task.projectId, "board:changed", { type: "task.reordered", actorId: userId });
  res.json(moved);
});

taskRouter.delete("/tasks/:id", async (req, res) => {
  const { userId } = req as unknown as AuthedRequest;
  const task = await prisma.task.findUnique({ where: { id: req.params.id } });
  if (!task || !(await getAccess(userId, task.projectId, true)))
    return res.status(404).json({ error: "Not found" });
  await prisma.task.delete({ where: { id: task.id } });
  await log(task.projectId, userId, "task.deleted", { title: task.title });
  res.json({ ok: true });
});
