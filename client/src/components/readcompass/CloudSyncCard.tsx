import { Cloud, CloudOff, LogOut, RefreshCw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  isSupabaseConfigured,
  pullStateFromSupabase,
  pushStateToSupabase,
  signInWithEmail,
  signOutSupabase,
  signUpWithEmail,
  type SupabaseSession,
} from "@/lib/supabase";
import type { DemoState } from "@/lib/readcompass";

type Props = {
  session: SupabaseSession | null;
  onSessionChange: (session: SupabaseSession | null) => void;
  state: DemoState;
  onReplaceState: (next: DemoState) => void;
  syncStatus: "idle" | "syncing" | "synced" | "error";
  lastSyncedAt: string | null;
};

export default function CloudSyncCard({
  session,
  onSessionChange,
  state,
  onReplaceState,
  syncStatus,
  lastSyncedAt,
}: Props) {
  const configured = isSupabaseConfigured();
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const handleAuth = async (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim() || password.length < 6) {
      toast.info("Enter a valid email and a password of at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      if (authMode === "signup") {
        const res = await signUpWithEmail(email, password);
        if (res.needsEmailConfirmation) {
          toast.success("Account created! Check your email to confirm, then sign in.");
          setAuthMode("signin");
          return;
        }
        if (res.session) {
          onSessionChange(res.session);
          await pushStateToSupabase(res.session, state);
          toast.success("Signed up and backed up your reading journey to Supabase.");
        }
      } else {
        const nextSession = await signInWithEmail(email, password);
        onSessionChange(nextSession);
        const pulled = await pullStateFromSupabase(nextSession);
        if (pulled.hasRemoteData && pulled.state) {
          onReplaceState(pulled.state);
          toast.success("Signed in and restored your reading life from Supabase.");
        } else {
          await pushStateToSupabase(nextSession, state);
          toast.success("Signed in and saved your current browser progress to Supabase.");
        }
      }
      setPassword("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async () => {
    if (!session || busy) return;
    setBusy(true);
    try {
      await pushStateToSupabase(session, state);
      toast.success("Reading life synced to Supabase.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not sync to Supabase.");
    } finally {
      setBusy(false);
    }
  };

  const handlePull = async () => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const pulled = await pullStateFromSupabase(session);
      if (pulled.hasRemoteData && pulled.state) {
        onReplaceState(pulled.state);
        toast.success("Loaded latest data from Supabase.");
      } else {
        toast.info("No cloud data saved yet for this account.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load from Supabase.");
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOutSupabase(session);
      onSessionChange(null);
      toast("Signed out. Your data remains safe in localStorage.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="voice-studio-card cloud-sync-card">
      <div className="voice-studio-head">
        <div>
          <span className="eyebrow">
            {configured ? "SUPABASE CLOUD SYNC" : "SUPABASE READY · ENV VARS NEEDED"}
          </span>
          <h3>{session ? "Synced across devices" : "Keep your reading life everywhere"}</h3>
          <p>
            {session
              ? `Signed in as ${session.user.email ?? "reader"}. Reading DNA, library, reflections, sessions, feedback, and action tasks sync securely with RLS.`
              : "Sign in with email & password to sync to Supabase. While signed out, everything works offline in this browser."}
          </p>
        </div>
        <span className="cloud-sync-pill">
          {session ? <Cloud size={14} /> : <CloudOff size={14} />}
          {session
            ? syncStatus === "syncing"
              ? "Syncing…"
              : syncStatus === "error"
                ? "Sync paused"
                : lastSyncedAt
                  ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                  : "Connected"
            : "Local only"}
        </span>
      </div>

      {!configured ? (
        <p className="metadata-honesty">
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in Vercel environment variables and run{" "}
          <code>supabase/migrations/0001_page_pause_schema.sql</code> in the Supabase SQL Editor.
        </p>
      ) : session ? (
        <div className="voice-studio-row">
          <button type="button" className="sarvam-mini-button" disabled={busy} onClick={() => void handlePush()}>
            <RefreshCw size={13} /> Sync now
          </button>
          <button type="button" className="sarvam-mini-button" disabled={busy} onClick={() => void handlePull()}>
            <Cloud size={13} /> Restore from cloud
          </button>
          <button type="button" className="sarvam-mini-button" disabled={busy} onClick={() => void handleSignOut()}>
            <LogOut size={13} /> Sign out
          </button>
        </div>
      ) : (
        <form className="cloud-auth-form" onSubmit={(e) => void handleAuth(e)}>
          <div className="cloud-auth-fields">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              autoComplete="email"
              required
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              autoComplete={authMode === "signin" ? "current-password" : "new-password"}
              minLength={6}
              required
            />
          </div>
          <div className="cloud-auth-actions">
            <button type="submit" className="button-primary reflection-save-btn" disabled={busy}>
              {busy ? "Working…" : authMode === "signin" ? "Sign in & sync" : "Create account"}
            </button>
            <button
              type="button"
              className="text-link"
              onClick={() => setAuthMode((m) => (m === "signin" ? "signup" : "signin"))}
            >
              {authMode === "signin" ? "Need an account? Sign up" : "Have an account? Sign in"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
