/**
 * GitHub-based identity for a fully static site.
 *
 * There is no backend on GitHub Pages, so "login" is built on GitHub itself:
 * the visitor creates a zero-scope personal access token (which proves their
 * GitHub identity), the token is validated against api.github.com and then
 * kept in localStorage only. Nothing ever leaves the browser except calls to
 * api.github.com — no server, no third party, no email flows.
 */

export type GHUser = {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
};

export type GHSession = {
  user: GHUser;
  /** zero-scope personal access token — only ever sent to api.github.com */
  token: string;
};

const STORAGE_KEY = "remove-page-auth";

/** where the "create token" button sends people (classic token, NO scopes) */
export const GH_TOKEN_URL =
  "https://github.com/settings/tokens/new?description=Remove%20Page%20Login";

/**
 * URL of the OAuth relay (a tiny Cloudflare Worker — see download/gh-oauth-worker).
 * GitHub's one-click popup OAuth needs the client_secret exchanged somewhere
 * that is NOT the browser; GitHub Pages can't do it and github.com blocks
 * direct browser calls. Empty string hides the popup button until a relay
 * is deployed and its URL is placed here.
 */
export const GH_OAUTH_WORKER = "";

const POPUP_MSG = "remove-page:gh-auth";

/** one-click popup login through the relay worker (GH_OAUTH_WORKER).
 *  resolves with the verified session posted back by the worker */
export function openGitHubPopup(workerUrl: string): Promise<GHSession> {
  return new Promise((resolve, reject) => {
    const w = Math.min(520, window.screen.width - 40);
    const h = 680;
    const x = Math.max(0, (window.screen.width - w) / 2);
    const y = Math.max(0, (window.screen.height - h) / 2);
    const popup = window.open(
      `${workerUrl.replace(/\/$/, "")}/authorize`,
      "gh-auth",
      `popup=yes,width=${w},height=${h},left=${x},top=${y}`
    );
    if (!popup) {
      reject(new Error("مرورگر پاپ‌آپ را بست — اجازه‌ی پاپ‌آپ را بده و دوباره امتحان کن"));
      return;
    }
    const onMsg = (ev: MessageEvent) => {
      if (ev.origin !== new URL(workerUrl).origin) return;
      const d = ev.data as { type?: string; session?: GHSession };
      if (d?.type !== POPUP_MSG || !d.session?.user?.login || !d.session?.token) return;
      cleanup();
      resolve(d.session);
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
