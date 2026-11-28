import { NextResponse, after } from "next/server";
import { bolehUnggahRevisi } from "@/lib/aturan-pengajuan";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { ambilBatasPengajuan, bacaSlotJudul, dataJudulBaru, siapkanJudul } from "@/server/ajuan";
import { jalankanPenilaian } from "@/server/penilaian";
import { perbaruiInferensiNanti } from "@/server/pakar/jadwal";
import { BerkasTidakValidError, hapusFile } from "@/server/storage";

export const maxDuration = 300;

class RevisiDitolakError extends Error {}

function balasGalat(pesan: string, status: number) {
  return NextResponse.json({ pesan }, { status });
}

/**
 * Pengajuan ke-N (revisi) untuk pengajuan berstatus Revisi. Id pengajuan tetap sama.
 * Judul putaran sebelumnya ditandai arsip (tetap bisa dibuka sebagai riwayat),
 * lalu 1–3 judul baru dibuat dan dinilai.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/ajuan/[id]/revisi">) {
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

  const { pengaturan, maksPengajuan, maksJudul } = await ambilBatasPengajuan();
  const pesanTolak = (putaranKe: number) =>
    putaranKe >= maksPengajuan
      ? `Batas ${maksPengajuan} kali pengajuan sudah tercapai untuk mahasiswa ini.`
      : "Pengajuan berikutnya hanya dapat diunggah jika status pengajuan Revisi atau semua judul Ditolak.";

  // Cek awal sebelum menyimpan file, supaya file tidak tersimpan sia-sia.
  const awal = await prisma.ajuan.findUnique({ where: { id }, select: { status: true, putaranKe: true } });
  if (!awal) return balasGalat("Pengajuan tidak ditemukan.", 404);
  if (!bolehUnggahRevisi(awal.status, awal.putaranKe, maksPengajuan)) return balasGalat(pesanTolak(awal.putaranKe), 409);

  const hasilSlot = bacaSlotJudul(data, maksJudul);
  if ("galat" in hasilSlot) return balasGalat(hasilSlot.galat!, 400);

  const tersimpan: string[] = [];
  try {
    const siap: (Awaited<ReturnType<typeof siapkanJudul>> & { judul: string; urutan: number })[] = [];
    for (const [i, s] of hasilSlot.slot.entries()) {
      try {
        const hasil = await siapkanJudul(s.berkas);
        tersimpan.push(hasil.pathFile);
        siap.push({ ...hasil, judul: s.judul, urutan: i + 1 });
      } catch (error) {
        if (error instanceof BerkasTidakValidError) throw new BerkasTidakValidError(`Judul ${i + 1}: ${error.message}`);
        throw error;
      }
    }

    const idBaru = await prisma.$transaction(async (tx) => {
      const ajuan = await tx.ajuan.findUnique({
        where: { id },
        select: { status: true, putaranKe: true, namaMahasiswa: true, nim: true, pembimbing: true },
      });
      // Dicek ulang di dalam transaksi agar dua unggahan bersamaan tidak membuat dua putaran.
      if (!ajuan || !bolehUnggahRevisi(ajuan.status, ajuan.putaranKe, maksPengajuan)) {
        throw new RevisiDitolakError(pesanTolak(ajuan?.putaranKe ?? 0));
      }
      const putaran = ajuan.putaranKe + 1;
      await tx.pengajuan.updateMany({ where: { ajuanId: id, arsip: false }, data: { arsip: true } });
      const dibuat = [];
      for (const j of siap) {
        dibuat.push(
          await tx.pengajuan.create({
            data: {
              ...dataJudulBaru(j, {
                judul: j.judul,
                namaMahasiswa: ajuan.namaMahasiswa,
                nim: ajuan.nim,
                pembimbing: ajuan.pembimbing,
                putaran,
                urutan: j.urutan,
                pengaturanId: pengaturan?.id ?? null,
              }),
              ajuanId: id,
            },
            select: { id: true, statusAnalisis: true },
          }),
        );
      }
      await tx.ajuan.update({
        where: { id },
        data: { putaranKe: putaran, putaranDiajukanPada: new Date(), status: null },
      });
      return dibuat;
    });

    for (const j of idBaru) {
      if (j.statusAnalisis === "MENUNGGU") after(() => jalankanPenilaian(j.id));
    }
    // Judul tanpa Latar Belakang langsung selesai (tanpa analisis), dan judul putaran lama baru saja diarsipkan, jadi tidak lagi menjadi pembanding duplikasi judul lain.
    perbaruiInferensiNanti();
    return NextResponse.json({ id }, { status: 201 });
  } catch (error) {
    await Promise.all(tersimpan.map(hapusFile));
    if (error instanceof RevisiDitolakError) return balasGalat(error.message, 409);
    if (error instanceof BerkasTidakValidError) return balasGalat(error.message, 400);
    console.error(`Gagal memproses revisi pengajuan ${id}:`, error);
    return balasGalat("Terjadi kesalahan di server. Coba lagi beberapa saat lagi.", 500);
  }
}
