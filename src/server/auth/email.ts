import "server-only";

/**
 * Pengiriman tautan reset password.
 *
 * Prototipe ini belum terhubung ke layanan email (SMTP). Selama itu, tautan dicetak
 * di terminal tempat `npm run dev` berjalan agar alurnya tetap bisa diuji. Saat
 * di-deploy, ganti isi fungsi ini dengan pengiriman email sungguhan (misalnya Nodemailer).
 */
export async function kirimTautanReset(tujuan: { nama: string; email: string }, tautan: string) {
  console.info(
    [
      "",
      "──────── Reset password SkripsiLens ────────",
      `Untuk  : ${tujuan.nama} <${tujuan.email}>`,
      `Tautan : ${tautan}`,
      "Berlaku 30 menit dan hanya bisa dipakai sekali.",
      "────────────────────────────────────────────",
      "",
    ].join("\n"),
  );
}
