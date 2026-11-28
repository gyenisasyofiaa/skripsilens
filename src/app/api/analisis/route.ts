import { NextResponse, after } from "next/server";
import { skemaIdentitasPengajuan } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { ambilBatasPengajuan, bacaSlotJudul, dataJudulBaru, siapkanJudul } from "@/server/ajuan";
import { jalankanPenilaian } from "@/server/penilaian";
import { perbaruiInferensiNanti } from "@/server/pakar/jadwal";
import { BerkasTidakValidError, hapusFile } from "@/server/storage";

export const maxDuration = 300;

function balasGalat(pesan: string, status: number) {
  return NextResponse.json({ pesan }, { status });
}

/** Pengajuan baru: identitas mahasiswa + 1–3 judul, masing-masing dengan PDF Bab 1 sendiri. */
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
  const isian = skemaIdentitasPengajuan.safeParse({ nama: teks("nama"), nim: teks("nim"), pembimbing: teks("pembimbing") });
  if (!isian.success) {
    return balasGalat(isian.error.issues[0]?.message ?? "Isian tidak valid.", 400);
  }
  const { nama: namaMahasiswa, nim, pembimbing } = isian.data;

  const { pengaturan, maksJudul } = await ambilBatasPengajuan();
  const hasilSlot = bacaSlotJudul(data, maksJudul);
  if ("galat" in hasilSlot) return balasGalat(hasilSlot.galat!, 400);

  const tersimpan: string[] = [];
  try {
    const siap: (Awaited<ReturnType<typeof siapkanJudul>> & { judul: string; urutan: number })[] = [];
    for (const [i, s] of hasilSlot.slot.entries()) {
      try {
        const hasil = await siapkanJudul(s.berkas);
        tersimpan.push(hasil.pathFile);
        siap.push({ ...hasil, judul: s.judul, urutan: i + 1 });
      } catch (error) {
        if (error instanceof BerkasTidakValidError) throw new BerkasTidakValidError(`Judul ${i + 1}: ${error.message}`);
        throw error;
      }
    }

    const ajuan = await prisma.ajuan.create({
      data: {
        namaMahasiswa,
        nim,
        pembimbing,
        judul: {
          create: siap.map((j) =>
            dataJudulBaru(j, {
              judul: j.judul,
              namaMahasiswa,
              nim,
              pembimbing,
              putaran: 1,
              urutan: j.urutan,
              pengaturanId: pengaturan?.id ?? null,
            }),
          ),
        },
      },
      select: { id: true, judul: { select: { id: true, statusAnalisis: true } } },
    });

    for (const j of ajuan.judul) {
      if (j.statusAnalisis === "MENUNGGU") after(() => jalankanPenilaian(j.id));
    }
    // Judul tanpa Latar Belakang langsung selesai (tanpa analisis), jadi inferensinya dijalankan di sini.
    if (ajuan.judul.some((j) => j.statusAnalisis === "SELESAI")) perbaruiInferensiNanti();
    return NextResponse.json({ id: ajuan.id }, { status: 201 });
  } catch (error) {
    await Promise.all(tersimpan.map(hapusFile));
    if (error instanceof BerkasTidakValidError) return balasGalat(error.message, 400);
    console.error("Gagal memproses pengajuan:", error);
    return balasGalat("Terjadi kesalahan di server. Coba lagi beberapa saat lagi.", 500);
  }
}
