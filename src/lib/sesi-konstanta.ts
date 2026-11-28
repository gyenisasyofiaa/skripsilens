/** Konstanta sesi yang juga dibaca proxy.ts, jadi file ini tidak boleh mengimpor kode server. */
export const NAMA_COOKIE_SESI = "skripsilens_sesi";

/** Halaman yang boleh dibuka tanpa login. */
export const HALAMAN_PUBLIK = ["/masuk", "/lupa-password", "/reset-password"];

/** Hanya izinkan tujuan internal (mulai "/" tapi bukan "//") agar tidak bisa dipakai untuk open redirect. */
export function tujuanAman(tujuan: unknown) {
  return typeof tujuan === "string" && tujuan.startsWith("/") && !tujuan.startsWith("//") && !tujuan.startsWith("/\\")
    ? tujuan
    : "/";
}
