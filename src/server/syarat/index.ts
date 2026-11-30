import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";

export type SumberSyarat = "DATA" | "MANUAL" | "TIDAK_ADA_DATA";

export type ButirSyarat = {
  kode: string;
  label: string;
  /** Hasil otomatis dari data akademik; null jika mahasiswa tidak ada di data impor. */
  otomatis: boolean | null;
  keteranganOtomatis: string | null;
  manual: boolean | null;
  terpenuhi: boolean;
  sumber: SumberSyarat;
};

export type ChecklistSyarat = {
  pengaturan: { id: string; tahunAjaran: string; semester: string } | null;
  adaDataAkademik: boolean;
  butir: ButirSyarat[];
  lengkap: boolean;
};

export async function ambilPengaturanAktif() {
  return prisma.pengaturanSyarat.findFirst({
    where: { aktif: true },
    include: { peminatan: { orderBy: { urutan: "asc" } } },
  });
}

export async function ambilPeminatanAktif() {
  const pengaturan = await ambilPengaturanAktif();
  return pengaturan?.peminatan.map((p) => ({ nama: p.nama, kataKunci: p.kataKunci })) ?? [];
}

const samakan = (teks: string) => teks.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Menyusun checklist syarat akademik sebuah pengajuan berdasarkan pengaturan periodenya
 * (atau periode aktif), data akademik hasil impor, dan koreksi manual Kaprodi.
 */
export async function hitungChecklistSyarat(pengajuanId: string): Promise<ChecklistSyarat> {
  const pengajuan = await prisma.pengajuan.findUniqueOrThrow({
    where: { id: pengajuanId },
    select: {
      nim: true,
      pengaturan: true,
      // Syarat akademik milik mahasiswa, jadi koreksi Kaprodi berlaku untuk semua judul dalam pengajuannya.
      ajuan: { select: { judul: { select: { koreksiSyarat: { select: { kode: true, terpenuhi: true, diubahPada: true } } } } } },
    },
  });
  const semuaKoreksi = pengajuan.ajuan.judul
    .flatMap((j) => j.koreksiSyarat)
    .sort((a, b) => a.diubahPada.getTime() - b.diubahPada.getTime());

  const pengaturan = pengajuan.pengaturan ?? (await ambilPengaturanAktif());
  if (!pengaturan) {
    return { pengaturan: null, adaDataAkademik: false, butir: [], lengkap: false };
  }

  const data = await prisma.dataAkademik.findUnique({
    where: { pengaturanId_nomorBp: { pengaturanId: pengaturan.id, nomorBp: pengajuan.nim } },
  });
  const koreksi = new Map(semuaKoreksi.map((k) => [k.kode, k.terpenuhi]));
  const lulus = new Set((data?.mataKuliahLulus ?? []).map(samakan));

  const daftar: Omit<ButirSyarat, "manual" | "terpenuhi" | "sumber">[] = [];

  if (pengaturan.wajibKp) {
    daftar.push({
      kode: "KP",
      label: "Lulus Kerja Praktek",
      otomatis: data ? data.lulusKp : null,
      keteranganOtomatis: data ? (data.lulusKp ? "Lulus" : "Belum lulus") : null,
    });
  }
  daftar.push({
    kode: "SKS_TOTAL",
    label: `SKS total minimal ${pengaturan.minSksTotal}`,
    otomatis: data ? data.sksTotal >= pengaturan.minSksTotal : null,
    keteranganOtomatis: data ? `${data.sksTotal} SKS` : null,
  });
  daftar.push({
    kode: "SKS_PEMINATAN",
    label: `SKS peminatan minimal ${pengaturan.minSksPeminatan}`,
    otomatis: data ? data.sksPeminatan >= pengaturan.minSksPeminatan : null,
    keteranganOtomatis: data ? `${data.sksPeminatan} SKS` : null,
  });
  for (const mk of pengaturan.mataKuliahWajib) {
    daftar.push({
      kode: `MK:${samakan(mk)}`,
      label: `Lulus ${mk}`,
      otomatis: data ? lulus.has(samakan(mk)) : null,
      keteranganOtomatis: data ? (lulus.has(samakan(mk)) ? "Lulus" : "Tidak ada di data") : null,
    });
  }
  if (pengaturan.wajibKrs) {
    daftar.push({
      kode: "KRS",
      label: "Mengontrak Skripsi di KRS semester berjalan",
      otomatis: data ? data.krsSkripsi : null,
      keteranganOtomatis: data ? (data.krsSkripsi ? "Ada di KRS" : "Tidak ada di KRS") : null,
    });
  }

  const butir = daftar.map((b): ButirSyarat => {
    const manual = koreksi.get(b.kode) ?? null;
    const sumber: SumberSyarat = manual !== null ? "MANUAL" : b.otomatis !== null ? "DATA" : "TIDAK_ADA_DATA";
    return { ...b, manual, terpenuhi: manual ?? b.otomatis ?? false, sumber };
  });

  return {
    pengaturan: { id: pengaturan.id, tahunAjaran: pengaturan.tahunAjaran, semester: pengaturan.semester },
    adaDataAkademik: Boolean(data),
    butir,
    lengkap: butir.every((b) => b.terpenuhi),
  };
}

/**
 * Menghapus koreksi manual Kaprodi untuk mahasiswa yang data akademiknya baru masuk ke periode ini,
 * supaya checklist syaratnya langsung mengikuti data impor. Koreksi untuk mahasiswa yang datanya
 * sudah ada sebelumnya dibiarkan (koreksi itu sengaja menimpa data).
 */
export async function hapusKoreksiMahasiswaBaru(pengaturanId: string, nomorBpBaru: string[]) {
  if (nomorBpBaru.length === 0) return 0;
  const periode = await prisma.pengaturanSyarat.findUnique({ where: { id: pengaturanId }, select: { aktif: true } });
  if (!periode) return 0;
  // Judul tanpa periode memakai periode aktif (lihat hitungChecklistSyarat).
  const judulPeriode: Prisma.PengajuanWhereInput[] = [{ pengaturanId }];
  if (periode.aktif) judulPeriode.push({ pengaturanId: null });
  const ajuan = await prisma.pengajuan.findMany({
    where: { nim: { in: nomorBpBaru }, OR: judulPeriode },
    select: { ajuanId: true },
    distinct: ["ajuanId"],
  });
  if (ajuan.length === 0) return 0;
  const { count } = await prisma.koreksiSyarat.deleteMany({
    where: { pengajuan: { ajuanId: { in: ajuan.map((a) => a.ajuanId) } } },
  });
  return count;
}
