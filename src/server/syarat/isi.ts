import "server-only";
import { cekKemiripanIsi, type DokumenPembanding, type HasilKemiripanIsi } from "@/lib/kemiripan-isi";
import { prisma } from "@/server/db/client";
import { muatDenganSidik } from "@/server/db/simpanan-sidik";

/** Teks Bab 1 skripsi terdahulu, disimpan di memori sampai ada Bab 1 yang ditambah, diganti, atau dihapus. */
function ambilBab1Terdahulu() {
  return muatDenganSidik(
    "judul-terdahulu:bab1",
    async () => {
      const [r] = await prisma.$queryRaw<{ sidik: string }[]>`
        select count(*)::text || ':' || coalesce(md5(string_agg(
          id || '|' || judul || '|' || coalesce(tahun::text, '') || '|' || length("teksBab1")::text || '|' || coalesce("bab1DiunggahPada"::text, ''),
          ',' order by id)), '') as sidik
        from judul_terdahulu where "teksBab1" is not null`;
      return r.sidik;
    },
    () =>
      prisma.judulTerdahulu.findMany({
        where: { teksBab1: { not: null } },
        select: { id: true, judul: true, tahun: true, teksBab1: true },
      }),
  );
}

export type RingkasanKemiripanIsi = {
  /** false bila proposal ini belum punya teks Bab 1 (misal PDF gagal dibaca). */
  adaTeks: boolean;
  jumlahBab1Terdahulu: number;
  jumlahPengajuanLain: number;
  hasil: HasilKemiripanIsi[];
};

/**
 * Bandingkan teks Bab 1 satu judul dengan Bab 1 skripsi terdahulu yang sudah diunggah dan
 * dengan Bab 1 judul aktif di pengajuan lain. Judul dari pengajuan yang sama tidak ikut,
 * supaya revisi tidak dianggap menyalin dirinya sendiri.
 */
export async function hitungKemiripanIsi(pengajuanId: string): Promise<RingkasanKemiripanIsi> {
  const p = await prisma.pengajuan.findUnique({ where: { id: pengajuanId }, select: { teksDokumen: true, ajuanId: true } });
  const [terdahulu, lain] = await Promise.all([
    ambilBab1Terdahulu(),
    prisma.pengajuan.findMany({
      where: { arsip: false, teksDokumen: { not: null }, ...(p && { ajuanId: { not: p.ajuanId } }) },
      select: { id: true, judul: true, namaMahasiswa: true, teksDokumen: true },
    }),
  ]);

  const pembanding: DokumenPembanding[] = [
    ...terdahulu.map((j) => ({
      id: j.id,
      judul: j.judul,
      asal: `Bab 1 skripsi terdahulu${j.tahun ? ` (${j.tahun})` : ""}`,
      teks: j.teksBab1 ?? "",
    })),
    ...lain.map((l) => ({ id: l.id, judul: l.judul, asal: `Pengajuan di SkripsiLens (${l.namaMahasiswa})`, teks: l.teksDokumen ?? "" })),
  ];

  return {
    adaTeks: Boolean(p?.teksDokumen),
    jumlahBab1Terdahulu: terdahulu.length,
    jumlahPengajuanLain: lain.length,
    hasil: p?.teksDokumen ? cekKemiripanIsi(p.teksDokumen, pembanding) : [],
  };
}
