import { NextResponse, type NextRequest } from "next/server";
import { HALAMAN_PUBLIK, NAMA_COOKIE_SESI } from "@/lib/sesi-konstanta";

/**
 * Pemeriksaan awal (optimistic check): hanya melihat ada atau tidaknya cookie sesi,
 * tanpa membuka database. Pemeriksaan sesungguhnya (sesi valid, akun aktif, peran)
 * tetap dilakukan di setiap halaman, Server Action, dan Route Handler lewat src/server/auth/sesi.ts.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const adaSesi = request.cookies.has(NAMA_COOKIE_SESI);
  const publik = HALAMAN_PUBLIK.some((h) => pathname === h || pathname.startsWith(`${h}/`));

  if (!adaSesi && !publik) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ pesan: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }
    const tujuan = new URL("/masuk", request.url);
    if (pathname !== "/") tujuan.searchParams.set("lanjut", `${pathname}${search}`);
    return NextResponse.redirect(tujuan);
  }

  return NextResponse.next();
}

export const config = {
  // Lewati file statis Next.js, favicon, dan templat CSV publik.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|templat/).*)"],
};
