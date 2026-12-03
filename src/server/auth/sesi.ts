import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { PESAN_AKSES_DITOLAK, punyaIzin, type Izin, type Peran } from "@/lib/izin";

/**
 * Lapisan tipis di atas NextAuth (src/auth.ts). Halaman, Server Action, dan Route Handler tetap
 * memanggil wajibMasuk, wajibIzin, dan periksaIzin seperti sebelumnya; hanya sumber sesinya yang berganti.
 */

export type PenggunaMasuk = {
  id: string;
  nama: string;
  email: string;
  peran: Peran;
};

/** Hash SHA-256 untuk token sekali pakai (reset password), agar token asli tidak tersimpan di database. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Pengguna yang sedang login, atau null. Di-cache per request agar database cukup dibaca sekali.
 * Pengecekan akun aktif dan versi password dilakukan di callback `jwt` NextAuth.
 */
export const ambilPenggunaSaatIni = cache(async (): Promise<PenggunaMasuk | null> => {
  // NextAuth memakai crypto.getRandomValues() saat mendekripsi JWT. Dengan cacheComponents,
  // nilai acak harus ditunda ke waktu request agar tidak ikut di-prerender.
  await connection();
  const sesi = await auth();
  const user = sesi?.user;
  if (!user?.id || !user.email) return null;
  return { id: user.id, nama: user.name ?? "", email: user.email, peran: user.peran };
});

/** Untuk halaman: arahkan ke /masuk jika belum login. */
export async function wajibMasuk() {
  const pengguna = await ambilPenggunaSaatIni();
  if (!pengguna) redirect("/masuk");
  return pengguna;
}

/** Untuk halaman: arahkan ke halaman akses ditolak jika peran tidak punya izin. */
export async function wajibIzin(izin: Izin) {
  const pengguna = await wajibMasuk();
  if (!punyaIzin(pengguna.peran, izin)) redirect("/akses-ditolak");
  return pengguna;
}

/**
 * Untuk Server Action dan Route Handler: setiap aksi memeriksa sesinya sendiri,
 * karena aksi bisa dipanggil langsung tanpa membuka halamannya.
 */
export async function periksaIzin(
  izin: Izin,
): Promise<{ ok: true; pengguna: PenggunaMasuk } | { ok: false; pesan: string; status: 401 | 403 }> {
  const pengguna = await ambilPenggunaSaatIni();
  if (!pengguna) return { ok: false, pesan: "Sesi berakhir. Silakan masuk kembali.", status: 401 };
  if (!punyaIzin(pengguna.peran, izin)) return { ok: false, pesan: PESAN_AKSES_DITOLAK, status: 403 };
  return { ok: true, pengguna };
}
