import { NextResponse } from "next/server";
import { rapikanParam } from "@/lib/daftar";
import { LABEL_KEPUTUSAN, LABEL_REKOMENDASI_AKHIR, LABEL_STATUS_ANALISIS, formatTanggalPendek } from "@/lib/label";
import { LABEL_SINKRON } from "@/lib/rekomendasi-akhir";
import { periksaIzin } from "@/server/auth/sesi";
import { ambilDaftarPengajuan, type BarisPengajuan } from "@/server/daftar/pengajuan";
import { ambilDaftarAkademik, ambilDaftarJudul, labelPeriode } from "@/server/daftar/referensi";
import { prisma } from "@/server/db/client";
import { kolomNomor, responsEkspor, type KolomEkspor } from "@/server/ekspor";

const KOLOM_PENGAJUAN: KolomEkspor<BarisPengajuan>[] = [
  kolomNomor(),
  { judul: "Tanggal diajukan", nilai: (b) => formatTanggalPendek.format(b.dibuatPada), lebar: 16 },
  { judul: "Nama mahasiswa", nilai: (b) => b.namaMahasiswa, lebar: 26 },
  { judul: "NIM", nilai: (b) => b.nim, lebar: 14 },
  { judul: "Judul", nilai: (b) => b.judul, lebar: 70 },
  { judul: "Pengajuan ke-", nilai: (b) => b.putaran, lebar: 10 },
  { judul: "Judul ke-", nilai: (b) => b.urutan, lebar: 8 },
  { judul: "Riwayat (pengajuan lama)", nilai: (b) => (b.arsip ? "Ya" : "Tidak"), lebar: 12 },
  { judul: "Calon pembimbing", nilai: (b) => b.pembimbing, lebar: 24 },
  { judul: "Status analisis", nilai: (b) => LABEL_STATUS_ANALISIS[b.statusAnalisis].label, lebar: 18 },
  { judul: "Skor sinkron judul-isi", nilai: (b) => b.skorTotal, lebar: 12 },
  { judul: "Sinkron judul-isi", nilai: (b) => (b.rekomendasi ? LABEL_SINKRON[b.rekomendasi].label : null), lebar: 18 },
  { judul: "Rekomendasi akhir", nilai: (b) => (b.rekomendasiAkhir ? LABEL_REKOMENDASI_AKHIR[b.rekomendasiAkhir] : null), lebar: 18 },
  { judul: "Sudah pernah diteliti", nilai: (b) => (b.duplikat ? "Ya" : "Tidak"), lebar: 12 },
  { judul: "Keputusan Kaprodi", nilai: (b) => LABEL_KEPUTUSAN[b.keputusan].label, lebar: 18 },
  { judul: "Catatan keputusan", nilai: (b) => b.catatanKeputusan, lebar: 50 },
];

export async function GET(request: Request, { params }: RouteContext<"/api/ekspor/[jenis]">) {
  const { jenis } = await params;
  const url = new URL(request.url);
  const p = rapikanParam(Object.fromEntries(url.searchParams));
  const format = p.format === "csv" ? "csv" : "xlsx";

  if (jenis === "pengajuan") {
    const akses = await periksaIzin("pengajuan:lihat");
    if (!akses.ok) return NextResponse.json({ pesan: akses.pesan }, { status: akses.status });
    const { daftar } = await ambilDaftarPengajuan(p, { semua: true });
    return responsEkspor({ kolom: KOLOM_PENGAJUAN, baris: daftar, format, namaFile: "pengajuan-judul", namaSheet: "Pengajuan" });
  }

  if (jenis === "judul-terdahulu") {
    const akses = await periksaIzin("judul:kelola");
    if (!akses.ok) return NextResponse.json({ pesan: akses.pesan }, { status: akses.status });
    const { daftar } = await ambilDaftarJudul(p, { semua: true });
    // Kolom sama dengan templat impor (kolom "no" diabaikan saat impor), sehingga file ini bisa diimpor ulang.
    return responsEkspor({
      kolom: [
        kolomNomor("no"),
        { judul: "judul", nilai: (b) => b.judul, lebar: 80 },
        { judul: "peminatan", nilai: (b) => b.peminatan, lebar: 28 },
        { judul: "status", nilai: (b) => b.status, lebar: 14 },
        { judul: "tahun", nilai: (b) => b.tahun, lebar: 8 },
      ],
      baris: daftar,
      format,
      namaFile: "judul-terdahulu",
      namaSheet: "Judul Terdahulu",
    });
  }

  if (jenis === "data-akademik") {
    const akses = await periksaIzin("data-akademik:kelola");
    if (!akses.ok) return NextResponse.json({ pesan: akses.pesan }, { status: akses.status });
    const periode = await prisma.pengaturanSyarat.findFirst({
      where: p.periode ? { id: p.periode } : { aktif: true },
      select: { id: true, tahunAjaran: true, semester: true },
    });
    if (!periode) return NextResponse.json({ pesan: "Periode tidak ditemukan." }, { status: 404 });
    const { daftar } = await ambilDaftarAkademik(periode.id, p, { semua: true });
    return responsEkspor({
      kolom: [
        kolomNomor("no"),
        { judul: "nomor_bp", nilai: (b) => b.nomorBp, lebar: 14 },
        { judul: "nama", nilai: (b) => b.nama, lebar: 26 },
        { judul: "sks_total", nilai: (b) => b.sksTotal, lebar: 10 },
        { judul: "sks_peminatan", nilai: (b) => b.sksPeminatan, lebar: 13 },
        { judul: "lulus_kp", nilai: (b) => (b.lulusKp ? "ya" : "tidak"), lebar: 9 },
        { judul: "krs_skripsi", nilai: (b) => (b.krsSkripsi ? "ya" : "tidak"), lebar: 11 },
        { judul: "mk_lulus", nilai: (b) => b.mataKuliahLulus.join("|"), lebar: 60 },
      ],
      baris: daftar,
      format,
      namaFile: `data-akademik-${labelPeriode(periode).replace(/[^\w]+/g, "-").toLowerCase()}`,
      namaSheet: "Data Akademik",
    });
  }

  return NextResponse.json({ pesan: "Jenis ekspor tidak dikenal." }, { status: 404 });
}
