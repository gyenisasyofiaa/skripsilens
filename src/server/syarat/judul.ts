import "server-only";
import { prisma } from "@/server/db/client";
import type { JudulPembanding } from "@/lib/rubrik-prodi";

/** Judul pembanding untuk cek duplikasi: repository judul terdahulu + pengajuan lain di SkripsiLens. */
export async function ambilJudulPembanding(kecualiPengajuanId?: string): Promise<JudulPembanding[]> {
  const [terdahulu, pengajuan] = await Promise.all([
    prisma.judulTerdahulu.findMany({ select: { id: true, judul: true, nama: true, tahun: true } }),
    prisma.pengajuan.findMany({
      where: kecualiPengajuanId ? { id: { not: kecualiPengajuanId } } : undefined,
      select: { id: true, judul: true, namaMahasiswa: true, nim: true },
    }),
  ]);

  return [
    ...terdahulu.map((j) => ({
      id: j.id,
      judul: j.judul,
      sumber: `Repository${j.nama ? ` · ${j.nama}` : ""}${j.tahun ? ` (${j.tahun})` : ""}`,
    })),
    ...pengajuan.map((p) => ({ id: p.id, judul: p.judul, sumber: `Pengajuan SkripsiLens · ${p.namaMahasiswa} (${p.nim})` })),
  ];
}
