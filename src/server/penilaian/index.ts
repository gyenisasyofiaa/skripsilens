import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { KRITERIA, LABEL_BAGIAN } from "@/lib/kriteria";
import { prisma } from "@/server/db/client";
import { cekDuplikasi, cekFormulaJudul } from "@/lib/rubrik-prodi";
import { ambilPeminatanAktif } from "@/server/syarat";
import { ambilJudulPembanding } from "@/server/syarat/judul";
import { PenilaianGagalError, nilaiDenganClaude } from "./claude";
import { nilaiDemo } from "./demo";
import { hitungHasil } from "./hitung";
import { PROMPT_VERSI } from "./prompt";

function pesanUntukPengguna(error: unknown) {
  if (error instanceof PenilaianGagalError) return error.message;
  if (error instanceof Anthropic.AuthenticationError) {
    return "Kunci API Anthropic belum diatur atau tidak valid.";
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "Batas permintaan ke layanan AI tercapai. Coba analisis ulang beberapa saat lagi.";
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return "Tidak dapat terhubung ke layanan AI. Periksa koneksi server.";
  }
  if (error instanceof Anthropic.APIError) {
    return `Layanan AI mengembalikan galat (status ${error.status ?? "tidak diketahui"}).`;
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
    const { penilaian, modelVersi } = process.env.ANTHROPIC_API_KEY
      ? await nilaiDenganClaude(pengajuan.judul, pengajuan.bagianDokumen, kriteriaDinilai)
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
    const { kriteria, skorTotal } = hasil;

    // Rubrik prodi: judul yang formulanya belum lengkap atau identik dengan judul
    // terdahulu tidak direkomendasikan DITERIMA, sesinkron apa pun isinya.
    const peminatan = await ambilPeminatanAktif();
    const formula = cekFormulaJudul(pengajuan.judul, peminatan);
    const duplikat = cekDuplikasi(
      pengajuan.judul,
      await ambilJudulPembanding(pengajuanId),
      peminatan,
    ).some((d) => d.identik);
    const rekomendasi =
      hasil.rekomendasi === "DITERIMA" && (!formula.lengkap || duplikat) ? "TIDAK_SINKRON" : hasil.rekomendasi;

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
  }
}
