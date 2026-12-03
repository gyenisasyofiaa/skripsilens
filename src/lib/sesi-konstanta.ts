/** Konstanta sesi yang juga dibaca proxy.ts, jadi file ini tidak boleh mengimpor kode server. */

/**
 * Nama cookie sesi NextAuth (berisi JWT terenkripsi). Sengaja berbeda dari cookie sesi lama
 * ("skripsilens_sesi") agar cookie lama yang masih tersimpan di browser diabaikan.
 */
export const NAMA_COOKIE_SESI = "skripsilens_auth";

/** Halaman dan endpoint yang boleh dibuka tanpa login (/api/auth adalah endpoint NextAuth). */
export const HALAMAN_PUBLIK = ["/masuk", "/lupa-password", "/reset-password", "/api/auth"];

/** Hanya izinkan tujuan internal (mulai "/" tapi bukan "//") agar tidak bisa dipakai untuk open redirect. */
export function tujuanAman(tujuan: unknown) {
  return typeof tujuan === "string" && tujuan.startsWith("/") && !tujuan.startsWith("//") && !tujuan.startsWith("/\\")
    ? tujuan
    : "/";
}
