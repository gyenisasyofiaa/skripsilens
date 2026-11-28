import "server-only";
import { bacaParameter, bentukFaktaDasar, keAmbangDuplikasi, type FaktaDasar, type ParameterAktif } from "@/lib/pakar/fakta";
import type { ParameterFakta } from "@/lib/pakar/bawaan";
import { cekDuplikasi, cekFormulaJudul, tentukanPeminatan, type JudulPembanding, type PeminatanAcuan } from "@/lib/rubrik-prodi";
import { prisma } from "@/server/db/client";
import { ambilPeminatanAktif, hitungChecklistSyarat } from "@/server/syarat";
import { ambilJudulPembanding } from "@/server/syarat/judul";

/** Ambang aktif (F1, F2, F4, F8) dari database. */
export async function ambilParameterAktif(): Promise<ParameterAktif> {
  const fakta = await prisma.fakta.findMany({
    where: { kode: { in: ["F1", "F2", "F4", "F8"] } },
    select: { kode: true, parameter: true },
  });
  return bacaParameter(Object.fromEntries(fakta.map((f) => [f.kode, f.parameter as ParameterFakta])));
}

/** Data bersama untuk menghitung fakta banyak judul sekaligus (diambil sekali). */
export type KonteksFakta = {
  parameter: ParameterAktif;
  peminatan: PeminatanAcuan[];
  pembanding: JudulPembanding[];
};

export async function ambilKonteksFakta(): Promise<KonteksFakta> {
  const [parameter, peminatan, pembanding] = await Promise.all([
    ambilParameterAktif(),
    ambilPeminatanAktif(),
    ambilJudulPembanding(),
  ]);
  return { parameter, peminatan, pembanding };
}

/**
 * Fakta dasar F1–F13 untuk satu judul. Mengembalikan null bila analisis judul
 * belum selesai (skor sinkron belum ada), karena fakta F4/F5/F8 belum bisa ditentukan.
 */
export async function kumpulkanFaktaDasar(pengajuanId: string, konteks?: KonteksFakta): Promise<FaktaDasar[] | null> {
  const [p, k] = await Promise.all([
    prisma.pengajuan.findUnique({
      where: { id: pengajuanId },
      select: {
        judul: true,
        ajuanId: true,
        statusAnalisis: true,
        skorTotal: true,
        cakupan: true,
        bagianDokumen: { where: { kode: "LATAR_BELAKANG" }, select: { isi: true } },
      },
    }),
    konteks ?? ambilKonteksFakta(),
  ]);
  if (!p || p.statusAnalisis !== "SELESAI" || p.skorTotal === null) return null;

  const latarBelakang = p.bagianDokumen[0]?.isi ?? null;
  const checklist = await hitungChecklistSyarat(pengajuanId);
  // Judul lain dalam pengajuan yang sama (termasuk riwayatnya) tidak dianggap duplikat.
  const pembanding = k.pembanding.filter((j) => j.ajuanId !== p.ajuanId);

  return bentukFaktaDasar(
    {
      skorTotal: p.skorTotal,
      // Segmentasi hanya mengisi cakupan bila Latar Belakang ditemukan (lihat segmentasiBab1).
      adaLatarBelakang: p.cakupan !== null || latarBelakang !== null,
      formula: cekFormulaJudul(p.judul, k.peminatan),
      peminatan: tentukanPeminatan(p.judul, latarBelakang, k.peminatan).terpilih,
      duplikasi: cekDuplikasi(p.judul, pembanding, k.peminatan, 5, keAmbangDuplikasi(k.parameter)),
      syarat: {
        adaPengaturan: checklist.pengaturan !== null,
        lengkap: checklist.lengkap,
        jumlahButir: checklist.butir.length,
        jumlahBelum: checklist.butir.filter((b) => !b.terpenuhi).length,
      },
    },
    k.parameter,
  );
}
