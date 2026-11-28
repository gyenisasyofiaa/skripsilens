"use server";

import { refresh } from "next/cache";
import { bacaDataAkademik, csvKeObjek } from "@/lib/csv";
import { prisma } from "@/server/db/client";

export type StateImpor = {
  status: "awal" | "berhasil" | "gagal";
  pesan?: string;
  galat?: string[];
};

const MAKS_UKURAN = 5 * 1024 * 1024;

async function bacaBerkas(data: FormData): Promise<string | StateImpor> {
  const berkas = data.get("berkas");
  if (!(berkas instanceof File) || berkas.size === 0) return { status: "gagal", pesan: "Pilih file CSV terlebih dahulu." };
  if (!berkas.name.toLowerCase().endsWith(".csv")) {
    return {
      status: "gagal",
      pesan: "Format harus CSV. Dari Excel, pilih File › Save As › CSV (Comma delimited atau UTF-8).",
    };
  }
  if (berkas.size > MAKS_UKURAN) return { status: "gagal", pesan: "Ukuran file maksimal 5 MB." };
  return berkas.text();
}

export async function imporDataAkademik(_s: StateImpor, data: FormData): Promise<StateImpor> {
  const pengaturanId = data.get("pengaturanId");
  if (typeof pengaturanId !== "string" || !pengaturanId) {
    return { status: "gagal", pesan: "Pilih periode tujuan impor." };
  }
  const teks = await bacaBerkas(data);
  if (typeof teks !== "string") return teks;

  const { data: baris, galat } = bacaDataAkademik(teks);
  if (baris.length === 0) {
    return { status: "gagal", pesan: "Tidak ada baris valid yang dapat diimpor.", galat: galat.slice(0, 20) };
  }

  try {
    // Data per periode diganti seluruhnya agar sama persis dengan file terbaru dari bagian akademik.
    await prisma.$transaction([
      prisma.dataAkademik.deleteMany({ where: { pengaturanId } }),
      prisma.dataAkademik.createMany({ data: baris.map((b) => ({ ...b, pengaturanId })) }),
    ]);
  } catch (error) {
    console.error("Gagal mengimpor data akademik:", error);
    return { status: "gagal", pesan: "Impor gagal disimpan. Coba lagi." };
  }

  refresh();
  return {
    status: "berhasil",
    pesan: `${baris.length} data mahasiswa diimpor${galat.length ? `, ${galat.length} baris dilewati` : ""}.`,
    galat: galat.slice(0, 20),
  };
}

export async function imporJudulTerdahulu(_s: StateImpor, data: FormData): Promise<StateImpor> {
  const teks = await bacaBerkas(data);
  if (typeof teks !== "string") return teks;

  const { kolom, baris } = csvKeObjek(teks);
  if (!kolom.includes("judul")) return { status: "gagal", pesan: "Kolom wajib `judul` tidak ditemukan." };

  const sudahAda = new Set(
    (await prisma.judulTerdahulu.findMany({ select: { judul: true } })).map((j) => j.judul.toLowerCase()),
  );
  const baru = baris
    .map((b) => ({
      judul: b.judul.replace(/\s+/g, " ").trim(),
      peminatan: b.peminatan?.trim() || null,
      status: b.status?.trim() || null,
      nama: b.nama?.trim() || null,
      nomorBp: b.nomor_bp?.trim() || null,
      tahun: Number.isInteger(Number(b.tahun)) && b.tahun ? Number(b.tahun) : null,
    }))
    .filter((b) => b.judul.length >= 10 && !sudahAda.has(b.judul.toLowerCase()));

  if (baru.length > 0) await prisma.judulTerdahulu.createMany({ data: baru });
  refresh();
  return { status: "berhasil", pesan: `${baru.length} judul baru ditambahkan (${baris.length - baru.length} dilewati karena kosong atau sudah ada).` };
}

export async function hapusSemuaJudulTerdahulu() {
  await prisma.judulTerdahulu.deleteMany();
  refresh();
}
