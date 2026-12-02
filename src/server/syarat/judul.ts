import "server-only";
import { prisma } from "@/server/db/client";
import { muatDenganSidik } from "@/server/db/simpanan-sidik";
import type { JudulPembanding } from "@/lib/rubrik-prodi";

/** Semua judul terdahulu (4.000+ baris), disimpan di memori sampai isi tabelnya berubah. */
function ambilJudulTerdahulu() {
  return muatDenganSidik(
    "judul-terdahulu:judul",
    async () => {
      const [r] = await prisma.$queryRaw<{ sidik: string }[]>`
        select count(*)::text || ':' || coalesce(md5(string_agg(
          id || '|' || judul || '|' || coalesce(peminatan, '') || '|' || coalesce(status, '') || '|' || coalesce(tahun::text, ''),
          ',' order by id)), '') as sidik
        from judul_terdahulu`;
      return r.sidik;
    },
    () => prisma.judulTerdahulu.findMany({ select: { id: true, judul: true, peminatan: true, status: true, tahun: true } }),
  );
}

const LABEL_KEPUTUSAN = { DISETUJUI: "Disetujui", REVISI: "Revisi", DITOLAK: "Ditolak" } as const;

/**
 * Judul pembanding untuk cek duplikasi: repository judul terdahulu + judul aktif di pengajuan lain.
 * Judul dari pengajuan yang sama (judul lain di putaran ini maupun putaran lama/arsip) tidak
 * ikut dibandingkan, supaya revisi tidak dianggap duplikat dirinya sendiri.
 * Nama dan Nomor BP mahasiswa repository sengaja tidak ikut ditampilkan.
 */
export async function ambilJudulPembanding(kecualiAjuanId?: string): Promise<JudulPembanding[]> {
  const [terdahulu, pengajuan] = await Promise.all([
    ambilJudulTerdahulu(),
    prisma.pengajuan.findMany({
      where: { arsip: false, ...(kecualiAjuanId && { ajuanId: { not: kecualiAjuanId } }) },
      select: { id: true, ajuanId: true, judul: true, namaMahasiswa: true, keputusan: { select: { keputusan: true } } },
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
      ajuanId: p.ajuanId,
      judul: p.judul,
      asal: `Pengajuan di SkripsiLens (${p.namaMahasiswa})`,
      peminatan: null,
      status: p.keputusan ? LABEL_KEPUTUSAN[p.keputusan.keputusan] : "Menunggu keputusan",
    })),
  ];
}
