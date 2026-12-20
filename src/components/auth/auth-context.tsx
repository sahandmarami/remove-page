"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  clearSession,
  fetchGitHubUser,
  loadSession,
  openGitHubPopup,
  saveSession,
  GH_OAUTH_WORKER,
  type GHSession,
  type GHUser,
} from "@/lib/github-auth";

export type AuthModalMode = "login" | "signup";

type AuthContextValue = {
  user: GHUser | null;
  /** the zero-scope GitHub token backing the current session (null when signed out) */
  token: string | null;
  /** true until the persisted session has been read once (prevents flicker) */
  initializing: boolean;
  /** validate a fresh GitHub token, persist the session and return the user */
  signInWithToken: (token: string) => Promise<GHUser>;
  /** one-click popup login via the OAuth relay (only wired when GH_OAUTH_WORKER is set) */
  signInWithPopup: () => Promise<GHUser>;
  signOut: () => Promise<void>;
  authOpen: boolean;
  authMode: AuthModalMode;
  openAuth: (mode?: AuthModalMode) => void;
  closeAuth: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<GHSession | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthModalMode>("login");

  // restore the persisted GitHub session (instant, offline-friendly)
  useEffect(() => {
    setSession(loadSession());
    setInitializing(false);
  }, []);

  const signInWithToken = useCallback(async (rawToken: string) => {
    const user = await fetchGitHubUser(rawToken);
    const next: GHSession = { user, token: rawToken.trim() };
    saveSession(next);
    setSession(next);
    return user;
  }, []);

  const signInWithPopup = useCallback(async () => {
    const next = await openGitHubPopup(GH_OAUTH_WORKER);
    saveSession(next);
    setSession(next);
    return next.user;
  }, []);

  const signOut = useCallback(async () => {
    clearSession();
    setSession(null);
  }, []);

  const openAuth = useCallback((mode: AuthModalMode = "login") => {
    setAuthMode(mode);
    setAuthOpen(true);
  }, []);

  const closeAuth = useCallback(() => setAuthOpen(false), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      initializing,
      signInWithToken,
      signInWithPopup,
      signOut,
      authOpen,
      authMode,
      openAuth,
      closeAuth,
    }),
    [session, initializing, signInWithToken, signInWithPopup, signOut, authOpen, authMode, openAuth, closeAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
