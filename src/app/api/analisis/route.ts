import { NextResponse, after } from "next/server";
import { prisma } from "@/server/db/client";
import { ekstrakTeksPdf } from "@/server/parsing/extract-text";
import { segmentasiBab1 } from "@/server/parsing/segment";
import { jalankanPenilaian } from "@/server/penilaian";
import { ambilPengaturanAktif } from "@/server/syarat";
import { BerkasTidakValidError, hapusFile, simpanPdf } from "@/server/storage";

export const maxDuration = 300;

const MAKS_PANJANG_NAMA = 100;
const MAKS_PANJANG_JUDUL = 300;

function ambilTeks(data: FormData, kunci: string) {
  const nilai = data.get(kunci);
  return typeof nilai === "string" ? nilai.trim() : "";
}

function balasGalat(pesan: string, status: number) {
  return NextResponse.json({ pesan }, { status });
}

export async function POST(request: Request) {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return balasGalat("Data form tidak dapat dibaca.", 400);
  }

  const namaMahasiswa = ambilTeks(data, "nama");
  const nim = ambilTeks(data, "nim");
  const judul = ambilTeks(data, "judul");
  const pembimbing = ambilTeks(data, "pembimbing");
  const berkas = data.get("berkas");

  if (namaMahasiswa.length < 3 || namaMahasiswa.length > MAKS_PANJANG_NAMA) {
    return balasGalat("Nama mahasiswa harus 3 sampai 100 karakter.", 400);
  }
  if (!/^\d{5,15}$/.test(nim)) {
    return balasGalat("NIM hanya berisi angka, 5 sampai 15 digit.", 400);
  }
  if (judul.length < 10 || judul.length > MAKS_PANJANG_JUDUL) {
    return balasGalat("Judul harus 10 sampai 300 karakter.", 400);
  }
  if (pembimbing.length > MAKS_PANJANG_NAMA) {
    return balasGalat("Nama pembimbing maksimal 100 karakter.", 400);
  }
  if (!(berkas instanceof File)) {
    return balasGalat("Dokumen Bab 1 wajib diunggah.", 400);
  }
  if (!berkas.name.toLowerCase().endsWith(".pdf")) {
    return balasGalat("Format file harus PDF.", 400);
  }

  let pathFile: string | null = null;

  try {
    const tersimpan = await simpanPdf(berkas);
    pathFile = tersimpan.pathFile;

    const { teks } = await ekstrakTeksPdf(tersimpan.buffer);
    const { bagian, cakupan } = segmentasiBab1(teks);
    const pengaturan = await ambilPengaturanAktif();

    const pengajuan = await prisma.pengajuan.create({
      data: {
        namaMahasiswa,
        nim,
        judul,
        pembimbing: pembimbing || null,
        namaFile: berkas.name,
        pathFile,
        teksDokumen: teks,
        cakupan,
        pengaturanId: pengaturan?.id ?? null,
        bagianDokumen: { create: bagian },
        ...(cakupan === null
          ? { statusAnalisis: "SELESAI", skorTotal: 0, rekomendasi: "DITOLAK" }
          : { statusAnalisis: "MENUNGGU" }),
      },
      select: { id: true },
    });

    if (cakupan !== null) {
      after(() => jalankanPenilaian(pengajuan.id));
    }

    return NextResponse.json({ id: pengajuan.id }, { status: 201 });
  } catch (error) {
    if (pathFile) await hapusFile(pathFile);

    if (error instanceof BerkasTidakValidError) {
      return balasGalat(error.message, 400);
    }

    console.error("Gagal memproses pengajuan:", error);
    return balasGalat("Terjadi kesalahan di server. Coba lagi beberapa saat lagi.", 500);
  }
}