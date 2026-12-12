import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export interface UserProfile {
  username: string | null;
  role: string | null;
  apartment: string | null;
}

interface Account {
  userId: string;
  profile: UserProfile | null;
  profileUnavailable: boolean;
}
interface AppSession { user: { id: string; email: string; user_metadata: { display_name: string } } }

const AuthContext = createContext<{
  session: AppSession | null;
  loading: boolean;
  account: Account | null;
} | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AppSession | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [account, setAccount] = useState<Account | null>(null);
  const userId = session?.user.id;

  useEffect(() => {
    const restore = () => {
      const token = localStorage.getItem("sentineliot_session");
      if (!token) { setSession(null); setAccount(null); setInitializing(false); return; }
      try {
        const payload = JSON.parse(atob(token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/")));
        if (payload.exp * 1000 <= Date.now()) throw new Error("expired");
        const profile = { username: payload.sub, role: payload.role, apartment: payload.apartment };
        setSession({ user: { id: payload.sub, email: payload.sub, user_metadata: { display_name: payload.sub } } });
        setAccount({ userId: payload.sub, profile, profileUnavailable: false });
      } catch { localStorage.removeItem("sentineliot_session"); setSession(null); setAccount(null); }
      setInitializing(false);
    };
    restore();
    window.addEventListener("sentineliot-auth-change", restore);
    return () => window.removeEventListener("sentineliot-auth-change", restore);
  }, []);

  const current = userId && account?.userId === userId ? account : null;
  return (
    <AuthContext.Provider value={{ session, account: current, loading: initializing || Boolean(userId && !current) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const state = useContext(AuthContext);
  if (!state) throw new Error("useAuth must be used inside AuthProvider");
  return state;
}
