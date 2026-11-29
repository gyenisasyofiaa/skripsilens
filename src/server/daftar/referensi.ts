import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { bacaHalaman, pilihDari, type ParamDaftar } from "@/lib/daftar";
import { prisma } from "@/server/db/client";

/* ───────────── Judul terdahulu ───────────── */

export const TANPA_PEMINATAN = "__tanpa__";

export const URUTAN_JUDUL = {
  terbaru: { label: "Baru ditambahkan", orderBy: [{ dibuatPada: "desc" }, { judul: "asc" }] },
  "judul-az": { label: "Judul A–Z", orderBy: [{ judul: "asc" }] },
  "judul-za": { label: "Judul Z–A", orderBy: [{ judul: "desc" }] },
  "tahun-baru": { label: "Tahun terbaru", orderBy: [{ tahun: { sort: "desc", nulls: "last" } }, { judul: "asc" }] },
  "tahun-lama": { label: "Tahun terlama", orderBy: [{ tahun: { sort: "asc", nulls: "last" } }, { judul: "asc" }] },
} satisfies Record<string, { label: string; orderBy: Prisma.JudulTerdahuluOrderByWithRelationInput[] }>;

export const KUNCI_FILTER_JUDUL = ["cari", "peminatan", "status", "bab1", "urut"];

function whereJudul(p: ParamDaftar): Prisma.JudulTerdahuluWhereInput {
  const cari = p.cari?.trim();
  return {
    ...(cari && { judul: { contains: cari, mode: "insensitive" } }),
    ...(p.peminatan && { peminatan: p.peminatan === TANPA_PEMINATAN ? null : p.peminatan }),
    ...(p.status && { status: p.status }),
    ...(p.bab1 === "ada" && { teksBab1: { not: null } }),
    ...(p.bab1 === "belum" && { teksBab1: null }),
  };
}

export async function ambilDaftarJudul(p: ParamDaftar, { semua = false } = {}) {
  const where = whereJudul(p);
  const urut = pilihDari(p.urut, Object.keys(URUTAN_JUDUL) as (keyof typeof URUTAN_JUDUL)[], "terbaru");
  const { halaman, per, lewati } = bacaHalaman(p);

  const [total, daftar, perPeminatan, perStatus, jumlahBab1] = await Promise.all([
    prisma.judulTerdahulu.count({ where }),
    prisma.judulTerdahulu.findMany({
      where,
      orderBy: [...URUTAN_JUDUL[urut].orderBy, { id: "asc" }],
      skip: semua ? 0 : lewati,
      take: semua ? 10000 : (per as number),
      // Nama dan Nomor BP sengaja tidak diambil: halaman ini hanya untuk cek kebaruan judul.
      // Teks Bab 1 tidak diambil (besar); nama berkasnya cukup untuk menandai judul yang sudah punya Bab 1.
      select: { id: true, judul: true, peminatan: true, status: true, tahun: true, namaFileBab1: true },
    }),
    prisma.judulTerdahulu.groupBy({ by: ["peminatan"], _count: { _all: true } }),
    prisma.judulTerdahulu.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.judulTerdahulu.count({ where: { teksBab1: { not: null } } }),
  ]);

  return {
    daftar,
    total,
    halaman,
    per,
    peminatan: perPeminatan
      .map((g) => ({ nilai: g.peminatan ?? TANPA_PEMINATAN, label: g.peminatan ?? "Tanpa peminatan", jumlah: g._count._all }))
      .sort((a, b) => (a.nilai === TANPA_PEMINATAN ? 1 : b.nilai === TANPA_PEMINATAN ? -1 : a.label.localeCompare(b.label))),
    status: perStatus.flatMap((g) => (g.status ? [g.status] : [])).sort(),
    jumlahSemua: perPeminatan.reduce((n, g) => n + g._count._all, 0),
    jumlahBab1,
  };
}

/* ───────────── Data akademik ───────────── */

export const URUTAN_AKADEMIK = {
  "bp-az": { label: "Nomor BP naik", orderBy: [{ nomorBp: "asc" }] },
  "bp-za": { label: "Nomor BP turun", orderBy: [{ nomorBp: "desc" }] },
  "nama-az": { label: "Nama A–Z", orderBy: [{ nama: { sort: "asc", nulls: "last" } }] },
  "sks-tinggi": { label: "SKS tertinggi", orderBy: [{ sksTotal: "desc" }] },
  "sks-rendah": { label: "SKS terendah", orderBy: [{ sksTotal: "asc" }] },
} satisfies Record<string, { label: string; orderBy: Prisma.DataAkademikOrderByWithRelationInput[] }>;

export const KUNCI_FILTER_AKADEMIK = ["cari", "kp", "krs", "urut"];

export async function ambilDaftarAkademik(pengaturanId: string, p: ParamDaftar, { semua = false } = {}) {
  const cari = p.cari?.trim();
  const where: Prisma.DataAkademikWhereInput = {
    pengaturanId,
    ...(cari && {
      OR: [{ nomorBp: { contains: cari } }, { nama: { contains: cari, mode: "insensitive" } }],
    }),
    ...(p.kp === "lulus" && { lulusKp: true }),
    ...(p.kp === "belum" && { lulusKp: false }),
    ...(p.krs === "ya" && { krsSkripsi: true }),
    ...(p.krs === "tidak" && { krsSkripsi: false }),
  };
  const urut = pilihDari(p.urut, Object.keys(URUTAN_AKADEMIK) as (keyof typeof URUTAN_AKADEMIK)[], "bp-az");
  const { halaman, per, lewati } = bacaHalaman(p);

  const [total, daftar] = await Promise.all([
    prisma.dataAkademik.count({ where }),
    prisma.dataAkademik.findMany({
      where,
      orderBy: [...URUTAN_AKADEMIK[urut].orderBy, { id: "asc" }],
      skip: semua ? 0 : lewati,
      take: semua ? 20000 : (per as number),
      select: {
        id: true,
        nomorBp: true,
        nama: true,
        sksTotal: true,
        sksPeminatan: true,
        lulusKp: true,
        krsSkripsi: true,
        mataKuliahLulus: true,
      },
    }),
  ]);

  return { daftar, total, halaman, per };
}

export function labelPeriode(p: { tahunAjaran: string; semester: string }) {
  return `${p.tahunAjaran} · ${p.semester === "GANJIL" ? "Ganjil" : "Genap"}`;
}

export async function ambilDaftarPeriode() {
  const periode = await prisma.pengaturanSyarat.findMany({
    orderBy: [{ tahunAjaran: "desc" }, { semester: "desc" }],
    select: { id: true, tahunAjaran: true, semester: true, aktif: true, _count: { select: { dataAkademik: true } } },
  });
  return periode.map((p) => ({ id: p.id, label: labelPeriode(p), aktif: p.aktif, jumlah: p._count.dataAkademik }));
}
