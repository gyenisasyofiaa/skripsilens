"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { skemaId, skemaUbahPengajuan, validasiForm, type StateForm } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { setPesanKilat } from "@/server/pesan-kilat";
import { hapusFile } from "@/server/storage";

export async function ubahPengajuan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengajuan:ubah");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaUbahPengajuan, data);
  if (!hasil.ok) return hasil.state;
  const { id, nama, nim, pembimbing } = hasil.data;

  const { count } = await prisma.pengajuan.updateMany({
    where: { id },
    data: { namaMahasiswa: nama, nim, pembimbing },
  });
  if (!count) return { status: "gagal", pesan: "Pengajuan tidak ditemukan." };
  refresh();
  return { status: "berhasil", pesan: "Data pengajuan diperbarui." };
}

export async function hapusPengajuan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengajuan:hapus");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaId, data);
  if (!hasil.ok) return { status: "gagal", pesan: "Data tidak valid." };

  const pengajuan = await prisma.pengajuan.findUnique({ where: { id: hasil.data.id }, select: { pathFile: true, namaMahasiswa: true } });
  if (!pengajuan) return { status: "gagal", pesan: "Pengajuan sudah tidak ada." };

  // Skor, bagian dokumen, dan keputusan ikut terhapus (onDelete: Cascade).
  await prisma.pengajuan.delete({ where: { id: hasil.data.id } });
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
