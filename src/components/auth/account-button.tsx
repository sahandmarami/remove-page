"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Github, Loader2, LogIn, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/components/auth/auth-context";

/** header account widget: compact login button when signed out, avatar menu when in.
 *  heights match the header controls (h-10 mobile / h-9 desktop) so the header stays aligned */
export function AccountButton() {
  const { user, initializing, openAuth, signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  const shell =
    "h-10 shrink-0 rounded-xl border border-line bg-chip text-soft backdrop-blur transition-colors hover:border-cyan-line hover:text-cyan-ink sm:h-9";

  if (initializing) {
    return (
      <Button
        variant="secondary"
        size="icon"
        disabled
        aria-label="در حال بررسی نشستی"
        className={`${shell} w-10 sm:w-9`}
      >
        <Github className="h-4 w-4 opacity-50" />
      </Button>
    );
  }

  if (!user) {
    return (
      <Button
        type="button"
        variant="secondary"
        onClick={() => openAuth("login")}
        className="btn-shine h-10 shrink-0 rounded-xl metallic-gradient px-3 text-xs font-extrabold text-white shadow-md transition-all hover:brightness-110 active:scale-95 sm:h-9"
      >
        <LogIn className="h-4 w-4" />
        <span>ورود با گیت‌هاب</span>
      </Button>
    );
  }

  const displayName = user.name ?? user.login;
  const letter = user.login.charAt(0).toUpperCase();

  async function handleSignOut() {
    setBusy(true);
    try {
      await signOut();
      toast.success("از حساب خارج شدی");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          aria-label="حساب کاربری"
          className={`${shell} gap-2 px-1.5 sm:px-2`}
        >
          {user.avatar_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={user.avatar_url}
              alt=""
              className="h-7 w-7 shrink-0 rounded-full object-cover ring-2 ring-white/40"
              width={28}
              height={28}
            />
          ) : (
            <span className="metallic-gradient flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white shadow-sm">
              {letter}
            </span>
          )}
          <span
            dir="ltr"
            className="hidden max-w-[8rem] truncate text-left text-[11px] font-bold sm:block"
          >
            {user.login}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={10}
        collisionPadding={12}
        className="account-menu min-w-[14rem] overflow-hidden rounded-3xl p-0 shadow-2xl"
      >
        {/* gradient hero band — avatar + status chip */}
        <div className="metallic-gradient relative flex items-center gap-3 overflow-hidden px-4 py-3.5">
          <span className="pointer-events-none absolute -left-8 -top-10 h-24 w-24 rounded-full bg-white/15 blur-xl" />
          {user.avatar_url ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={user.avatar_url}
              alt=""
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white/40"
              width={40}
              height={40}
            />
          ) : (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15 text-sm font-extrabold text-white ring-2 ring-white/40">
              {letter}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-white">{displayName}</p>
            <span className="mt-0.5 flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-neon" />
              حساب گیت‌هاب
            </span>
          </div>
        </div>

        {/* body — @login row + profile/logout action pills */}
        <div className="p-2">
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-line bg-chip px-2.5 py-2">
            <Github className="h-3.5 w-3.5 shrink-0 text-soft" />
            <span
              dir="ltr"
              className="min-w-0 flex-1 truncate text-left text-[11px] font-bold text-foreground/90"
            >
              @{user.login}
            </span>
          </div>
          <a
            href={user.html_url}
            target="_blank"
            rel="noreferrer"
            className="mb-1 flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-chip px-3 py-2.5 text-xs font-extrabold text-foreground transition-all hover:border-cyan-line hover:bg-cyan-tint active:scale-95"
          >
            <ExternalLink className="h-4 w-4" />
            مشاهده پروفایل در گیت‌هاب
          </a>
          <DropdownMenuItem
            disabled={busy}
            onClick={handleSignOut}
            className="w-full justify-center gap-2 rounded-xl bg-gradient-to-br from-rose-500 to-red-600 px-3 py-2.5 text-xs font-extrabold text-white shadow-lg transition-all hover:brightness-110 focus:bg-red-600 focus:text-white active:scale-95"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            خروج از حساب
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
