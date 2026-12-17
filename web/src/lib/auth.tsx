import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from "react";
import { AuthResult, post, User } from "./api";
import { clearSession, getUser, setSession } from "./session";

export const DEMO_EMAIL = "demo@stride.app";
export const DEMO_PASSWORD = "demo-pass-123";

interface AuthState {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  startDemo: () => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getUser());

  const finish = useCallback((r: AuthResult) => {
    setSession(r.token, r.user);
    setUser(r.user);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      login: async (email, password) => finish(await post<AuthResult>("/auth/login", { email, password })),
      register: async (name, email, password) =>
        finish(await post<AuthResult>("/auth/register", { name, email, password })),
      startDemo: async () => {
        try {
          finish(await post<AuthResult>("/auth/login", { email: DEMO_EMAIL, password: DEMO_PASSWORD }));
        } catch {
          finish(await post<AuthResult>("/auth/register", { name: "Demo User", email: DEMO_EMAIL, password: DEMO_PASSWORD }));
        }
      },
      logout: () => {
        clearSession();
        setUser(null);
      },
    }),
    [user, finish]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
