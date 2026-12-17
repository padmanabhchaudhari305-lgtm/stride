import type { User } from "./api";

const TOKEN = "stride.token";
const USER = "stride.user";

export const getToken = () => localStorage.getItem(TOKEN);

export function getUser(): User | null {
  try {
    return JSON.parse(localStorage.getItem(USER) ?? "null");
  } catch {
    return null;
  }
}

export function setSession(token: string, user: User) {
  localStorage.setItem(TOKEN, token);
  localStorage.setItem(USER, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(USER);
}
