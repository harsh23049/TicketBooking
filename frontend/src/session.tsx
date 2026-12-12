import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, errorMessage, sessionExpired, type User } from "./api.js";

const storageKey = "ticketbooking.session";

interface Session {
  user: User | null;
  token: string | null;
  loading: boolean;
  notice: string;
  error: string;
  login(email: string, password: string): Promise<void>;
  logout(): void;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(storageKey));
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const logout = useCallback(() => {
    sessionStorage.removeItem(storageKey);
    setToken(null);
    setUser(null);
    setLoading(false);
    setError("");
  }, []);

  useEffect(() => {
    function expire() {
      logout();
      setNotice("Your session expired. Sign in again.");
    }
    window.addEventListener(sessionExpired, expire);
    return () => window.removeEventListener(sessionExpired, expire);
  }, [logout]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    api<{ user: User }>("/auth/me", { token, signal: controller.signal })
      .then((session) => {
        if (!controller.signal.aborted) setUser(session.user);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted && sessionStorage.getItem(storageKey)) setError(errorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  async function login(email: string, password: string) {
    const session = await api<{ token: string; user: User }>("/auth/login", {
      method: "POST", body: { email, password },
    });
    sessionStorage.setItem(storageKey, session.token);
    setToken(session.token);
    setUser(session.user);
    setError("");
    setNotice("");
  }

  return (
    <SessionContext.Provider value={{ token, user, loading, notice, error, login, logout }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("SessionProvider is required.");
  return session;
}
