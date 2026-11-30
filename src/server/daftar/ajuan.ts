import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { bacaFilterRekomendasi, bacaHalaman, bacaTanggal, pilihDari, type ParamDaftar } from "@/lib/daftar";
import type { StatusRekomendasiAkhir } from "@/lib/rekomendasi-akhir";
import { prisma } from "@/server/db/client";
import { hitungRekomendasiAkhir } from "@/server/pakar/rekomendasi";
import type { StatusKeputusan, StatusRekomendasi } from "@/types/analisis";

export const URUTAN_AJUAN = {
  terbaru: { label: "Terbaru", orderBy: { putaranDiajukanPada: "desc" } },
  terlama: { label: "Terlama", orderBy: { putaranDiajukanPada: "asc" } },
  "nama-az": { label: "Nama A–Z", orderBy: { namaMahasiswa: "asc" } },
  "nama-za": { label: "Nama Z–A", orderBy: { namaMahasiswa: "desc" } },
} satisfies Record<string, { label: string; orderBy: Prisma.AjuanOrderByWithRelationInput }>;

type KunciUrutan = keyof typeof URUTAN_AJUAN;

export const FILTER_STATUS_AJUAN = ["MENUNGGU", "DISETUJUI", "REVISI", "DITOLAK"] as const;
export const KUNCI_FILTER_AJUAN = ["cari", "keputusan", "rekomendasi", "dari", "sampai", "urut"];

function bangunWhere(p: ParamDaftar): Prisma.AjuanWhereInput {
  const cari = p.cari?.trim();
  const status = pilihDari(p.keputusan, FILTER_STATUS_AJUAN);
  const rekomendasi = bacaFilterRekomendasi(p.rekomendasi);
  const dari = bacaTanggal(p.dari);
  const sampai = bacaTanggal(p.sampai, true);
  return {
    // Prisma mengirim nilai pencarian sebagai parameter query, jadi aman dari SQL injection.
    ...(cari && {
      OR: [
        { namaMahasiswa: { contains: cari, mode: "insensitive" } },
        { nim: { contains: cari } },
        { pembimbing: { contains: cari, mode: "insensitive" } },
        { judul: { some: { judul: { contains: cari, mode: "insensitive" } } } },
      ],
    }),
    ...(status && { status: status === "MENUNGGU" ? null : status }),
    // Mahasiswa yang punya minimal satu judul aktif dengan rekomendasi akhir tersebut.
    ...(rekomendasi && {
      judul: { some: { arsip: false, inferensi: { is: { kesimpulan: { in: rekomendasi } } } } },
    }),
    ...((dari || sampai) && { putaranDiajukanPada: { gte: dari, lte: sampai } }),
  };
}

export type JudulRingkas = {
  id: string;
  urutan: number;
  judul: string;
  statusAnalisis: "MENUNGGU" | "DIPROSES" | "SELESAI" | "GAGAL";
  skorTotal: number | null;
  rekomendasi: StatusRekomendasi | null;
  rekomendasiAkhir: StatusRekomendasiAkhir | null;
  keputusan: StatusKeputusan;
};

export type BarisAjuan = {
  id: string;
  namaMahasiswa: string;
  nim: string;
  pembimbing: string | null;
  putaranKe: number;
  putaranDiajukanPada: Date;
  status: StatusKeputusan;
  /** Pernah ada keputusan di judul mana pun (menentukan boleh dihapus). */
  adaKeputusan: boolean;
  judul: JudulRingkas[];
};

/** Daftar pengajuan (satu baris per mahasiswa) beserta judul di putaran aktifnya. */
export async function ambilDaftarAjuan(p: ParamDaftar) {
  const where = bangunWhere(p);
  const urut = pilihDari(p.urut, Object.keys(URUTAN_AJUAN) as KunciUrutan[], "terbaru");
  const { halaman, per, lewati } = bacaHalaman(p);

  const [total, baris] = await Promise.all([
    prisma.ajuan.count({ where }),
    prisma.ajuan.findMany({
      where,
      orderBy: [URUTAN_AJUAN[urut].orderBy, { id: "asc" }],
      skip: lewati,
      take: per as number,
      select: {
        id: true,
        namaMahasiswa: true,
        nim: true,
        pembimbing: true,
        putaranKe: true,
        putaranDiajukanPada: true,
        status: true,
        judul: {
          orderBy: { urutan: "asc" },
          select: {
            id: true,
            urutan: true,
            judul: true,
            arsip: true,
            statusAnalisis: true,
            skorTotal: true,
            rekomendasi: true,
            keputusan: { select: { keputusan: true } },
          },
        },
      },
    }),
  ]);

  const aktif = baris.flatMap((a) => a.judul.filter((j) => !j.arsip).map((j) => ({ ...j, ajuanId: a.id })));
  const akhir = await hitungRekomendasiAkhir(
    aktif.flatMap((j) => (j.rekomendasi ? [{ id: j.id, ajuanId: j.ajuanId, judul: j.judul, rekomendasi: j.rekomendasi }] : [])),
  );

  const daftar: BarisAjuan[] = baris.map(({ judul, status, ...a }) => ({
    ...a,
    status: status ?? "MENUNGGU",
    adaKeputusan: judul.some((j) => j.keputusan),
    judul: judul
      .filter((j) => !j.arsip)
      .map((j) => ({
        id: j.id,
        urutan: j.urutan,
        judul: j.judul,
        statusAnalisis: j.statusAnalisis,
        skorTotal: j.skorTotal,
        rekomendasi: j.rekomendasi,
        rekomendasiAkhir: akhir.get(j.id)?.status ?? null,
        keputusan: j.keputusan?.keputusan ?? "MENUNGGU",
      })),
  }));

  return { daftar, total, halaman, per, urut };
}
