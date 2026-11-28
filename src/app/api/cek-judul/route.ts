import { NextResponse } from "next/server";
import { cekDuplikasi } from "@/lib/rubrik-prodi";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { ambilPeminatanAktif } from "@/server/syarat";
import { ambilJudulPembanding } from "@/server/syarat/judul";

/** Cek cepat judul terhadap judul terdahulu, dipakai form Analisis Baru sebelum PDF diunggah. */
export async function GET(request: Request) {
  const akses = await periksaIzin("pengajuan:lihat");
  if (!akses.ok) return NextResponse.json({ pesan: akses.pesan }, { status: akses.status });

  const judul = new URL(request.url).searchParams.get("judul")?.trim() ?? "";
  if (judul.length < 15 || judul.length > 300) {
    return NextResponse.json({ hasil: [], jumlahRepository: 0 });
  }
  const [pembanding, peminatan, jumlahRepository] = await Promise.all([
    ambilJudulPembanding(),
    ambilPeminatanAktif(),
    prisma.judulTerdahulu.count(),
  ]);
  return NextResponse.json({ hasil: cekDuplikasi(judul, pembanding, peminatan), jumlahRepository });
}
