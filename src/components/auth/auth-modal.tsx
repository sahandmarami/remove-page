"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  ExternalLink,
  Github,
  KeyRound,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/components/auth/auth-context";
import { GH_OAUTH_WORKER, GH_TOKEN_URL } from "@/lib/github-auth";

/** static-export basePath — empty in dev */
const BP = process.env.NEXT_PUBLIC_BASE_PATH || "";

const STEPS = [
  "روی «ساخت توکن در گیت‌هاب» بزن تا صفحه‌ی ساخت توکن باز شود.",
  "هیچ تیک دسترسی‌ای لازم نیست — همه را خالی بگذار و Generate token را بزن.",
  "توکن ساخته‌شده (ghp_… یا github_pat_…) را کپی کن و همین‌جا وارد کن.",
] as const;

/** single-step GitHub login: create a zero-scope token on GitHub, paste it here.
 *  the token is validated against api.github.com and stored only in the browser */
export function AuthModal() {
  const { authOpen, closeAuth, signInWithToken, signInWithPopup } = useAuth();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [popupBusy, setPopupBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    closeAuth();
    setError(null);
  }

  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    const t = token.trim();
    if (!t) {
      setError("توکن را همین‌جا وارد کن — چیزی paste نشده");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const u = await signInWithToken(t);
      toast.success(`خوش آمدی، ${u.login}!`);
      setToken("");
      closeAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود — دوباره امتحان کن");
    } finally {
      setBusy(false);
    }
  }

  async function doPopupLogin() {
    setPopupBusy(true);
    setError(null);
    try {
      const u = await signInWithPopup();
      toast.success(`خوش آمدی، ${u.login}!`);
      closeAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود — دوباره امتحان کن");
    } finally {
      setPopupBusy(false);
    }
  }

  return (
    <Dialog open={authOpen} onOpenChange={(o) => (o ? null : close())}>
      <DialogContent className="panel-solid max-w-[25rem] gap-0 overflow-hidden border-line p-0 rounded-3xl shadow-2xl" showCloseButton={false}>
        <DialogTitle className="sr-only">ورود با گیت‌هاب</DialogTitle>

        {/* brand hero band */}
        <div className="metallic-gradient relative flex items-center gap-3 overflow-hidden px-5 py-4">
          <span className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/15 blur-xl" />
          <span className="pointer-events-none absolute -bottom-12 left-10 h-24 w-24 rounded-full bg-white/10 blur-lg" />
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 shadow-inner ring-1 ring-white/30">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${BP}/icon-192.png`} alt="" className="h-9 w-9 rounded-xl object-cover" width={36} height={36} />
          </span>
          <div className="min-w-0">
            <p className="select-none text-base font-extrabold tracking-wide text-white" dir="ltr">
              Remove&nbsp;Page
            </p>
            <p className="text-[11px] font-bold leading-4 text-white/85">
              ورود با حساب گیت‌هاب — بدون ایمیل و رمز
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="بستن"
            className="absolute end-3 top-3 rounded-full bg-black/20 p-1.5 text-white/90 transition-colors hover:bg-black/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* step-by-step guide */}
          <ol className="space-y-1.5 rounded-2xl border border-line bg-chip px-3.5 py-3">
            {STEPS.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-[11px] font-bold leading-5 text-soft">
                <span className="metallic-gradient mt-0.5 grid h-4.5 w-4.5 shrink-0 place-items-center rounded-full text-[9px] font-extrabold text-white">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11px] font-bold leading-5 text-destructive">
              <span className="mt-0.5 block h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />
              {error}
            </div>
          )}

          <form onSubmit={doLogin} className="space-y-3.5">
            {/* one-click popup login — visible only when an OAuth relay is deployed */}
            {GH_OAUTH_WORKER && (
              <button
                type="button"
                onClick={doPopupLogin}
                disabled={popupBusy || busy}
                className="btn-shine metallic-gradient flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white shadow-lg transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              >
                {popupBusy ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <Github className="h-4.5 w-4.5" />
                )}
                ورود سریع با گیت‌هاب
              </button>
            )}

            {/* open the token-creation page */}
            <a
              href={GH_TOKEN_URL}
              target="_blank"
              rel="noreferrer"
              className="btn-shine metallic-gradient flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white shadow-lg transition-all hover:brightness-110 active:scale-[0.98]"
            >
              <Github className="h-4.5 w-4.5" />
              ساخت توکن در گیت‌هاب
              <ExternalLink className="h-3.5 w-3.5 opacity-70" />
            </a>

            {/* paste the token */}
            <div className="relative">
              <KeyRound className="absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft" />
              <input
                dir="ltr"
                type="password"
                inputMode="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="ghp_… / github_pat_…"
                autoComplete="off"
                spellCheck={false}
                className="h-11 w-full rounded-xl border border-line bg-chip px-3 pe-10 text-left text-xs font-bold outline-none transition-colors placeholder:text-soft/60 focus:border-cyan-line"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="btn-shine flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-line bg-surface text-sm font-extrabold shadow-md transition-all hover:border-cyan-line hover:text-cyan-ink active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              ورود به استودیو
            </button>
          </form>

          <p className="flex items-start gap-1.5 text-[10px] font-bold leading-4 text-soft">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon" />
            این توکن فقط هویت عمومی‌ات را می‌خواند، فقط با api.github.com صحبت می‌کند و فقط داخل مرورگر خودت ذخیره می‌شود.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
