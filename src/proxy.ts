import { NextResponse, type NextRequest } from "next/server";
import { HALAMAN_PUBLIK, NAMA_COOKIE_SESI } from "@/lib/sesi-konstanta";

/**
 * Pemeriksaan awal (optimistic check): hanya melihat ada atau tidaknya cookie sesi NextAuth,
 * tanpa membuka database atau mendekripsi JWT. Pemeriksaan sesungguhnya (JWT valid, akun aktif,
 * password belum diganti, peran) tetap dilakukan di setiap halaman, Server Action, dan Route Handler
 * lewat src/server/auth/sesi.ts, yang memanggil auth() dari src/auth.ts.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // NextAuth bisa memecah cookie yang besar menjadi nama.0, nama.1, dan seterusnya.
  const adaSesi = request.cookies.getAll().some((c) => c.name === NAMA_COOKIE_SESI || c.name.startsWith(`${NAMA_COOKIE_SESI}.`));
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
