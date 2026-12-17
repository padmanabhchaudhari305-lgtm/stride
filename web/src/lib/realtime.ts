import { io } from "socket.io-client";
import { API_URL, DEMO } from "./api";
import { getToken } from "./session";

/** Calls onChange whenever someone changes the project. Returns an unsubscribe function. */
export function subscribe(projectId: string, onChange: () => void): () => void {
  if (DEMO) {
    // Demo mode: other browser tabs act as teammates.
    const channel = new BroadcastChannel("stride");
    channel.onmessage = (e) => {
      if (e.data?.projectId === projectId) onChange();
    };
    return () => channel.close();
  }
  const socket = io(API_URL, { auth: { token: getToken() } });
  socket.on("connect", () => socket.emit("project:join", projectId));
  socket.on("board:changed", onChange);
  return () => {
    socket.disconnect();
  };
}
