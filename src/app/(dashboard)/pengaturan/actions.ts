"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import type { Semester } from "@/generated/prisma/enums";
import { skemaId, validasiForm, type StateForm } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { perbaruiInferensiNanti } from "@/server/pakar/jadwal";
import { prisma } from "@/server/db/client";
import { setPesanKilat } from "@/server/pesan-kilat";

export type StatePengaturan = {
  status: "awal" | "berhasil" | "gagal";
  pesan?: string;
};

type Peminatan = { nama: string; kataKunci: string[] };

function teks(data: FormData, kunci: string) {
  const nilai = data.get(kunci);
  return typeof nilai === "string" ? nilai.trim() : "";
}

function bacaJson<T>(mentah: string): T | null {
  try {
    return JSON.parse(mentah) as T;
  } catch {
    return null;
  }
}

export async function simpanPengaturan(
  _sebelumnya: StatePengaturan,
  data: FormData,
): Promise<StatePengaturan> {
  const akses = await periksaIzin("pengaturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const id = teks(data, "id");
  const tahunAjaran = teks(data, "tahunAjaran");
  const semester = teks(data, "semester") as Semester;
  const minSksTotal = Number(teks(data, "minSksTotal"));
  const minSksPeminatan = Number(teks(data, "minSksPeminatan"));
  const maksPengajuan = Number(teks(data, "maksPengajuan") || 3);
  const maksJudul = Number(teks(data, "maksJudul") || 3);
  const wajibKp = data.get("wajibKp") === "on";
  const wajibKrs = data.get("wajibKrs") === "on";
  const mkMentah = bacaJson<string[]>(teks(data, "mataKuliahWajib"));
  const mataKuliahWajib = (Array.isArray(mkMentah) ? mkMentah : [])
    .map((m) => String(m).trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 50);
  const peminatanMentah = bacaJson<Peminatan[]>(teks(data, "peminatan"));
  const peminatan = (Array.isArray(peminatanMentah) ? peminatanMentah : [])
    .slice(0, 30)
    .map((p) => ({
      nama: String(p?.nama ?? "").trim().slice(0, 100),
      kataKunci: (Array.isArray(p?.kataKunci) ? p.kataKunci : [])
        .map((k) => String(k).trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 100),
    }))
    .filter((p) => p.nama);

  if (!/^\d{4}\/\d{4}$/.test(tahunAjaran)) {
    return { status: "gagal", pesan: "Tahun ajaran ditulis seperti 2026/2027." };
  }
  if (semester !== "GANJIL" && semester !== "GENAP") {
    return { status: "gagal", pesan: "Pilih semester Ganjil atau Genap." };
  }
  if (!Number.isInteger(minSksTotal) || minSksTotal < 0 || minSksTotal > 200) {
    return { status: "gagal", pesan: "Minimal SKS total harus bilangan bulat 0–200." };
  }
  if (!Number.isInteger(minSksPeminatan) || minSksPeminatan < 0 || minSksPeminatan > 200) {
    return { status: "gagal", pesan: "Minimal SKS peminatan harus bilangan bulat 0–200." };
  }
  if (!Number.isInteger(maksPengajuan) || maksPengajuan < 1 || maksPengajuan > 10) {
    return { status: "gagal", pesan: "Maksimal pengajuan harus bilangan bulat 1–10." };
  }
  if (!Number.isInteger(maksJudul) || maksJudul < 1 || maksJudul > 3) {
    return { status: "gagal", pesan: "Maksimal judul per pengajuan harus bilangan bulat 1–3." };
  }
  if (peminatan.length === 0) {
    return { status: "gagal", pesan: "Isi minimal satu peminatan." };
  }

  const isi = { tahunAjaran, semester, minSksTotal, minSksPeminatan, maksPengajuan, maksJudul, wajibKp, wajibKrs, mataKuliahWajib };
  const peminatanBaru = peminatan.map((p, urutan) => ({ ...p, urutan }));

  let idTersimpan: string;
  try {
    const bentrok = await prisma.pengaturanSyarat.findUnique({
      where: { tahunAjaran_semester: { tahunAjaran, semester } },
      select: { id: true },
    });
    if (bentrok && bentrok.id !== id) {
      return { status: "gagal", pesan: `Periode ${tahunAjaran} ${semester.toLowerCase()} sudah ada.` };
    }

    if (id) {
      await prisma.$transaction([
        prisma.peminatan.deleteMany({ where: { pengaturanId: id } }),
        prisma.pengaturanSyarat.update({
          where: { id },
          data: { ...isi, peminatan: { create: peminatanBaru } },
        }),
      ]);
      idTersimpan = id;
    } else {
      const adaAktif = await prisma.pengaturanSyarat.count({ where: { aktif: true } });
      const dibuat = await prisma.pengaturanSyarat.create({
        data: { ...isi, aktif: adaAktif === 0, peminatan: { create: peminatanBaru } },
        select: { id: true },
      });
      idTersimpan = dibuat.id;
    }
  } catch (error) {
    console.error("Gagal menyimpan pengaturan syarat:", error);
    return { status: "gagal", pesan: "Pengaturan gagal disimpan. Coba lagi." };
  }

  perbaruiInferensiNanti();
  if (!id) {
    await setPesanKilat("Periode baru dibuat.");
    redirect(`/pengaturan?periode=${idTersimpan}`);
  }
  refresh();
  return { status: "berhasil", pesan: "Pengaturan tersimpan." };
}

export async function aktifkanPengaturan(id: string) {
  const akses = await periksaIzin("pengaturan:kelola");
  if (!akses.ok) return;
  await prisma.$transaction([
    prisma.pengaturanSyarat.updateMany({ where: { aktif: true }, data: { aktif: false } }),
    prisma.pengaturanSyarat.update({ where: { id }, data: { aktif: true } }),
  ]);
  perbaruiInferensiNanti();
  refresh();
}

export async function hapusPengaturan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengaturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaId, data);
  if (!hasil.ok) return { status: "gagal", pesan: "Data tidak valid." };
  const periode = await prisma.pengaturanSyarat.findUnique({ where: { id: hasil.data.id }, select: { aktif: true } });
  if (!periode) return { status: "gagal", pesan: "Periode tidak ditemukan." };
  if (periode.aktif) return { status: "gagal", pesan: "Periode aktif tidak dapat dihapus. Aktifkan periode lain dulu." };

  // Data akademik periode ini ikut terhapus; pengajuan lama tetap ada tetapi tidak lagi terikat periode.
  await prisma.pengaturanSyarat.delete({ where: { id: hasil.data.id } });
  perbaruiInferensiNanti();
  await setPesanKilat("Periode dihapus.");
  redirect("/pengaturan");
}
