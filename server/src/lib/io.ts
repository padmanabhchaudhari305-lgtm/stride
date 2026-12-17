import { Server } from "socket.io";
import type { Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import { prisma } from "./prisma";

let io: Server;

export function initIo(http: HttpServer, origin: string) {
  io = new Server(http, { cors: { origin } });

  io.use((socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth.token, process.env.JWT_SECRET!) as { sub: string };
      socket.data.userId = payload.sub;
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("project:join", async (projectId: string) => {
      const m = await prisma.member.findUnique({
        where: { userId_projectId: { userId: socket.data.userId, projectId } },
      });
      if (m) socket.join(`project:${projectId}`);
    });
  });
}

export const broadcast = (projectId: string, event: string, data: unknown) =>
  io.to(`project:${projectId}`).emit(event, data);
