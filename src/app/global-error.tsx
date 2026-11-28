"use client";

import "./globals.css";

/** Cadangan terakhir jika layout utama ikut gagal. Harus punya <html> dan <body> sendiri. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id">
      <body className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 text-center font-sans text-neutral-900">
        <div className="flex max-w-md flex-col items-center gap-3">
          <p className="text-sm font-semibold text-red-700">500</p>
          <h1 className="text-2xl font-bold">Aplikasi sedang bermasalah</h1>
          <p className="text-[15px] leading-relaxed text-neutral-600">
            Terjadi kesalahan yang tidak terduga. Coba muat ulang halaman beberapa saat lagi.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="mt-2 min-h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white"
          >
            Muat ulang
          </button>
        </div>
      </body>
    </html>
  );
}
