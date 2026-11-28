import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/server/db/client";
import { PESAN_AKSES_DITOLAK, punyaIzin, type Izin, type Peran } from "@/lib/izin";
import { NAMA_COOKIE_SESI } from "@/lib/sesi-konstanta";

const LAMA_SESI_MS = 12 * 60 * 60 * 1000;

export type PenggunaMasuk = {
  id: string;
  nama: string;
  email: string;
  peran: Peran;
};

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Membuat sesi baru dan menyimpan tokennya di cookie httpOnly (tidak bisa dibaca JavaScript di browser). */
export async function buatSesi(penggunaId: string) {
  const token = randomBytes(32).toString("base64url");
  const kedaluwarsa = new Date(Date.now() + LAMA_SESI_MS);
  await prisma.sesi.create({ data: { id: hashToken(token), penggunaId, kedaluwarsa } });

  (await cookies()).set(NAMA_COOKIE_SESI, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: kedaluwarsa,
  });
}

export async function hapusSesiSaatIni() {
  const toko = await cookies();
  const token = toko.get(NAMA_COOKIE_SESI)?.value;
  if (token) await prisma.sesi.deleteMany({ where: { id: hashToken(token) } });
  toko.delete(NAMA_COOKIE_SESI);
}

/** Pengguna yang sedang login, atau null. Di-cache per request agar database cukup dibaca sekali. */
export const ambilPenggunaSaatIni = cache(async (): Promise<PenggunaMasuk | null> => {
  const token = (await cookies()).get(NAMA_COOKIE_SESI)?.value;
  if (!token) return null;

  const sesi = await prisma.sesi.findUnique({
    where: { id: hashToken(token) },
    select: {
      kedaluwarsa: true,
      pengguna: { select: { id: true, nama: true, email: true, peran: true, aktif: true } },
    },
  });
  if (!sesi || sesi.kedaluwarsa < new Date() || !sesi.pengguna.aktif) return null;

  const { id, nama, email, peran } = sesi.pengguna;
  return { id, nama, email, peran };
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
