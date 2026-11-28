"use server";

import { refresh } from "next/cache";
import type { StateForm } from "@/lib/validasi";
import { periksaIzin } from "@/server/auth/sesi";
import { jalankanInferensiBanyak } from "@/server/pakar";
import { perbaruiInferensiNanti } from "@/server/pakar/jadwal";
import {
  hapusAturanBasis,
  hapusFaktaAntaraBasis,
  kembalikanBasisBawaan,
  simpanAturanBasis,
  simpanFaktaAntaraBasis,
  simpanParameterBasis,
  ubahStatusAturanBasis,
  type HasilKelola,
} from "@/server/pakar/kelola";

function teks(data: FormData, kunci: string) {
  const nilai = data.get(kunci);
  return typeof nilai === "string" ? nilai.trim() : "";
}

function nilaiForm(data: FormData) {
  const nilai: Record<string, string> = {};
  for (const [k, v] of data.entries()) if (typeof v === "string" && k !== "premis") nilai[k] = v;
  nilai.premis = data.getAll("premis").join(",");
  return nilai;
}

/** Setelah basis aturan berubah, semua judul aktif dihitung ulang di latar belakang. */
function selesai(hasil: HasilKelola, data?: FormData): StateForm {
  if (!hasil.ok) return { status: "gagal", pesan: hasil.pesan, galat: hasil.galat, nilai: data ? nilaiForm(data) : undefined };
  perbaruiInferensiNanti();
  refresh();
  return { status: "berhasil", pesan: hasil.pesan };
}

export async function simpanAturan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("aturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  const hasil = await simpanAturanBasis(
    {
      id: teks(data, "id") || undefined,
      kode: teks(data, "kode"),
      urutan: Number(teks(data, "urutan")),
      premis: data.getAll("premis").filter((p): p is string => typeof p === "string"),
      konsekuen: teks(data, "konsekuen"),
      penjelasan: teks(data, "penjelasan"),
      aktif: data.get("aktif") === "on",
    },
    akses.pengguna.id,
  );
  return selesai(hasil, data);
}

export async function ubahStatusAturan(id: string, aktif: boolean) {
  const akses = await periksaIzin("aturan:kelola");
  if (!akses.ok) return;
  selesai(await ubahStatusAturanBasis(id, aktif, akses.pengguna.id));
}

export async function hapusAturan(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("aturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  return selesai(await hapusAturanBasis(teks(data, "id"), akses.pengguna.id));
}

export async function simpanParameter(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("aturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  const angka = (k: string) => Number(teks(data, k));
  const hasil = await simpanParameterBasis(
    {
      ambangIdentikPersen: angka("ambangIdentikPersen"),
      ambangSangatMiripPersen: angka("ambangSangatMiripPersen"),
      ambangMetodeSamaPersen: angka("ambangMetodeSamaPersen"),
      minSkorSinkron: angka("minSkorSinkron"),
      batasSkorTidakSinkron: angka("batasSkorTidakSinkron"),
    },
    akses.pengguna.id,
  );
  return selesai(hasil, data);
}

export async function simpanFaktaAntara(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("aturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  const hasil = await simpanFaktaAntaraBasis(
    { id: teks(data, "id") || undefined, kode: teks(data, "kode"), deskripsi: teks(data, "deskripsi") },
    akses.pengguna.id,
  );
  return selesai(hasil, data);
}

export async function hapusFaktaAntara(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("aturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  return selesai(await hapusFaktaAntaraBasis(teks(data, "id"), akses.pengguna.id));
}

export async function kembalikanBawaan(): Promise<StateForm> {
  const akses = await periksaIzin("aturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  return selesai(await kembalikanBasisBawaan(akses.pengguna.id));
}

/** Menjalankan ulang inferensi semua judul aktif sekarang juga (tidak menunggu di latar belakang). */
export async function terapkanKeSemua(): Promise<StateForm> {
  const akses = await periksaIzin("aturan:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };
  const { berhasil, gagal } = await jalankanInferensiBanyak({ arsip: false });
  refresh();
  return gagal
    ? { status: "gagal", pesan: `${berhasil} judul diperbarui, ${gagal} gagal. Lihat log server.` }
    : { status: "berhasil", pesan: `${berhasil} judul aktif diperbarui dengan basis aturan terbaru.` };
}
