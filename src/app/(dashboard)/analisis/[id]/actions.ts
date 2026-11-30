"use server";

import { refresh } from "next/cache";
import type { JenisKeputusan } from "@/generated/prisma/enums";
import { periksaIzin } from "@/server/auth/sesi";
import { jalankanInferensi, jalankanInferensiBanyak } from "@/server/pakar";
import { prisma } from "@/server/db/client";
import { perbaruiStatusAjuan } from "@/server/ajuan";
import { hitungChecklistSyarat } from "@/server/syarat";
import { LABEL_KEPUTUSAN } from "@/lib/label";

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
  let judulDiputuskan: { urutan: number; namaMahasiswa: string };

  try {
    const pengajuan = await prisma.pengajuan.findUnique({
      where: { id: pengajuanId },
      select: { statusAnalisis: true, arsip: true, ajuanId: true, urutan: true, namaMahasiswa: true },
    });
    if (!pengajuan) {
      return { status: "gagal", pesan: "Judul tidak ditemukan.", nilai };
    }
    judulDiputuskan = pengajuan;
    if (pengajuan.arsip) {
      return { status: "gagal", pesan: "Judul ini berasal dari pengajuan sebelumnya (riwayat) dan tidak dapat diputuskan lagi.", nilai };
    }
    if (pengajuan.statusAnalisis !== "SELESAI") {
      return { status: "gagal", pesan: "Keputusan baru dapat disimpan setelah analisis selesai.", nilai };
    }
    if (jenis === "DISETUJUI") {
      // Hanya satu judul per pengajuan yang boleh disetujui.
      const lain = await prisma.pengajuan.findFirst({
        where: { ajuanId: pengajuan.ajuanId, arsip: false, id: { not: pengajuanId }, keputusan: { is: { keputusan: "DISETUJUI" } } },
        select: { urutan: true },
      });
      if (lain) {
        return { status: "gagal", pesan: `Judul ${lain.urutan} sudah disetujui. Hanya satu judul per pengajuan yang dapat disetujui.`, nilai };
      }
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

    await prisma.$transaction(async (tx) => {
      const isi = { keputusan: jenis, catatan: catatan || null, diputuskanOlehId: akses.pengguna.id };
      await tx.keputusan.upsert({
        where: { pengajuanId },
        create: { pengajuanId, ...isi },
        update: { ...isi, diputuskanPada: new Date() },
      });
      await perbaruiStatusAjuan(pengajuan.ajuanId, tx);
    });
  } catch (error) {
    console.error(`Gagal menyimpan keputusan untuk ${pengajuanId}:`, error);
    return { status: "gagal", pesan: "Keputusan gagal disimpan. Coba lagi.", nilai };
  }

  // Formulir menampilkan konfirmasi di tengah layar lalu kembali ke Beranda.
  refresh();
  return {
    status: "berhasil",
    pesan: `Keputusan "${LABEL_KEPUTUSAN[jenis].label}" untuk Judul ${judulDiputuskan.urutan} (${judulDiputuskan.namaMahasiswa}) tersimpan.`,
  };
}

export async function simpanKoreksiSyarat(pengajuanId: string, data: FormData) {
  const akses = await periksaIzin("syarat:koreksi");
  if (!akses.ok) return;
  const kode = data.get("kode");
  const nilai = data.get("nilai");
  if (typeof kode !== "string" || kode.length === 0 || kode.length > 200) return;

  const judul = await prisma.pengajuan.findUnique({ where: { id: pengajuanId }, select: { ajuanId: true } });
  if (!judul) return;
  // Koreksi berlaku untuk semua judul dalam pengajuan yang sama (lihat hitungChecklistSyarat).
  const sejenis = { kode, pengajuan: { ajuanId: judul.ajuanId } };
  if (nilai === "ikuti-data") {
    await prisma.koreksiSyarat.deleteMany({ where: sejenis });
  } else if (nilai === "ya" || nilai === "tidak") {
    await prisma.$transaction([
      prisma.koreksiSyarat.deleteMany({ where: { ...sejenis, pengajuanId: { not: pengajuanId } } }),
      prisma.koreksiSyarat.upsert({
        where: { pengajuanId_kode: { pengajuanId, kode } },
        create: { pengajuanId, kode, terpenuhi: nilai === "ya" },
        update: { terpenuhi: nilai === "ya" },
      }),
    ]);
  }
  // Koreksi syarat mengubah fakta F7/F13 semua judul dalam pengajuan ini; langsung dihitung ulang
  // supaya rekomendasi di halaman ikut berubah.
  await jalankanInferensiBanyak({ ajuanId: judul.ajuanId, arsip: false });
  refresh();
}

/** Menghapus semua koreksi manual syarat untuk pengajuan ini, sehingga semua butir mengikuti data impor. */
export async function ikutiDataSemuaSyarat(pengajuanId: string) {
  const akses = await periksaIzin("syarat:koreksi");
  if (!akses.ok) return;
  const judul = await prisma.pengajuan.findUnique({ where: { id: pengajuanId }, select: { ajuanId: true } });
  if (!judul) return;
  await prisma.koreksiSyarat.deleteMany({ where: { pengajuan: { ajuanId: judul.ajuanId } } });
  await jalankanInferensiBanyak({ ajuanId: judul.ajuanId, arsip: false });
  refresh();
}

/** Menjalankan ulang sistem pakar untuk satu judul, misal setelah basis aturan atau data acuan berubah. */
export async function jalankanUlangInferensi(pengajuanId: string) {
  const akses = await periksaIzin("pengajuan:ubah");
  if (!akses.ok) return;
  const judul = await prisma.pengajuan.findUnique({ where: { id: pengajuanId }, select: { arsip: true } });
  // Judul riwayat tetap memakai hasil saat diputuskan.
  if (!judul || judul.arsip) return;
  await jalankanInferensi(pengajuanId);
  refresh();
}
