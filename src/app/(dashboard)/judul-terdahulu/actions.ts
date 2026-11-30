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
import { SinkronGagalError, rencanakanSinkron, terapkanSinkron } from "@/server/judul/sinkron";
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

export type StateSinkron = {
  status: "awal" | "berhasil" | "gagal";
  pesan?: string;
  /** Diisi saat memeriksa (belum menyimpan). */
  pratinjau?: {
    total: number;
    baru: number;
    ubah: number;
    tetap: number;
    dariKataKunci: number;
    perPeminatan: [string, number][];
    perStatus: [string, number][];
    contohBaru: string[];
    contohUbah: { judul: string; ringkas: string[] }[];
  };
};

/** Langkah 1: ambil repository prodi dan tampilkan apa yang akan berubah, tanpa menyimpan. */
export async function periksaSinkron(): Promise<StateSinkron> {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  try {
    const r = await rencanakanSinkron();
    const urut = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]);
    return {
      status: "berhasil",
      pratinjau: {
        total: r.total,
        baru: r.baru.length,
        ubah: r.ubah.length,
        tetap: r.tetap,
        dariKataKunci: r.dariKataKunci,
        perPeminatan: urut(r.perPeminatan),
        perStatus: urut(r.perStatus),
        contohBaru: r.baru.slice(0, 10).map((b) => b.judul),
        contohUbah: r.ubah.slice(0, 10).map((u) => ({ judul: u.judul, ringkas: u.ringkas })),
      },
    };
  } catch (error) {
    if (error instanceof SinkronGagalError) return { status: "gagal", pesan: error.message };
    throw error;
  }
}

/** Langkah 2: ambil ulang (supaya data terbaru) lalu simpan. Tidak ada judul yang dihapus. */
export async function terapkanSinkronRepository(): Promise<StateSinkron> {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  try {
    const { ditambah, diperbarui } = await terapkanSinkron(await rencanakanSinkron());
    if (ditambah + diperbarui > 0) perbaruiInferensiNanti();
    refresh();
    return {
      status: "berhasil",
      pesan:
        ditambah + diperbarui > 0
          ? `${ditambah} judul baru ditambahkan, ${diperbarui} judul diperbarui.`
          : "Sudah sama dengan repository, tidak ada perubahan.",
    };
  } catch (error) {
    if (error instanceof SinkronGagalError) return { status: "gagal", pesan: error.message };
    throw error;
  }
}
