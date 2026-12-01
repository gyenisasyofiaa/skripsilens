import "server-only";
import { ApiError } from "@google/genai";
import { KRITERIA, LABEL_BAGIAN } from "@/lib/kriteria";
import { prisma } from "@/server/db/client";
import { jalankanInferensiBanyak } from "@/server/pakar";
import { PenilaianGagalError, nilaiDenganGemini } from "./gemini";
import { nilaiDemo } from "./demo";
import { hitungHasil } from "./hitung";
import { PROMPT_VERSI } from "./prompt";

function pesanUntukPengguna(error: unknown) {
  if (error instanceof PenilaianGagalError) return error.message;
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403 || /API_KEY_INVALID|API key not valid/i.test(error.message)) {
      return "Kunci API Gemini belum diatur atau tidak valid.";
    }
    if (error.status === 429) {
      return "Batas permintaan ke layanan AI tercapai. Coba analisis ulang beberapa saat lagi.";
    }
    return `Layanan AI mengembalikan galat (status ${error.status ?? "tidak diketahui"}).`;
  }
  if (error instanceof TypeError && /fetch failed/i.test(error.message)) {
    return "Tidak dapat terhubung ke layanan AI. Periksa koneksi server.";
  }
  return "Terjadi kesalahan saat menganalisis dokumen.";
}

/**
 * Menilai satu pengajuan berstatus MENUNGGU. Aman dipanggil berulang:
 * hanya pemanggil yang berhasil mengubah status ke DIPROSES yang melanjutkan.
 */
export async function jalankanPenilaian(pengajuanId: string) {
  const diklaim = await prisma.pengajuan.updateMany({
    where: { id: pengajuanId, statusAnalisis: "MENUNGGU" },
    data: { statusAnalisis: "DIPROSES", pesanGagal: null },
  });
  if (diklaim.count === 0) return;

  try {
    const pengajuan = await prisma.pengajuan.findUniqueOrThrow({
      where: { id: pengajuanId },
      select: { judul: true, bagianDokumen: { select: { kode: true, isi: true } } },
    });

    const tersedia = new Set(pengajuan.bagianDokumen.map((b) => b.kode));
    const kriteriaDinilai = KRITERIA.filter((k) => k.butuh.every((kode) => tersedia.has(kode)));

    if (kriteriaDinilai.length === 0) {
      throw new PenilaianGagalError("Tidak ada kriteria yang dapat dinilai dari bagian yang terdeteksi.");
    }

    // Mode demo: tanpa kunci API, skor dihitung dari kemunculan kata kunci judul.
    const { penilaian, modelVersi } = process.env.GEMINI_API_KEY
      ? await nilaiDenganGemini(pengajuan.judul, pengajuan.bagianDokumen, kriteriaDinilai)
      : nilaiDemo(pengajuan.judul, pengajuan.bagianDokumen, kriteriaDinilai);
    const perKode = new Map(penilaian.map((p) => [p.kode, p]));

    const hasil = hitungHasil(
      KRITERIA.map((k) => {
        const p = perKode.get(k.kode);
        const kurang = k.butuh.filter((kode) => !tersedia.has(kode)).map((kode) => LABEL_BAGIAN[kode]);
        return {
          kode: k.kode,
          nama: k.nama,
          bobot: k.bobot,
          dinilai: Boolean(p),
          skor: p?.skor ?? null,
          kutipan: p?.kutipan ?? [],
          saran: p
            ? p.saran
            : `Bagian ${kurang.join(" dan ")} tidak ditemukan, sehingga kriteria ini tidak dinilai.`,
        };
      }),
    );
    // Kolom `rekomendasi` hanya menyimpan hasil sinkron judul–isi (modul NLP). Rekomendasi
    // akhir ditarik sistem pakar forward chaining setelah analisis selesai (src/server/pakar).
    const { kriteria, skorTotal, rekomendasi } = hasil;

    await prisma.$transaction([
      prisma.skorKriteria.deleteMany({ where: { pengajuanId } }),
      prisma.skorKriteria.createMany({
        data: kriteria.map((k) => ({ ...k, pengajuanId })),
      }),
      prisma.pengajuan.update({
        where: { id: pengajuanId },
        data: {
          statusAnalisis: "SELESAI",
          skorTotal,
          rekomendasi,
          modelVersi,
          promptVersi: PROMPT_VERSI,
        },
      }),
    ]);
  } catch (error) {
    console.error(`Penilaian pengajuan ${pengajuanId} gagal:`, error);
    await prisma.pengajuan
      .update({
        where: { id: pengajuanId },
        data: { statusAnalisis: "GAGAL", pesanGagal: pesanUntukPengguna(error) },
      })
      .catch((galat) => console.error("Gagal menyimpan status GAGAL:", galat));
    return;
  }

  // Judul baru bisa mengubah fakta duplikasi judul lain, jadi semua judul aktif dihitung ulang.
  // Galat inferensi tidak menggagalkan analisis; Kaprodi dapat menjalankan ulang dari halaman detail.
  try {
    await jalankanInferensiBanyak({ arsip: false });
  } catch (error) {
    console.error(`Inferensi setelah analisis ${pengajuanId} gagal:`, error);
  }
}
