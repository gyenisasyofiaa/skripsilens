import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { bacaFilterRekomendasi, bacaHalaman, bacaTanggal, pilihDari, type ParamDaftar } from "@/lib/daftar";
import type { StatusRekomendasiAkhir } from "@/lib/rekomendasi-akhir";
import { prisma } from "@/server/db/client";
import { hitungRekomendasiAkhir } from "@/server/pakar/rekomendasi";
import type { StatusKeputusan, StatusRekomendasi } from "@/types/analisis";

export const URUTAN_PENGAJUAN = {
  terbaru: { label: "Terbaru", orderBy: { dibuatPada: "desc" } },
  terlama: { label: "Terlama", orderBy: { dibuatPada: "asc" } },
  "nama-az": { label: "Nama A–Z", orderBy: { namaMahasiswa: "asc" } },
  "nama-za": { label: "Nama Z–A", orderBy: { namaMahasiswa: "desc" } },
  "skor-tinggi": { label: "Skor tertinggi", orderBy: { skorTotal: { sort: "desc", nulls: "last" } } },
  "skor-rendah": { label: "Skor terendah", orderBy: { skorTotal: { sort: "asc", nulls: "last" } } },
} satisfies Record<string, { label: string; orderBy: Prisma.PengajuanOrderByWithRelationInput }>;

type KunciUrutan = keyof typeof URUTAN_PENGAJUAN;

export const FILTER_STATUS = ["MENUNGGU", "DIPROSES", "SELESAI", "GAGAL"] as const;
export const FILTER_KEPUTUSAN = ["MENUNGGU", "DISETUJUI", "REVISI", "DITOLAK"] as const;
export const FILTER_SINKRON = ["DITERIMA", "TIDAK_SINKRON", "DITOLAK"] as const;

export const KUNCI_FILTER_PENGAJUAN = ["cari", "status", "keputusan", "sinkron", "rekomendasi", "dari", "sampai", "urut"];

function bangunWhere(p: ParamDaftar): Prisma.PengajuanWhereInput {
  const cari = p.cari?.trim();
  const status = pilihDari(p.status, FILTER_STATUS);
  const keputusan = pilihDari(p.keputusan, FILTER_KEPUTUSAN);
  const sinkron = pilihDari(p.sinkron, FILTER_SINKRON);
  const rekomendasi = bacaFilterRekomendasi(p.rekomendasi);
  const dari = bacaTanggal(p.dari);
  const sampai = bacaTanggal(p.sampai, true);

  return {
    // Prisma mengirim nilai pencarian sebagai parameter query, jadi aman dari SQL injection.
    ...(cari && {
      OR: [
        { namaMahasiswa: { contains: cari, mode: "insensitive" } },
        { nim: { contains: cari } },
        { judul: { contains: cari, mode: "insensitive" } },
        { pembimbing: { contains: cari, mode: "insensitive" } },
      ],
    }),
    ...(status && { statusAnalisis: status }),
    ...(sinkron && { rekomendasi: sinkron }),
    ...(rekomendasi && { inferensi: { is: { kesimpulan: { in: rekomendasi } } } }),
    ...(keputusan && {
      keputusan: keputusan === "MENUNGGU" ? { is: null } : { is: { keputusan } },
    }),
    ...((dari || sampai) && { dibuatPada: { gte: dari, lte: sampai } }),
  };
}

export type BarisPengajuan = {
  id: string;
  namaMahasiswa: string;
  nim: string;
  judul: string;
  pembimbing: string | null;
  statusAnalisis: (typeof FILTER_STATUS)[number];
  skorTotal: number | null;
  rekomendasi: StatusRekomendasi | null;
  rekomendasiAkhir: StatusRekomendasiAkhir | null;
  duplikat: boolean;
  keputusan: StatusKeputusan;
  catatanKeputusan: string | null;
  ajuanId: string;
  /** Pengajuan ke-berapa (1 = pertama, 2 = revisi ke-1, dst.). */
  putaran: number;
  /** Judul ke-berapa di dalam pengajuan itu. */
  urutan: number;
  arsip: boolean;
  dibuatPada: Date;
};

/** Ambil daftar judul (semua putaran) sesuai filter, untuk ekspor. `semua: true` dipakai ekspor (tanpa pembagian halaman). */
export async function ambilDaftarPengajuan(p: ParamDaftar, { semua = false } = {}) {
  const where = bangunWhere(p);
  const urut = pilihDari(p.urut, Object.keys(URUTAN_PENGAJUAN) as KunciUrutan[], "terbaru");
  const { halaman, per, lewati } = bacaHalaman(p);

  const [total, baris] = await Promise.all([
    prisma.pengajuan.count({ where }),
    prisma.pengajuan.findMany({
      where,
      orderBy: [URUTAN_PENGAJUAN[urut].orderBy, { id: "asc" }],
      skip: semua ? 0 : lewati,
      take: semua ? 5000 : (per as number),
      select: {
        id: true,
        namaMahasiswa: true,
        nim: true,
        judul: true,
        pembimbing: true,
        statusAnalisis: true,
        skorTotal: true,
        rekomendasi: true,
        ajuanId: true,
        putaran: true,
        urutan: true,
        arsip: true,
        dibuatPada: true,
        keputusan: { select: { keputusan: true, catatan: true } },
      },
    }),
  ]);

  const akhir = await hitungRekomendasiAkhir(
    baris.flatMap((b) => (b.rekomendasi ? [{ id: b.id, ajuanId: b.ajuanId, judul: b.judul, rekomendasi: b.rekomendasi }] : [])),
  );

  const daftar: BarisPengajuan[] = baris.map(({ keputusan, ...b }) => ({
    ...b,
    rekomendasiAkhir: akhir.get(b.id)?.status ?? null,
    duplikat: akhir.get(b.id)?.duplikat ?? false,
    keputusan: keputusan?.keputusan ?? "MENUNGGU",
    catatanKeputusan: keputusan?.catatan ?? null,
  }));

  return { daftar, total, halaman, per, urut };
}
