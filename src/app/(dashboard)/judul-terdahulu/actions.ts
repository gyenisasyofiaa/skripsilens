"use server";

import { refresh } from "next/cache";
import { csvKeObjek } from "@/lib/csv";
import { normalisasiJudul } from "@/lib/rubrik-prodi";
import {
  nilaiForm,
  skemaId,
  skemaJudulTerdahulu,
  skemaUbahJudulTerdahulu,
  validasiForm,
  type StateForm,
} from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { perbaruiInferensiNanti } from "@/server/pakar/jadwal";
import { prisma } from "@/server/db/client";
import { bacaBerkasCsv } from "@/server/impor/berkas";
import type { StateImpor } from "@/types/impor";

async function judulYangSudahAda(kecuali?: string) {
  const semua = await prisma.judulTerdahulu.findMany({ where: kecuali ? { id: { not: kecuali } } : {}, select: { judul: true } });
  return new Set(semua.map((j) => normalisasiJudul(j.judul)));
}

function bacaTahun(nilai: unknown) {
  const n = Number(nilai);
  return typeof nilai === "string" && nilai.trim() && Number.isInteger(n) && n >= 1990 && n <= 2100 ? n : null;
}

export async function tambahJudulTerdahulu(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaJudulTerdahulu, data);
  if (!hasil.ok) return hasil.state;
  if ((await judulYangSudahAda()).has(normalisasiJudul(hasil.data.judul))) {
    return { status: "gagal", pesan: "Judul ini sudah ada di daftar.", galat: { judul: "Judul ini sudah ada di daftar." }, nilai: nilaiForm(data) };
  }

  await prisma.judulTerdahulu.create({ data: hasil.data });
  perbaruiInferensiNanti();
  refresh();
  return { status: "berhasil", pesan: "Judul ditambahkan." };
}

export async function ubahJudulTerdahulu(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaUbahJudulTerdahulu, data);
  if (!hasil.ok) return hasil.state;
  const { id, ...isi } = hasil.data;
  if ((await judulYangSudahAda(id)).has(normalisasiJudul(isi.judul))) {
    return { status: "gagal", pesan: "Judul ini sudah ada di daftar.", galat: { judul: "Judul ini sudah ada di daftar." }, nilai: nilaiForm(data) };
  }

  const { count } = await prisma.judulTerdahulu.updateMany({ where: { id }, data: isi });
  perbaruiInferensiNanti();
  refresh();
  return count ? { status: "berhasil", pesan: "Judul diperbarui." } : { status: "gagal", pesan: "Judul tidak ditemukan." };
}

export async function imporJudulTerdahulu(_s: StateImpor, data: FormData): Promise<StateImpor> {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const teks = await bacaBerkasCsv(data);
  if (typeof teks !== "string") return teks;

  const { kolom, baris } = csvKeObjek(teks);
  if (!kolom.includes("judul")) return { status: "gagal", pesan: "Kolom wajib `judul` tidak ditemukan." };

  const sudahAda = await judulYangSudahAda();
  const baru = [];
  for (const b of baris) {
    const judul = b.judul.replace(/\s+/g, " ").trim().slice(0, 300);
    const kunci = normalisasiJudul(judul);
    if (judul.length < 10 || sudahAda.has(kunci)) continue;
    sudahAda.add(kunci);
    baru.push({
      judul,
      peminatan: b.peminatan?.trim().slice(0, 100) || null,
      status: b.status?.trim().slice(0, 50) || null,
      nama: b.nama?.trim().slice(0, 100) || null,
      nomorBp: b.nomor_bp?.trim().slice(0, 20) || null,
      tahun: bacaTahun(b.tahun),
    });
  }

  if (baru.length > 0) await prisma.judulTerdahulu.createMany({ data: baru });
  perbaruiInferensiNanti();
  refresh();
  return {
    status: "berhasil",
    pesan: `${baru.length} judul baru ditambahkan (${baris.length - baru.length} dilewati karena kosong atau sudah ada).`,
  };
}

export async function hapusJudulTerdahulu(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaId, data);
  if (!hasil.ok) return { status: "gagal", pesan: "Data tidak valid." };
  await prisma.judulTerdahulu.deleteMany({ where: { id: hasil.data.id } });
  perbaruiInferensiNanti();
  refresh();
  return { status: "berhasil", pesan: "Judul dihapus." };
}

export async function hapusSemuaJudulTerdahulu(): Promise<StateForm> {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const { count } = await prisma.judulTerdahulu.deleteMany();
  perbaruiInferensiNanti();
  refresh();
  return { status: "berhasil", pesan: `${count} judul dihapus.` };
}

export async function hapusBab1Terdahulu(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaId, data);
  if (!hasil.ok) return { status: "gagal", pesan: "Data tidak valid." };
  await prisma.judulTerdahulu.updateMany({
    where: { id: hasil.data.id },
    data: { teksBab1: null, namaFileBab1: null, bab1DiunggahPada: null },
  });
  refresh();
  return { status: "berhasil", pesan: "Bab 1 dihapus." };
}
