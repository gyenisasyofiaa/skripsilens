"use server";

import { refresh } from "next/cache";
import type { JenisKeputusan } from "@/generated/prisma/enums";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { hitungChecklistSyarat } from "@/server/syarat";

const JENIS_KEPUTUSAN: JenisKeputusan[] = ["DISETUJUI", "REVISI", "DITOLAK"];
const MAKS_PANJANG_CATATAN = 1000;

export type StateKeputusan = {
  status: "awal" | "berhasil" | "gagal";
  pesan?: string;
  galat?: { keputusan?: string; catatan?: string };
  nilai?: { keputusan: string; catatan: string };
};

export async function simpanKeputusan(
  pengajuanId: string,
  _sebelumnya: StateKeputusan,
  data: FormData,
): Promise<StateKeputusan> {
  const akses = await periksaIzin("keputusan:tetapkan");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const keputusan = data.get("keputusan");
  const catatanMentah = data.get("catatan");
  const catatan = typeof catatanMentah === "string" ? catatanMentah.trim() : "";

  const galat: StateKeputusan["galat"] = {};
  if (typeof keputusan !== "string" || !JENIS_KEPUTUSAN.includes(keputusan as JenisKeputusan)) {
    galat.keputusan = "Pilih salah satu keputusan.";
  }
  if (catatan.length > MAKS_PANJANG_CATATAN) {
    galat.catatan = `Catatan maksimal ${MAKS_PANJANG_CATATAN} karakter.`;
  } else if ((keputusan === "REVISI" || keputusan === "DITOLAK") && catatan.length === 0) {
    galat.catatan = "Tulis alasan agar mahasiswa tahu apa yang perlu diperbaiki.";
  }
  if (galat.keputusan || galat.catatan) {
    return { status: "gagal", galat, nilai: { keputusan: String(keputusan ?? ""), catatan } };
  }

  const jenis = keputusan as JenisKeputusan;
  const nilai = { keputusan: jenis, catatan };

  try {
    const pengajuan = await prisma.pengajuan.findUnique({
      where: { id: pengajuanId },
      select: { statusAnalisis: true },
    });
    if (!pengajuan) {
      return { status: "gagal", pesan: "Pengajuan tidak ditemukan.", nilai };
    }
    if (pengajuan.statusAnalisis !== "SELESAI") {
      return { status: "gagal", pesan: "Keputusan baru dapat disimpan setelah analisis selesai.", nilai };
    }
    if (jenis === "DISETUJUI") {
      const checklist = await hitungChecklistSyarat(pengajuanId);
      if (!checklist.pengaturan) {
        return {
          status: "gagal",
          pesan: "Belum ada periode syarat yang aktif. Atur dulu di halaman Pengaturan Syarat.",
          nilai,
        };
      }
      const kurang = checklist.butir.filter((b) => !b.terpenuhi).map((b) => b.label);
      if (kurang.length > 0) {
        return {
          status: "gagal",
          pesan: `Belum dapat disetujui karena syarat akademik belum lengkap: ${kurang.join("; ")}.`,
          nilai,
        };
      }
    }

    await prisma.keputusan.upsert({
      where: { pengajuanId },
      create: { pengajuanId, keputusan: jenis, catatan: catatan || null, diputuskanOlehId: akses.pengguna.id },
      update: {
        keputusan: jenis,
        catatan: catatan || null,
        diputuskanPada: new Date(),
        diputuskanOlehId: akses.pengguna.id,
      },
    });
  } catch (error) {
    console.error(`Gagal menyimpan keputusan untuk ${pengajuanId}:`, error);
    return { status: "gagal", pesan: "Keputusan gagal disimpan. Coba lagi.", nilai };
  }

  refresh();
  return { status: "berhasil", pesan: "Keputusan tersimpan." };
}

export async function simpanKoreksiSyarat(pengajuanId: string, data: FormData) {
  const akses = await periksaIzin("syarat:koreksi");
  if (!akses.ok) return;
  const kode = data.get("kode");
  const nilai = data.get("nilai");
  if (typeof kode !== "string" || kode.length === 0 || kode.length > 200) return;

  if (nilai === "ikuti-data") {
    await prisma.koreksiSyarat.deleteMany({ where: { pengajuanId, kode } });
  } else if (nilai === "ya" || nilai === "tidak") {
    await prisma.koreksiSyarat.upsert({
      where: { pengajuanId_kode: { pengajuanId, kode } },
      create: { pengajuanId, kode, terpenuhi: nilai === "ya" },
      update: { terpenuhi: nilai === "ya" },
    });
  }
  refresh();
}
