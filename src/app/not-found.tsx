"use client";

import Link from "next/link";

/**
 * 404 page — the site lives at sahandmarami.github.io/remove-page/
 * (GitHub Pages project site), so all paths stay under /remove-page/
 * and no legacy-root redirect is needed anymore.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="select-none text-5xl font-extrabold tracking-tight">۴۰۴</p>
      <p className="text-sm font-bold text-soft">
        این صفحه پیدا نشد — احتمالاً از آدرس قدیمی سایت آمده‌ای
      </p>
      <Link
        href="/"
        className="metallic-gradient rounded-2xl px-6 py-3 text-sm font-extrabold text-white shadow-lg transition-all hover:brightness-110"
      >
        بازگشت به صفحه اصلی
      </Link>
    </main>
  );
}
