"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2, ShieldCheck, X, XCircle } from "lucide-react";
import {
  APP_MANIFEST_STATE,
  buildAppManifest,
  GH_OAUTH_WORKER,
  exchangeAppCode,
  exchangeAuthCode,
  finishPopup,
  popPendingState,
  saveSession,
  type AppCredentials,
  type GHSession,
} from "@/lib/github-auth";

type Mode =
  | { kind: "none" }
  | { kind: "auth"; code: string; state: string }
  | { kind: "created"; code: string; creds: AppCredentials | null; error: string | null }
  | { kind: "setup" };

function clearQuery() {
  try {
    window.history.replaceState(null, "", window.location.pathname);
  } catch {
    /* ignore */
  }
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-chip px-3 py-2">
      <span className="shrink-0 text-[11px] font-extrabold text-soft">{label}</span>
      <code dir="ltr" className="min-w-0 flex-1 truncate text-left text-[11px] font-bold">
        {value}
      </code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          } catch {
            /* clipboard blocked */
          }
        }}
        className="shrink-0 rounded-lg border border-line bg-surface p-1.5 text-soft transition-colors hover:border-cyan-line hover:text-cyan-ink"
        aria-label={`کپی ${label}`}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-neon" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

const overlay =
  "fixed inset-0 z-[100] grid place-items-center bg-background/95 p-4 backdrop-blur";
const card =
  "panel-glass w-full max-w-md rounded-3xl border border-line p-6 shadow-2xl";

/** handles the three GitHub redirect/query modes on the site root:
 *  ?setup=app      → auto-submit the pre-filled app creation manifest
 *  ?code=…&state=… → popup login returned: verify state, exchange via relay
 *  ?code=…         → app creation returned: show the new app credentials   */
export function AuthReceiver() {
  const [mode, setMode] = useState<Mode>({ kind: "none" });
  const [authDone, setAuthDone] = useState<GHSession | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [manifest] = useState(() => buildAppManifest());
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const code = q.get("code");
    const state = q.get("state");

    if (q.get("setup") === "app" && !code) {
      clearQuery();
      setMode({ kind: "setup" });
      return;
    }

    // app-creation return: GitHub echoes the manifest marker state back
    // (older redirects carried no state at all). Must be checked BEFORE the
    // generic "code + state" popup-login branch below.
    if (code && (!state || state === APP_MANIFEST_STATE)) {
      clearQuery();
      setMode({ kind: "created", code, creds: null, error: null });
      return;
    }

    if (code && state) {
      clearQuery();
      setMode({ kind: "auth", code, state });
      return;
    }
    // regular visit — nothing to do
  }, []);

  // popup login: verify state then hand the code to the relay worker
  useEffect(() => {
    if (mode.kind !== "auth") return;
    const expected = popPendingState();
    if (!expected || expected !== mode.state) {
      setAuthError("نشست ورود نامعتبر است — پنجره ورود را ببند و دوباره امتحان کن");
      return;
    }
    if (!GH_OAUTH_WORKER) {
      setAuthError("واسط ورود هنوز مستقر نشده است");
      return;
    }
    setBusy(true);
    exchangeAuthCode(GH_OAUTH_WORKER, mode.code, mode.state)
      .then((session) => {
        saveSession(session);
        setAuthDone(session);
        finishPopup(session);
      })
      .catch((e: unknown) =>
        setAuthError(e instanceof Error ? e.message : "ورود ناموفق بود")
      )
      .finally(() => setBusy(false));
  }, [mode]);

  // app creation: exchange the manifest code for credentials
  useEffect(() => {
    if (mode.kind !== "created" || mode.creds || mode.error) return;
    // the code is carried in the mode itself — clearQuery() already wiped
    // it from the address bar, so re-reading location.search finds nothing
    if (!mode.code) return;
    exchangeAppCode(mode.code)
      .then((creds) => setMode({ kind: "created", code: mode.code, creds, error: null }))
      .catch((e: unknown) =>
        setMode({
          kind: "created",
          code: mode.code,
          creds: null,
          error: e instanceof Error ? e.message : "خطای ناشناخته",
        })
      );
  }, [mode]);

  // auto-submit the manifest form (GitHub pre-fills the whole app form)
  useEffect(() => {
    if (mode.kind !== "setup") return;
    const t = window.setTimeout(() => formRef.current?.submit(), 1200);
    return () => window.clearTimeout(t);
  }, [mode]);

  if (mode.kind === "none") return null;

  return (
    <div className={overlay} dir="rtl">
      {mode.kind === "setup" && (
        <div className={card}>
          <div className="flex items-center gap-2">
            <Loader2 className="metallic-text h-5 w-5 animate-spin" />
            <h2 className="text-sm font-extrabold">در حال انتقال به صفحه‌ی گیت‌هاب…</h2>
          </div>
          <p className="mt-2 text-xs font-bold leading-6 text-soft">
            در صفحه‌ی گیت‌هاب همه‌چیز از قبل پر شده — فقط دکمه‌ی
            <span dir="ltr" className="mx-1 rounded bg-chip px-1.5 py-0.5 text-[10px]">
              Create GitHub App
            </span>
            را بزن.
          </p>
          {/* fallback if the auto-submit is blocked */}
          <form
            ref={formRef}
            method="POST"
            action="https://github.com/settings/apps/new"
            className="hidden"
          >
            <input type="hidden" name="manifest" value={manifest.payload} />
            <input
              type="hidden"
              name="state"
              value={APP_MANIFEST_STATE}
            />
          </form>
          <button
            type="button"
            onClick={() => formRef.current?.submit()}
            className="btn-shine metallic-gradient mt-4 h-10 w-full rounded-2xl text-sm font-extrabold text-white shadow-lg transition-all hover:brightness-110 active:scale-[0.98]"
          >
            ادامه به گیت‌هاب
          </button>
        </div>
      )}

      {mode.kind === "auth" && (
        <div className={card}>
          {busy && !authDone && (
            <div className="flex items-center gap-2">
              <Loader2 className="metallic-text h-5 w-5 animate-spin" />
              <h2 className="text-sm font-extrabold">در حال تکمیل ورود…</h2>
            </div>
          )}
          {authDone && (
            <div className="text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-neon" />
              <h2 className="mt-3 text-sm font-extrabold">
                خوش آمدی، {authDone.user.login}!
              </h2>
              <p className="mt-1 text-xs font-bold text-soft">
                ورود انجام شد — این پنجره خودش بسته می‌شود.
              </p>
            </div>
          )}
          {authError && (
            <div className="text-center">
              <XCircle className="mx-auto h-10 w-10 text-destructive" />
              <h2 className="mt-3 text-sm font-extrabold">ورود انجام نشد</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-soft">{authError}</p>
              <button
                type="button"
                onClick={() => window.close()}
                className="mt-4 h-10 w-full rounded-2xl border border-line bg-surface text-sm font-extrabold transition-colors hover:border-cyan-line"
              >
                بستن پنجره
              </button>
            </div>
          )}
        </div>
      )}

      {mode.kind === "created" && (
        <div className={card}>
          <h2 className="text-sm font-extrabold">
            اپ ورود روی گیت‌هاب ساخته شد ✓
          </h2>
          {mode.error ? (
            <p className="mt-2 text-xs font-bold leading-6 text-destructive">{mode.error}</p>
          ) : mode.creds ? (
            <>
              <p className="mt-2 text-xs font-bold leading-6 text-soft">
                این دو مقدار را در متغیرهای Worker کلادفلر ست کن
                (جدول قدم ۳ راهنما):
              </p>
              <div className="mt-3 space-y-2">
                <CopyRow label="GH_CLIENT_ID" value={mode.creds.client_id} />
                <CopyRow label="GH_CLIENT_SECRET" value={mode.creds.client_secret} />
              </div>
              <div className="mt-4 space-y-2 rounded-2xl border border-line bg-chip px-3.5 py-3 text-[11px] font-bold leading-6 text-soft">
                <p>۱. یک Worker به نام remove-page-auth بساز و کد worker.js را داخلش بگذار.</p>
                <p>
                  ۲. سه متغیر قدم ۳ راهنما را ست کن و آدرس Worker را برایم بفرست تا دکمه‌ی
                  ورود سریع را روی سایت فعال کنم.
                </p>
                <p>
                  ۳. پیشنهاد: در
                  {" "}
                  {mode.creds.slug ? (
                    <a
                      href={`https://github.com/settings/apps/${mode.creds.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-ink underline"
                      dir="ltr"
                    >
                      تنظیمات اپ
                    </a>
                  ) : (
                    "تنظیمات اپ"
                  )}
                  {" "}
                  تیک <span dir="ltr">Expire user authorization tokens</span> را بردار تا
                  نشست‌ها منقضی نشوند.
                </p>
              </div>
            </>
          ) : (
            <div className="mt-2 flex items-center gap-2 text-xs font-bold text-soft">
              <Loader2 className="h-4 w-4 animate-spin" />
              در حال خواندن مشخصات اپ…
            </div>
          )}
          <button
            type="button"
            onClick={() => setMode({ kind: "none" })}
            className="mt-5 h-10 w-full rounded-2xl border border-line bg-surface text-sm font-extrabold transition-colors hover:border-cyan-line"
          >
            <X className="mr-1 inline h-3.5 w-3.5" />
            بستن
          </button>
        </div>
      )}
    </div>
  );
}
