import { NextResponse, after } from "next/server";
import { skemaPengajuanBaru } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { ekstrakTeksPdf } from "@/server/parsing/extract-text";
import { segmentasiBab1 } from "@/server/parsing/segment";
import { jalankanPenilaian } from "@/server/penilaian";
import { ambilPengaturanAktif } from "@/server/syarat";
import { BerkasTidakValidError, hapusFile, simpanPdf } from "@/server/storage";

export const maxDuration = 300;

function balasGalat(pesan: string, status: number) {
  return NextResponse.json({ pesan }, { status });
}

export async function POST(request: Request) {
  const akses = await periksaIzin("pengajuan:buat");
  if (!akses.ok) return balasGalat(akses.pesan, akses.status);

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return balasGalat("Data form tidak dapat dibaca.", 400);
  }

  const teks = (kunci: string) => {
    const nilai = data.get(kunci);
    return typeof nilai === "string" ? nilai : "";
  };
  const isian = skemaPengajuanBaru.safeParse({
    nama: teks("nama"),
    nim: teks("nim"),
    judul: teks("judul"),
    pembimbing: teks("pembimbing"),
  });
  if (!isian.success) {
    return balasGalat(isian.error.issues[0]?.message ?? "Isian tidak valid.", 400);
  }
  const { nama: namaMahasiswa, nim, judul, pembimbing } = isian.data;
  const berkas = data.get("berkas");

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
        pembimbing,
        namaFile: berkas.name.slice(0, 200),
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