import { NextResponse } from "next/server";
import { cocokkanBerkasBab1, type CaraCocokBab1, type HasilUnggahBab1 } from "@/lib/cocok-bab1";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { ekstrakTeksPdf } from "@/server/parsing/extract-text";
import { BerkasTidakValidError, bacaPdf } from "@/server/storage";

export const maxDuration = 60;

function balas(hasil: HasilUnggahBab1, status = 200) {
  return NextResponse.json(hasil, { status });
}

/**
 * Unggah satu PDF Bab 1 skripsi terdahulu. Hanya teksnya yang disimpan (untuk cek kemiripan isi).
 * Dengan `id`, Bab 1 dipasang ke judul itu. Tanpa `id` (unggah massal), judulnya dicari dari
 * NO BP atau nama di nama berkas, atau dari judul yang tertulis di halaman awal PDF.
 */
export async function POST(request: Request) {
  const akses = await periksaIzin("judul:kelola");
  if (!akses.ok) return balas({ status: "gagal", pesan: akses.pesan }, akses.status);

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return balas({ status: "gagal", pesan: "Data form tidak dapat dibaca." }, 400);
  }

  const berkas = data.get("berkas");
  if (!(berkas instanceof File) || berkas.size === 0) return balas({ status: "gagal", pesan: "Pilih file PDF Bab 1." }, 400);
  if (!berkas.name.toLowerCase().endsWith(".pdf")) return balas({ status: "gagal", pesan: "Berkas harus PDF." }, 400);
  const idMentah = data.get("id");
  const id = typeof idMentah === "string" && /^[0-9a-f-]{36}$/i.test(idMentah) ? idMentah : null;

  let teks: string;
  try {
    ({ teks } = await ekstrakTeksPdf(await bacaPdf(berkas)));
  } catch (error) {
    if (error instanceof BerkasTidakValidError) return balas({ status: "gagal", pesan: error.message }, 400);
    throw error;
  }

  let tujuan: { id: string; cara: CaraCocokBab1 } | null = null;
  if (id) {
    tujuan = { id, cara: "PILIHAN" };
  } else {
    const kandidat = await prisma.judulTerdahulu.findMany({ select: { id: true, judul: true, nomorBp: true, nama: true } });
    tujuan = cocokkanBerkasBab1(berkas.name, teks, kandidat);
    if (!tujuan) {
      return balas({
        status: "gagal",
        pesan: "Judul pasangannya tidak ditemukan. Unggah lewat tombol Bab 1 di baris judulnya.",
      });
    }
  }

  const lama = await prisma.judulTerdahulu.findUnique({ where: { id: tujuan.id }, select: { judul: true, teksBab1: true } });
  if (!lama) return balas({ status: "gagal", pesan: "Judul tidak ditemukan." }, 404);

  await prisma.judulTerdahulu.update({
    where: { id: tujuan.id },
    data: { teksBab1: teks, namaFileBab1: berkas.name.slice(0, 200), bab1DiunggahPada: new Date() },
  });
  return balas({ status: "tersimpan", id: tujuan.id, judul: lama.judul, cara: tujuan.cara, diganti: lama.teksBab1 !== null });
}
