import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { MAKS_JUDUL_DEFAULT, MAKS_PENGAJUAN_DEFAULT, hitungStatusAjuan } from "@/lib/aturan-pengajuan";
import { prisma } from "@/server/db/client";
import { ekstrakTeksPdf } from "@/server/parsing/extract-text";
import { segmentasiBab1 } from "@/server/parsing/segment";
import { ambilPengaturanAktif } from "@/server/syarat";
import { hapusFile, simpanPdf } from "@/server/storage";

type Klien = Prisma.TransactionClient | typeof prisma;

/** Batas pengajuan dan judul dari periode aktif (default 3 dan 3). */
export async function ambilBatasPengajuan() {
  const pengaturan = await ambilPengaturanAktif();
  return {
    pengaturan,
    maksPengajuan: pengaturan?.maksPengajuan ?? MAKS_PENGAJUAN_DEFAULT,
    maksJudul: pengaturan?.maksJudul ?? MAKS_JUDUL_DEFAULT,
  };
}

/** Hitung ulang status gabungan pengajuan dari keputusan judul di putaran aktif. */
export async function perbaruiStatusAjuan(ajuanId: string, db: Klien = prisma) {
  const judul = await db.pengajuan.findMany({
    where: { ajuanId, arsip: false },
    select: { keputusan: { select: { keputusan: true } } },
  });
  const status = hitungStatusAjuan(judul.map((j) => j.keputusan?.keputusan ?? null));
  await db.ajuan.update({ where: { id: ajuanId }, data: { status } });
  return status;
}

/**
 * Baca isian judul_1..judul_N dan berkas_1..berkas_N dari form unggah.
 * Slot yang judul dan berkasnya kosong dilewati.
 */
export function bacaSlotJudul(data: FormData, maksJudul: number) {
  const slot: { judul: string; berkas: File }[] = [];
  for (let i = 1; i <= 3; i++) {
    const judulMentah = data.get(`judul_${i}`);
    const judul = typeof judulMentah === "string" ? judulMentah.trim() : "";
    const berkas = data.get(`berkas_${i}`);
    const adaBerkas = berkas instanceof File && berkas.size > 0;
    if (!judul && !adaBerkas) continue;
    if (judul.length < 10 || judul.length > 300) return { galat: `Judul ${i} harus 10–300 karakter.` } as const;
    if (!adaBerkas) return { galat: `Dokumen Bab 1 untuk Judul ${i} wajib diunggah.` } as const;
    if (!berkas.name.toLowerCase().endsWith(".pdf")) return { galat: `Berkas Judul ${i} harus PDF.` } as const;
    slot.push({ judul, berkas });
  }
  if (slot.length === 0) return { galat: "Isi minimal satu judul beserta dokumen Bab 1-nya." } as const;
  if (slot.length > maksJudul) return { galat: `Maksimal ${maksJudul} judul dalam satu pengajuan.` } as const;
  return { slot } as const;
}

/** Simpan PDF dan ekstrak teks + bagian Bab 1 untuk satu judul. */
export async function siapkanJudul(berkas: File) {
  const { pathFile, buffer } = await simpanPdf(berkas);
  try {
    const { teks } = await ekstrakTeksPdf(buffer);
    const { bagian, cakupan } = segmentasiBab1(teks);
    return { pathFile, namaFile: berkas.name.slice(0, 200), teks, bagian, cakupan };
  } catch (error) {
    await hapusFile(pathFile);
    throw error;
  }
}

/** Data `create` untuk satu judul (model Pengajuan) beserta status awal analisisnya. */
export function dataJudulBaru(
  siap: Awaited<ReturnType<typeof siapkanJudul>>,
  isi: { judul: string; namaMahasiswa: string; nim: string; pembimbing: string | null; putaran: number; urutan: number; pengaturanId: string | null },
) {
  return {
    ...isi,
    namaFile: siap.namaFile,
    pathFile: siap.pathFile,
    teksDokumen: siap.teks,
    cakupan: siap.cakupan,
    bagianDokumen: { create: siap.bagian },
    ...(siap.cakupan === null
      ? { statusAnalisis: "SELESAI" as const, skorTotal: 0, rekomendasi: "DITOLAK" as const }
      : { statusAnalisis: "MENUNGGU" as const }),
  };
}
