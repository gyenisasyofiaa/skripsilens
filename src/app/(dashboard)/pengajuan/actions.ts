"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { bolehDihapus, bolehDiubah } from "@/lib/aturan-pengajuan";
import { skemaId, skemaUbahPengajuan, validasiForm, type StateForm } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { jalankanInferensiBanyak } from "@/server/pakar";
import { perbaruiInferensiNanti } from "@/server/pakar/jadwal";
import { prisma } from "@/server/db/client";
import { setPesanKilat } from "@/server/pesan-kilat";
import { hapusFile } from "@/server/storage";

/** Ubah identitas pengajuan (nama, NIM, pembimbing). Ikut diperbarui di semua judulnya. */
export async function ubahPengajuan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengajuan:ubah");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaUbahPengajuan, data);
  if (!hasil.ok) return hasil.state;
  const { id, nama, nim, pembimbing } = hasil.data;

  const ajuan = await prisma.ajuan.findUnique({ where: { id }, select: { status: true } });
  if (!ajuan) return { status: "gagal", pesan: "Pengajuan tidak ditemukan." };
  if (!bolehDiubah(ajuan.status)) {
    return { status: "gagal", pesan: "Pengajuan yang sudah disetujui dikunci dan tidak dapat diubah." };
  }

  const isi = { namaMahasiswa: nama, nim, pembimbing };
  // Syarat "belum disetujui" diulang di WHERE agar tidak lolos jika status berubah di antara dua query.
  const [{ count }] = await prisma.$transaction([
    prisma.ajuan.updateMany({ where: { id, OR: [{ status: null }, { status: { not: "DISETUJUI" } }] }, data: isi }),
    prisma.pengajuan.updateMany({ where: { ajuanId: id }, data: isi }),
  ]);
  if (!count) return { status: "gagal", pesan: "Pengajuan yang sudah disetujui dikunci dan tidak dapat diubah." };
  // Nomor BP yang berubah mengubah fakta syarat akademik (F7/F13).
  await jalankanInferensiBanyak({ ajuanId: id, arsip: false });
  refresh();
  return { status: "berhasil", pesan: "Data pengajuan diperbarui." };
}

/** Hapus pengajuan salah input (Admin saja, dan hanya jika belum ada keputusan di judul mana pun). */
export async function hapusPengajuan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengajuan:hapus");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaId, data);
  if (!hasil.ok) return { status: "gagal", pesan: "Data tidak valid." };
  const id = hasil.data.id;

  const ajuan = await prisma.ajuan.findUnique({
    where: { id },
    select: { namaMahasiswa: true, judul: { select: { pathFile: true, keputusan: { select: { id: true } } } } },
  });
  if (!ajuan) return { status: "gagal", pesan: "Pengajuan sudah tidak ada." };
  // Pengajuan yang sudah punya keputusan (termasuk di pengajuan sebelumnya) adalah arsip resmi.
  if (!bolehDihapus(ajuan.judul.some((j) => j.keputusan))) {
    return { status: "gagal", pesan: "Pengajuan yang sudah memiliki keputusan Kaprodi adalah arsip resmi dan tidak dapat dihapus." };
  }

  // Judul, skor, bagian dokumen ikut terhapus (onDelete: Cascade).
  const { count } = await prisma.ajuan.deleteMany({
    where: { id, judul: { none: { keputusan: { isNot: null } } } },
  });
  if (!count) return { status: "gagal", pesan: "Pengajuan baru saja diputuskan sehingga tidak dapat dihapus." };
  // File contoh di folder samples/ tidak ikut dihapus.
  await Promise.all(ajuan.judul.filter((j) => j.pathFile.startsWith("storage/")).map((j) => hapusFile(j.pathFile)));

  // Judul yang dihapus tidak lagi menjadi pembanding duplikasi judul lain.
  perbaruiInferensiNanti();
  const pesan = `Pengajuan ${ajuan.namaMahasiswa} dihapus.`;
  if (data.get("kembali") === "1") {
    await setPesanKilat(pesan);
    redirect("/pengajuan");
  }
  refresh();
  return { status: "berhasil", pesan };
}
