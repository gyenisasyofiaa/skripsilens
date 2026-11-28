"use server";

import { refresh } from "next/cache";
import { csvKeObjek } from "@/lib/csv";
import { normalisasiJudul } from "@/lib/rubrik-prodi";
import { prisma } from "@/server/db/client";
import { bacaBerkasCsv } from "@/server/impor/berkas";
import type { StateImpor } from "@/types/impor";

async function judulYangSudahAda() {
  const semua = await prisma.judulTerdahulu.findMany({ select: { judul: true } });
  return new Set(semua.map((j) => normalisasiJudul(j.judul)));
}

function bacaTahun(nilai: unknown) {
  const n = Number(nilai);
  return typeof nilai === "string" && nilai.trim() && Number.isInteger(n) && n >= 1990 && n <= 2100 ? n : null;
}

export async function tambahJudulTerdahulu(_s: StateImpor, data: FormData): Promise<StateImpor> {
  const judul = String(data.get("judul") ?? "").replace(/\s+/g, " ").trim();
  if (judul.length < 10) return { status: "gagal", pesan: "Judul minimal 10 karakter." };
  if ((await judulYangSudahAda()).has(normalisasiJudul(judul))) {
    return { status: "gagal", pesan: "Judul ini sudah ada di daftar." };
  }

  await prisma.judulTerdahulu.create({
    data: {
      judul,
      peminatan: String(data.get("peminatan") ?? "").trim() || null,
      status: String(data.get("status") ?? "").trim() || null,
      tahun: bacaTahun(data.get("tahun")),
    },
  });
  refresh();
  return { status: "berhasil", pesan: "Judul ditambahkan." };
}

export async function imporJudulTerdahulu(_s: StateImpor, data: FormData): Promise<StateImpor> {
  const teks = await bacaBerkasCsv(data);
  if (typeof teks !== "string") return teks;

  const { kolom, baris } = csvKeObjek(teks);
  if (!kolom.includes("judul")) return { status: "gagal", pesan: "Kolom wajib `judul` tidak ditemukan." };

  const sudahAda = await judulYangSudahAda();
  const baru = [];
  for (const b of baris) {
    const judul = b.judul.replace(/\s+/g, " ").trim();
    const kunci = normalisasiJudul(judul);
    if (judul.length < 10 || sudahAda.has(kunci)) continue;
    sudahAda.add(kunci);
    baru.push({
      judul,
      peminatan: b.peminatan?.trim() || null,
      status: b.status?.trim() || null,
      nama: b.nama?.trim() || null,
      nomorBp: b.nomor_bp?.trim() || null,
      tahun: bacaTahun(b.tahun),
    });
  }

  if (baru.length > 0) await prisma.judulTerdahulu.createMany({ data: baru });
  refresh();
  return {
    status: "berhasil",
    pesan: `${baru.length} judul baru ditambahkan (${baris.length - baru.length} dilewati karena kosong atau sudah ada).`,
  };
}

export async function hapusJudulTerdahulu(data: FormData) {
  const id = data.get("id");
  if (typeof id !== "string" || !id) return;
  await prisma.judulTerdahulu.deleteMany({ where: { id } });
  refresh();
}

export async function hapusSemuaJudulTerdahulu() {
  await prisma.judulTerdahulu.deleteMany();
  refresh();
}
