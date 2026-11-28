import "server-only";
import { cookies } from "next/headers";
import { NAMA_COOKIE_KILAT } from "@/lib/pesan-kilat";

/**
 * Pesan singkat yang ditampilkan sebagai toast di halaman berikutnya, untuk aksi
 * yang diakhiri redirect (misal login, logout, hapus data lalu kembali ke daftar).
 */
export async function setPesanKilat(pesan: string, jenis: "berhasil" | "gagal" = "berhasil") {
  (await cookies()).set(NAMA_COOKIE_KILAT, JSON.stringify({ pesan, jenis }), {
    path: "/",
    maxAge: 30,
    sameSite: "lax",
  });
}
