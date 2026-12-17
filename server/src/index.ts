import "dotenv/config";
import http from "http";
import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth";
import { projectRouter } from "./routes/projects";
import { taskRouter } from "./routes/tasks";
import { initIo } from "./lib/io";

const app = express();
const origin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
app.use(cors({ origin }));
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));
app.use("/auth", authRouter);
app.use("/projects", projectRouter);
app.use("/", taskRouter);

const server = http.createServer(app);
initIo(server, origin);
server.listen(process.env.PORT ?? 4000, () => console.log("API on :" + (process.env.PORT ?? 4000)));
