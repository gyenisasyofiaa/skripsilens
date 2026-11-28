import { NextResponse, after } from "next/server";
import { skemaRevisi } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { ekstrakTeksPdf } from "@/server/parsing/extract-text";
import { segmentasiBab1 } from "@/server/parsing/segment";
import { jalankanPenilaian } from "@/server/penilaian";
import { ambilPengaturanAktif } from "@/server/syarat";
import { MAKS_PENGAJUAN_DEFAULT } from "@/lib/aturan-pengajuan";
import { BerkasTidakValidError, hapusFile, simpanPdf } from "@/server/storage";

export const maxDuration = 300;

class RevisiDitolakError extends Error {}

function balasGalat(pesan: string, status: number) {
  return NextResponse.json({ pesan }, { status });
}

/**
 * Unggah revisi (pengajuan ke-N) untuk pengajuan yang keputusan terakhirnya REVISI.
 * Id pengajuan tetap sama: versi saat ini disalin ke `versi_pengajuan` sebagai riwayat,
 * lalu baris pengajuan diisi dokumen baru dan dinilai ulang.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/analisis/[id]/revisi">) {
  const akses = await periksaIzin("pengajuan:buat");
  if (!akses.ok) return balasGalat(akses.pesan, akses.status);

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return balasGalat("Pengajuan tidak ditemukan.", 404);

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return balasGalat("Data form tidak dapat dibaca.", 400);
  }

  const judulMentah = data.get("judul");
  const isian = skemaRevisi.safeParse({ judul: typeof judulMentah === "string" ? judulMentah : "" });
  if (!isian.success) {
    return balasGalat(isian.error.issues[0]?.message ?? "Isian tidak valid.", 400);
  }
  const { judul } = isian.data;

  const berkas = data.get("berkas");
  if (!(berkas instanceof File)) return balasGalat("Dokumen Bab 1 revisi wajib diunggah.", 400);
  if (!berkas.name.toLowerCase().endsWith(".pdf")) return balasGalat("Format file harus PDF.", 400);

  // Cek awal sebelum menyimpan file, supaya file tidak tersimpan sia-sia.
  const awal = await prisma.pengajuan.findUnique({
    where: { id },
    select: { versiKe: true, keputusan: { select: { keputusan: true } } },
  });
  if (!awal) return balasGalat("Pengajuan tidak ditemukan.", 404);
  if (awal.keputusan?.keputusan !== "REVISI") {
    return balasGalat("Revisi hanya dapat diunggah jika keputusan terakhir Kaprodi adalah Revisi.", 409);
  }
  const maks = (await ambilPengaturanAktif())?.maksPengajuan ?? MAKS_PENGAJUAN_DEFAULT;
  if (awal.versiKe >= maks) {
    return balasGalat(`Batas ${maks} kali pengajuan sudah tercapai untuk mahasiswa ini.`, 409);
  }

  let pathFile: string | null = null;
  try {
    const tersimpan = await simpanPdf(berkas);
    pathFile = tersimpan.pathFile;

    const { teks } = await ekstrakTeksPdf(tersimpan.buffer);
    const { bagian, cakupan } = segmentasiBab1(teks);
    const pengaturan = await ambilPengaturanAktif();
    const pathBaru = pathFile;

    const versiKe = await prisma.$transaction(async (tx) => {
      const lama = await tx.pengajuan.findUnique({
        where: { id },
        select: {
          versiKe: true,
          versiDiajukanPada: true,
          judul: true,
          pembimbing: true,
          namaFile: true,
          pathFile: true,
          cakupan: true,
          skorTotal: true,
          rekomendasi: true,
          modelVersi: true,
          skorKriteria: {
            orderBy: { bobot: "desc" },
            select: { kode: true, nama: true, bobot: true, skor: true, dinilai: true, saran: true },
          },
          keputusan: {
            select: { keputusan: true, catatan: true, diputuskanPada: true, diputuskanOleh: { select: { nama: true } } },
          },
        },
      });
      // Dicek ulang di dalam transaksi agar dua unggahan bersamaan tidak membuat dua versi.
      if (!lama || lama.keputusan?.keputusan !== "REVISI" || lama.versiKe >= maks) {
        throw new RevisiDitolakError("Revisi hanya dapat diunggah jika keputusan terakhir Kaprodi adalah Revisi.");
      }

      await tx.versiPengajuan.create({
        data: {
          pengajuanId: id,
          versiKe: lama.versiKe,
          judul: lama.judul,
          pembimbing: lama.pembimbing,
          namaFile: lama.namaFile,
          pathFile: lama.pathFile,
          cakupan: lama.cakupan,
          skorTotal: lama.skorTotal,
          rekomendasi: lama.rekomendasi,
          skorKriteria: lama.skorKriteria,
          modelVersi: lama.modelVersi,
          keputusan: lama.keputusan.keputusan,
          catatan: lama.keputusan.catatan,
          diputuskanPada: lama.keputusan.diputuskanPada,
          diputuskanOlehNama: lama.keputusan.diputuskanOleh?.nama ?? null,
          diajukanPada: lama.versiDiajukanPada,
        },
      });

      await tx.keputusan.delete({ where: { pengajuanId: id } });
      await tx.skorKriteria.deleteMany({ where: { pengajuanId: id } });
      await tx.bagianDokumen.deleteMany({ where: { pengajuanId: id } });
      // Koreksi syarat akademik (SKS, KP, KRS) tetap berlaku karena tidak bergantung pada dokumen.

      const baru = lama.versiKe + 1;
      await tx.pengajuan.update({
        where: { id },
        data: {
          versiKe: baru,
          versiDiajukanPada: new Date(),
          judul,
          namaFile: berkas.name.slice(0, 200),
          pathFile: pathBaru,
          teksDokumen: teks,
          cakupan,
          pengaturanId: pengaturan?.id ?? null,
          pesanGagal: null,
          modelVersi: null,
          promptVersi: null,
          bagianDokumen: { create: bagian },
          ...(cakupan === null
            ? { statusAnalisis: "SELESAI", skorTotal: 0, rekomendasi: "DITOLAK" }
            : { statusAnalisis: "MENUNGGU", skorTotal: null, rekomendasi: null }),
        },
      });
      return baru;
    });

    if (cakupan !== null) after(() => jalankanPenilaian(id));

    return NextResponse.json({ id, versiKe }, { status: 201 });
  } catch (error) {
    if (pathFile) await hapusFile(pathFile);
    if (error instanceof RevisiDitolakError) return balasGalat(error.message, 409);
    if (error instanceof BerkasTidakValidError) return balasGalat(error.message, 400);

    console.error(`Gagal memproses revisi pengajuan ${id}:`, error);
    return balasGalat("Terjadi kesalahan di server. Coba lagi beberapa saat lagi.", 500);
  }
}
