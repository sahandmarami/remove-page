"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Github, Loader2, ShieldCheck, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/components/auth/auth-context";

/** static-export basePath — empty in dev */
const BP = process.env.NEXT_PUBLIC_BASE_PATH || "";

const POINTS = [
  "پنجره‌ی ورود گیت‌هاب باز می‌شود — فقط یک بار روی Authorize بزن.",
  "هیچ دسترسی‌ای به ریپوها گرفته نمی‌شود؛ فقط هویت عمومی‌ات خوانده می‌شود.",
  "نشست فقط داخل مرورگر خودت ذخیره می‌شود — نه ایمیل، نه رمز، نه توکن دستی.",
] as const;

/** GitHub-only login: one click opens the OAuth popup; the session lives in the browser */
export function AuthModal() {
  const { authOpen, closeAuth, signInWithPopup } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    closeAuth();
    setError(null);
  }

  async function doPopupLogin() {
    setBusy(true);
    setError(null);
    try {
      const u = await signInWithPopup();
      toast.success(`خوش آمدی، ${u.login}!`);
      closeAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود — دوباره امتحان کن");
    } finally {
      setBusy(false);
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
            className="absolute end-3 top-3 rounded-full bg-white/20 p-1.5 text-white ring-1 ring-white/30 transition-colors hover:bg-white/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* the one and only login path — GitHub OAuth popup */}
          <button
            type="button"
            onClick={doPopupLogin}
            disabled={busy}
            className="btn-shine metallic-gradient flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white shadow-lg transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : (
              <Github className="h-4.5 w-4.5" />
            )}
            {busy ? "در حال ورود…" : "ورود سریع با گیت‌هاب"}
          </button>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-[11px] font-bold leading-5 text-destructive">
              <span className="mt-0.5 block h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />
              {error}
            </div>
          )}

          {/* what happens on login */}
          <ul className="space-y-2 rounded-2xl border border-line bg-chip px-3.5 py-3">
            {POINTS.map((p, i) => (
              <li key={i} className="flex items-start gap-2 text-[11px] font-bold leading-5 text-soft">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neon" />
                {p}
              </li>
            ))}
          </ul>

          <p className="text-center text-[10px] font-bold leading-4 text-soft">
            ورود فقط با حساب گیت‌هاب انجام می‌شود — سریع‌تر و امن‌تر از توکن دستی.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
