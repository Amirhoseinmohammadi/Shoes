"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
  useRef,
  useMemo,
  useCallback,
} from "react";
import type { AuthUser } from "@/types/auth";

/** @deprecated از `AuthUser` در `@/types/auth` استفاده کنید */
export type TelegramUser = AuthUser;

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  isTelegram: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [isTelegram, setIsTelegram] = useState(false);

  const mountedRef = useRef(true);

  const validateAndSetUser = useCallback(async (initData: string) => {
    try {
      const response = await fetch("/api/validate-init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initData }),
        credentials: "include",
      });

      if (!response.ok) {
        console.error("❌ Validation failed:", response.status);
        return false;
      }

      const result = await response.json();
      const validatedUser = result.user || result.data?.user;

      if (result.success && validatedUser && mountedRef.current) {
        setUser(validatedUser);
        return true;
      }

      console.error("❌ Validation error:", result?.error);
      return false;
    } catch (err) {
      console.error("❌ Validation exception:", err);
      return false;
    }
  }, []);

  const checkExistingSession = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/session", {
        credentials: "include",
      });
      if (!response.ok) return false;
      const result = await response.json();
      const sessionUser = result.user || result.data?.user;
      if (result.success && sessionUser && mountedRef.current) {
        setUser(sessionUser);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    if (typeof window === "undefined") return;

    const initAuth = async () => {
      try {
        const tg = (window as any).Telegram?.WebApp;
        const tgUser = tg?.initDataUnsafe?.user;
        const initData = tg?.initData;
        const hasTelegramInit = Boolean(tg && tgUser?.id && initData);

        if (mountedRef.current && !cancelled) {
          setIsTelegram(hasTelegramInit);
        }

        if (hasTelegramInit) {
          try {
            tg.ready?.();
            tg.expand?.();
          } catch {}
          await validateAndSetUser(initData);
          return;
        }

        const restored = await checkExistingSession();
        if (!restored && mountedRef.current && !cancelled) {
          setUser(null);
        }
      } catch (error) {
        console.error("❌ Auth initialization error:", error);
        if (mountedRef.current && !cancelled) {
          setUser(null);
        }
      } finally {
        if (mountedRef.current && !cancelled) {
          setLoading(false);
        }
      }
    };

    if ((window as any).Telegram?.WebApp?.initData) {
      initAuth();
      return () => {
        cancelled = true;
        mountedRef.current = false;
      };
    }

    let tries = 0;
    const maxTries = 20;

    const interval = setInterval(() => {
      tries++;

      if ((window as any).Telegram?.WebApp?.initData || tries >= maxTries) {
        clearInterval(interval);
        initAuth();
      }
    }, 100);

    return () => {
      cancelled = true;
      mountedRef.current = false;
      clearInterval(interval);
    };
  }, [validateAndSetUser, checkExistingSession]);

  const logout = useCallback(async () => {
    try {
      
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.error("❌ Logout error:", err);
    } finally {
      if (mountedRef.current) {
        setUser(null);
        window.location.href = "/";
      }
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isTelegram,
      isAuthenticated: !!user?.id,
      isAdmin: user?.isAdmin ?? false,
      logout,
    }),
    [user, loading, isTelegram, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
