/**
 * Menjalankan sistem pakar (forward chaining) untuk semua judul yang analisisnya selesai,
 * termasuk judul riwayat. Dipakai `npm run db:seed` dan bisa dijalankan sendiri dengan
 * `npm run pakar:jalankan`. Kondisi "react-server" diperlukan karena modul server memakai "server-only".
 */
process.loadEnvFile(".env.local");

const { jalankanInferensiBanyak } = await import("../src/server/pakar/index");
const { prisma } = await import("../src/server/db/client");

try {
  const { berhasil, gagal } = await jalankanInferensiBanyak({});
  console.log(`Sistem pakar: ${berhasil} judul diinferensi${gagal ? `, ${gagal} gagal` : ""}.`);
  if (gagal) process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
