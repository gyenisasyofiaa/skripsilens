"use server";

import { refresh } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import {
  nilaiForm,
  skemaId,
  skemaPenggunaBaru,
  skemaUbahPengguna,
  validasiForm,
  type StateForm,
} from "@/lib/validasi";
import { hashPassword } from "@/server/auth/password";
import { periksaIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";

const emailDipakai = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** "Register" di sistem internal prodi: akun baru dibuat oleh Admin, bukan didaftarkan sendiri. */
export async function tambahPengguna(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengguna:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaPenggunaBaru, data);
  if (!hasil.ok) return hasil.state;
  const { password, ...isi } = hasil.data;

  try {
    await prisma.pengguna.create({ data: { ...isi, hashPassword: await hashPassword(password) } });
  } catch (e) {
    if (emailDipakai(e)) {
      return { status: "gagal", pesan: "Email sudah dipakai akun lain.", galat: { email: "Email sudah dipakai." }, nilai: nilaiForm(data) };
    }
    throw e;
  }
  refresh();
  return { status: "berhasil", pesan: `Akun ${isi.nama} dibuat. Sampaikan email dan password awalnya kepada yang bersangkutan.` };
}

export async function ubahPengguna(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengguna:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaUbahPengguna, data);
  if (!hasil.ok) return hasil.state;
  const { id, password, ...isi } = hasil.data;

  if (id === akses.pengguna.id && (!isi.aktif || isi.peran !== "ADMIN")) {
    return { status: "gagal", pesan: "Anda tidak dapat menonaktifkan atau menurunkan peran akun sendiri.", nilai: nilaiForm(data) };
  }

  try {
    await prisma.$transaction([
      prisma.pengguna.update({
        where: { id },
        data: {
          ...isi,
          ...(password && { hashPassword: await hashPassword(password), gagalMasuk: 0, terkunciSampai: null }),
        },
      }),
      // Akun yang dinonaktifkan atau diganti passwordnya langsung keluar dari semua perangkat.
      ...(!isi.aktif || password ? [prisma.sesi.deleteMany({ where: { penggunaId: id } })] : []),
    ]);
  } catch (e) {
    if (emailDipakai(e)) {
      return { status: "gagal", pesan: "Email sudah dipakai akun lain.", galat: { email: "Email sudah dipakai." }, nilai: nilaiForm(data) };
    }
    throw e;
  }
  refresh();
  return { status: "berhasil", pesan: password ? "Akun diperbarui dan password diatur ulang." : "Akun diperbarui." };
}

export async function hapusPengguna(_s: StateForm, data: FormData): Promise<StateForm> {
  const akses = await periksaIzin("pengguna:kelola");
  if (!akses.ok) return { status: "gagal", pesan: akses.pesan };

  const hasil = validasiForm(skemaId, data);
  if (!hasil.ok) return { status: "gagal", pesan: "Data tidak valid." };
  if (hasil.data.id === akses.pengguna.id) return { status: "gagal", pesan: "Anda tidak dapat menghapus akun sendiri." };

  const { count } = await prisma.pengguna.deleteMany({ where: { id: hasil.data.id } });
  refresh();
  return count ? { status: "berhasil", pesan: "Akun dihapus." } : { status: "gagal", pesan: "Akun tidak ditemukan." };
}
