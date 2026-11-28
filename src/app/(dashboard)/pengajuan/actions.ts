"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { skemaId, skemaUbahPengajuan, validasiForm, type StateForm } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { setPesanKilat } from "@/server/pesan-kilat";
import { hapusFile } from "@/server/storage";
import { bolehDihapus } from "@/lib/aturan-pengajuan";

export async function ubahPengajuan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengajuan:ubah");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaUbahPengajuan, data);
  if (!hasil.ok) return hasil.state;
  const { id, nama, nim, pembimbing } = hasil.data;

  const sekarang = await prisma.pengajuan.findUnique({ where: { id }, select: { keputusan: { select: { keputusan: true } } } });
  if (!sekarang) return { status: "gagal", pesan: "Pengajuan tidak ditemukan." };
  if (sekarang.keputusan?.keputusan === "DISETUJUI") {
    return { status: "gagal", pesan: "Pengajuan yang sudah disetujui dikunci dan tidak dapat diubah." };
  }

  // Syarat "belum disetujui" diulang di WHERE agar tidak lolos jika keputusan berubah di antara dua query.
  const { count } = await prisma.pengajuan.updateMany({
    where: { id, NOT: { keputusan: { is: { keputusan: "DISETUJUI" } } } },
    data: { namaMahasiswa: nama, nim, pembimbing },
  });
  if (!count) return { status: "gagal", pesan: "Pengajuan yang sudah disetujui dikunci dan tidak dapat diubah." };
  refresh();
  return { status: "berhasil", pesan: "Data pengajuan diperbarui." };
}

export async function hapusPengajuan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengajuan:hapus");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaId, data);
  if (!hasil.ok) return { status: "gagal", pesan: "Data tidak valid." };

  const pengajuan = await prisma.pengajuan.findUnique({
    where: { id: hasil.data.id },
    select: { pathFile: true, namaMahasiswa: true, keputusan: { select: { id: true } }, riwayatVersi: { select: { pathFile: true } } },
  });
  if (!pengajuan) return { status: "gagal", pesan: "Pengajuan sudah tidak ada." };
  // Pengajuan yang sudah punya keputusan (termasuk keputusan di versi lama) adalah arsip resmi.
  if (!bolehDihapus(pengajuan)) {
    return { status: "gagal", pesan: "Pengajuan yang sudah memiliki keputusan Kaprodi adalah arsip resmi dan tidak dapat dihapus." };
  }

  // Skor, bagian dokumen, dan keputusan ikut terhapus (onDelete: Cascade).
  const { count } = await prisma.pengajuan.deleteMany({
    where: { id: hasil.data.id, keputusan: { is: null }, riwayatVersi: { none: {} } },
  });
  if (!count) return { status: "gagal", pesan: "Pengajuan baru saja diputuskan sehingga tidak dapat dihapus." };
  // File contoh di folder samples/ tidak ikut dihapus.
  if (pengajuan.pathFile.startsWith("storage/")) await hapusFile(pengajuan.pathFile);

  const pesan = `Pengajuan ${pengajuan.namaMahasiswa} dihapus.`;
  if (data.get("kembali") === "1") {
    await setPesanKilat(pesan);
    redirect("/pengajuan");
  }
  refresh();
  return { status: "berhasil", pesan };
}
