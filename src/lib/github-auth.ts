/**
 * GitHub-based identity for a fully static site.
 *
 * Two sign-in paths, both built on GitHub itself:
 *  1. token login — visitor creates a zero-scope personal access token,
 *     validated against api.github.com and kept in localStorage only;
 *  2. one-click popup login (once a relay worker is configured) —
 *     GitHub redirects the popup back to THIS site with ?code&state,
 *     the site hands the code to the relay worker (/exchange) which holds
 *     the client_secret, and the verified session comes back by postMessage.
 *
 * The same file also carries the one-click GitHub App creation manifest
 * (see auth-receiver.tsx) so the owner never has to fill GitHub forms.
 * The creation return (?code + APP_MANIFEST_STATE) is classified in
 * auth-receiver.tsx BEFORE popup-login returns are checked.
 */

export type GHUser = {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
};

export type GHSession = {
  user: GHUser;
  /** user access token (ghu_/ghp_) — only ever sent to api.github.com */
  token: string;
};

const STORAGE_KEY = "remove-page-auth";
const STATE_KEY = "remove-page-gh-state";
const POPUP_MSG = "remove-page:gh-auth";

/** where the "create token" button sends people (classic token, NO scopes) */
export const GH_TOKEN_URL =
  "https://github.com/settings/tokens/new?description=Remove%20Page%20Login";

/** the OAuth callback registered on the GitHub App (this site's root) */
export const SITE_CALLBACK = "https://sahandmarami.github.io/remove-page/";

/**
 * Marker state echoed back by GitHub when the app-creation manifest flow
 * returns to the site. Distinguishes "?code&state" app-creation redirects
 * from popup-login redirects (which carry a random session state).
 */
export const APP_MANIFEST_STATE = "remove-page-manifest";

/**
 * Manifest for the one-click GitHub App creation (github.com/settings/apps/new).
 * GitHub App names are globally unique — a short random suffix keeps the
 * flow re-runnable even if an earlier attempt already took the name.
 */
export function buildAppManifest(): { name: string; payload: string } {
  const suffix = Math.random().toString(36).slice(2, 6);
  const name = `Remove Page Login-${suffix}`;
  return {
    name,
    payload: JSON.stringify({
      name,
      url: SITE_CALLBACK,
      hook_attributes: { url: SITE_CALLBACK, active: false },
      redirect_url: SITE_CALLBACK,
      callback_urls: [SITE_CALLBACK],
      setup_url: SITE_CALLBACK,
      setup_on_update: false,
      public: true,
      default_permissions: {},
      default_events: [],
    }),
  };
}

/**
 * URL of the OAuth relay (a tiny Cloudflare Worker — remove-page-auth2).
 * GitHub's popup OAuth needs the client_secret exchanged somewhere that is NOT
 * the browser; GitHub Pages can't do it and github.com blocks direct browser
 * calls. Can be overridden at build time via NEXT_PUBLIC_GH_OAUTH_WORKER.
 */
export const GH_OAUTH_WORKER = (
  process.env.NEXT_PUBLIC_GH_OAUTH_WORKER || "https://remove-page-auth2.sahandmarami.workers.dev"
).trim();

/**
 * Client ID of our GitHub app — public by design (mirrors the worker's
 * GH_CLIENT_ID env var). Keeping it here lets the popup open GitHub's
 * authorize page DIRECTLY, so the relay (workers.dev — unstable on some
 * networks, e.g. Iran) is only needed for the single /exchange call.
 */
export const GH_OAUTH_CLIENT_ID = "Iv23liSHCxjbvHuzBIbb";

/* ------------------------------------------------------------------ */
/* popup login (relay worker configured)                              */
/* ------------------------------------------------------------------ */

/** open GitHub's authorize page in a popup; resolves with the session the receiver posts back */
export function openGitHubPopup(): Promise<GHSession> {
  return new Promise((resolve, reject) => {
    const state = crypto.randomUUID().replace(/-/g, "");
    try {
      window.localStorage.setItem(STATE_KEY, state);
    } catch {
      /* ignore */
    }
    const w = Math.min(520, window.screen.width - 40);
    const h = 680;
    const x = Math.max(0, (window.screen.width - w) / 2);
    const y = Math.max(0, (window.screen.height - h) / 2);
    // straight to GitHub — the relay is NOT involved in this first hop
    const popup = window.open(
      `https://github.com/login/oauth/authorize?client_id=${GH_OAUTH_CLIENT_ID}&state=${state}`,
      "gh-auth",
      `popup=yes,width=${w},height=${h},left=${x},top=${y}`
    );
    if (!popup) {
      reject(new Error("مرورگر پاپ‌آپ را بست — اجازه‌ی پاپ‌آپ را بده و دوباره امتحان کن"));
      return;
    }
    const onMsg = (ev: MessageEvent) => {
      // the popup is OUR OWN site page (it landed back on SITE_CALLBACK)
      if (ev.source !== popup || ev.origin !== window.location.origin) return;
      const d = ev.data as { type?: string; session?: GHSession; error?: string };
      if (d?.type !== POPUP_MSG) return;
      cleanup();
      if (d.session?.user?.login && d.session?.token) {
        resolve(d.session);
      } else {
        reject(new Error(d.error ?? "ورود ناموفق بود — دوباره امتحان کن"));
      }
    };
    const timer = window.setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error("ورود لغو شد"));
      }
    }, 500);
    function cleanup() {
      window.removeEventListener("message", onMsg);
      window.clearInterval(timer);
    }
    window.addEventListener("message", onMsg);
  });
}

/** hand the OAuth code to the relay worker (which holds the client_secret);
 *  workers.dev is flaky on some networks, so a transient failure is retried */
export async function exchangeAuthCode(
  workerUrl: string,
  code: string,
  state: string
): Promise<GHSession> {
  let res: Response | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((r) => window.setTimeout(r, 900 * attempt));
    try {
      res = await fetch(`${workerUrl.replace(/\/+$/, "")}/exchange`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, state }),
      });
      break;
    } catch {
      /* transient network failure — retry */
    }
  }
  if (!res) {
    throw new Error(
      "اتصال به واسط ورود برقرار نشد — فیلترشکن را روشن یا اینترنت را عوض کن و دوباره امتحان کن"
    );
  }
  const d = (await res.json().catch(() => null)) as {
    session?: GHSession;
    error?: string;
  } | null;
  if (!res.ok || !d?.session?.user?.login || !d.session.token) {
    throw new Error(d?.error ?? "تبادل کد ورود ناموفق بود — دوباره امتحان کن");
  }
  return d.session;
}

/* ------------------------------------------------------------------ */
/* one-click GitHub App creation (manifest flow)                      */
/* ------------------------------------------------------------------ */

export type AppCredentials = {
  client_id: string;
  client_secret: string;
  slug: string;
  html_url: string;
};

/** trade the ?code= returned after app creation for the app credentials */
export async function exchangeAppCode(code: string): Promise<AppCredentials> {
  let res: Response;
  try {
    res = await fetch(`https://api.github.com/app-manifests/${code}/conversions`, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
  } catch {
    throw new Error("اتصال به گیت‌هاب برقرار نشد — دوباره امتحان کن");
  }
  const d = (await res.json().catch(() => null)) as {
    client_id?: unknown;
    client_secret?: unknown;
    slug?: unknown;
    html_url?: unknown;
  } | null;
  if (!res.ok || typeof d?.client_id !== "string" || typeof d?.client_secret !== "string") {
    throw new Error("تبادل کد ساخت اپ ناموفق بود — یک‌بار دیگر از اول تلاش کن");
  }
  return {
    client_id: d.client_id,
    client_secret: d.client_secret,
    slug: typeof d.slug === "string" ? d.slug : "",
    html_url: typeof d.html_url === "string" ? d.html_url : "",
  };
}

/** the expected ?state= for the popup flow (null when no login is in flight) */
export function popPendingState(): string | null {
  try {
    const s = window.localStorage.getItem(STATE_KEY);
    window.localStorage.removeItem(STATE_KEY);
    return s;
  } catch {
    return null;
  }
}

/** hand a finished session from the popup to its opener and close */
export function finishPopup(session: GHSession, error?: string): void {
  try {
    window.opener?.postMessage({ type: POPUP_MSG, session, error }, window.location.origin);
  } catch {
    /* ignore */
  }
  window.setTimeout(() => window.close(), 900);
}

/* ------------------------------------------------------------------ */
/* token login + session storage                                      */
/* ------------------------------------------------------------------ */

/** read the persisted session; returns null when missing/corrupted/legacy */
export function loadSession(): GHSession | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as GHSession;
    if (parsed?.user?.login && typeof parsed.token === "string" && parsed.token) {
      return parsed;
    }
  } catch {
    /* corrupted or legacy supabase value — fall through and wipe it */
  }
  clearSession();
  return null;
}

export function saveSession(s: GHSession): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable (private mode) — session just won't persist */
  }
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** exchange a fresh GitHub token for a verified user profile */
export async function fetchGitHubUser(rawToken: string): Promise<GHUser> {
  const token = rawToken.trim();
  let res: Response;
  try {
    res = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
  } catch {
    throw new Error(
      "اتصال به گیت‌هاب برقرار نشد — اینترنت یا فیلترشکن را چک کن و دوباره امتحان کن"
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error(
      "توکن پذیرفته نشد — کل توکن را کامل و بدون فاصله کپی کن و مطمئن شو منقضی یا حذف نشده باشد"
    );
  }
  if (!res.ok) {
    throw new Error(
      `گیت‌هاب پاسخ غیرمنتظره داد (کد ${res.status}) — کمی بعد دوباره امتحان کن`
    );
  }

  const u = (await res.json()) as {
    login?: unknown;
    name?: unknown;
    avatar_url?: unknown;
    html_url?: unknown;
  };
  if (typeof u.login !== "string" || !u.login) {
    throw new Error("پاسخ گیت‌هاب قابل خواندن نبود — دوباره امتحان کن");
  }
  return {
    login: u.login,
    name: typeof u.name === "string" && u.name ? u.name : null,
    avatar_url: typeof u.avatar_url === "string" ? u.avatar_url : "",
    html_url:
      typeof u.html_url === "string"
        ? u.html_url
        : `https://github.com/${u.login}`,
  };
}
