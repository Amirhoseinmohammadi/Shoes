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
  /** @deprecated فروشگاه مستقل از تلگرام است */
  isTelegram: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  refreshSession: () => Promise<AuthUser | null>;
  setAuthenticatedUser: (nextUser: AuthUser | null) => void;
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
  const mountedRef = useRef(true);

  const refreshSession = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const response = await fetch("/api/auth/session", {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) {
        if (mountedRef.current) setUser(null);
        return null;
      }
      const result = await response.json();
      const sessionUser: AuthUser | null =
        result?.user || result?.data?.user || null;

      if (result?.success && sessionUser?.id) {
        if (mountedRef.current) setUser(sessionUser);
        return sessionUser;
      }

      if (mountedRef.current) setUser(null);
      return null;
    } catch {
      if (mountedRef.current) setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    const init = async () => {
      try {
        await refreshSession();
      } finally {
        if (mountedRef.current && !cancelled) {
          setLoading(false);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      mountedRef.current = false;
    };
  }, [refreshSession]);

  const setAuthenticatedUser = useCallback((nextUser: AuthUser | null) => {
    if (mountedRef.current) {
      setUser(nextUser);
    }
  }, []);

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
      isTelegram: false,
      isAuthenticated: Boolean(user?.id),
      isAdmin: user?.isAdmin ?? false,
      refreshSession,
      setAuthenticatedUser,
      logout,
    }),
    [user, loading, refreshSession, setAuthenticatedUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
