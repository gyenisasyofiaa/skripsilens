import "server-only";
import { prisma } from "@/server/db/client";
import type { JudulPembanding } from "@/lib/rubrik-prodi";

const LABEL_KEPUTUSAN = { DISETUJUI: "Disetujui", REVISI: "Revisi", DITOLAK: "Ditolak" } as const;

/**
 * Judul pembanding untuk cek duplikasi: repository judul terdahulu + pengajuan lain di SkripsiLens.
 * Nama dan Nomor BP mahasiswa repository sengaja tidak ikut ditampilkan.
 */
export async function ambilJudulPembanding(kecualiPengajuanId?: string): Promise<JudulPembanding[]> {
  const [terdahulu, pengajuan] = await Promise.all([
    prisma.judulTerdahulu.findMany({ select: { id: true, judul: true, peminatan: true, status: true, tahun: true } }),
    prisma.pengajuan.findMany({
      where: kecualiPengajuanId ? { id: { not: kecualiPengajuanId } } : undefined,
      select: { id: true, judul: true, namaMahasiswa: true, keputusan: { select: { keputusan: true } } },
    }),
  ]);

  return [
    ...terdahulu.map((j) => ({
      id: j.id,
      judul: j.judul,
      asal: `Repository Skripsi IF UPI YPTK${j.tahun ? ` (${j.tahun})` : ""}`,
      peminatan: j.peminatan,
      status: j.status,
    })),
    ...pengajuan.map((p) => ({
      id: p.id,
      judul: p.judul,
      asal: `Pengajuan di SkripsiLens (${p.namaMahasiswa})`,
      peminatan: null,
      status: p.keputusan ? LABEL_KEPUTUSAN[p.keputusan.keputusan] : "Menunggu keputusan",
    })),
  ];
}
