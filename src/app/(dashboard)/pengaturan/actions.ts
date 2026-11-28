"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import type { Semester } from "@/generated/prisma/enums";
import { prisma } from "@/server/db/client";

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
  const id = teks(data, "id");
  const tahunAjaran = teks(data, "tahunAjaran");
  const semester = teks(data, "semester") as Semester;
  const minSksTotal = Number(teks(data, "minSksTotal"));
  const minSksPeminatan = Number(teks(data, "minSksPeminatan"));
  const wajibKp = data.get("wajibKp") === "on";
  const wajibKrs = data.get("wajibKrs") === "on";
  const mataKuliahWajib = (bacaJson<string[]>(teks(data, "mataKuliahWajib")) ?? [])
    .map((m) => String(m).trim())
    .filter(Boolean);
  const peminatan = (bacaJson<Peminatan[]>(teks(data, "peminatan")) ?? [])
    .map((p) => ({
      nama: String(p.nama ?? "").trim(),
      kataKunci: (Array.isArray(p.kataKunci) ? p.kataKunci : []).map((k) => String(k).trim()).filter(Boolean),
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
  if (peminatan.length === 0) {
    return { status: "gagal", pesan: "Isi minimal satu peminatan." };
  }

  const isi = { tahunAjaran, semester, minSksTotal, minSksPeminatan, wajibKp, wajibKrs, mataKuliahWajib };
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

  if (!id) redirect(`/pengaturan?periode=${idTersimpan}`);
  refresh();
  return { status: "berhasil", pesan: "Pengaturan tersimpan." };
}

export async function aktifkanPengaturan(id: string) {
  await prisma.$transaction([
    prisma.pengaturanSyarat.updateMany({ where: { aktif: true }, data: { aktif: false } }),
    prisma.pengaturanSyarat.update({ where: { id }, data: { aktif: true } }),
  ]);
  refresh();
}
