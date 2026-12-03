"use server";

import { refresh } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { nilaiForm, skemaGantiPassword, skemaUbahProfil, validasiForm, type StateForm } from "@/lib/validasi";
import { cocokkanPassword, hashPassword } from "@/server/auth/password";
import { signIn } from "@/auth";
import { ambilPenggunaSaatIni } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";

async function passwordCocok(penggunaId: string, password: string) {
  const pengguna = await prisma.pengguna.findUnique({ where: { id: penggunaId }, select: { hashPassword: true } });
  return !!pengguna && (await cocokkanPassword(password, pengguna.hashPassword));
}

/** Ubah nama dan email sendiri, misalnya saat Kaprodi berganti orang. */
export async function ubahProfil(_s: StateForm, data: FormData): Promise<StateForm> {
  const saya = await ambilPenggunaSaatIni();
  if (!saya) return { status: "gagal", pesan: "Sesi berakhir. Silakan masuk kembali." };

  const hasil = validasiForm(skemaUbahProfil, data);
  if (!hasil.ok) return hasil.state;
  const { passwordSaatIni, ...isi } = hasil.data;

  if (!(await passwordCocok(saya.id, passwordSaatIni))) {
    return { status: "gagal", pesan: "Password saat ini salah.", galat: { passwordSaatIni: "Password saat ini salah." }, nilai: nilaiForm(data) };
  }

  try {
    await prisma.pengguna.update({ where: { id: saya.id }, data: isi });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { status: "gagal", pesan: "Email sudah dipakai.", galat: { email: "Email sudah dipakai." }, nilai: nilaiForm(data) };
    }
    throw e;
  }
  refresh();
  return { status: "berhasil", pesan: "Profil diperbarui." };
}

export async function gantiPassword(_s: StateForm, data: FormData): Promise<StateForm> {
  const saya = await ambilPenggunaSaatIni();
  if (!saya) return { status: "gagal", pesan: "Sesi berakhir. Silakan masuk kembali." };

  const hasil = validasiForm(skemaGantiPassword, data);
  if (!hasil.ok) return hasil.state;

  if (!(await passwordCocok(saya.id, hasil.data.passwordLama))) {
    return { status: "gagal", pesan: "Password lama salah.", galat: { passwordLama: "Password lama salah." } };
  }
  if (hasil.data.passwordLama === hasil.data.password) {
    return { status: "gagal", pesan: "Password baru harus berbeda.", galat: { password: "Password baru harus berbeda dari yang lama." } };
  }

  // versiSesi naik, sehingga JWT di perangkat lain (dan sesi ini) langsung ditolak.
  const akun = await prisma.pengguna.update({
    where: { id: saya.id },
    data: { hashPassword: await hashPassword(hasil.data.password), versiSesi: { increment: 1 } },
    select: { email: true },
  });
  // Perangkat ini dibuatkan JWT baru dengan password baru agar tidak ikut keluar.
  await signIn("credentials", { email: akun.email, password: hasil.data.password, redirect: false });
  return { status: "berhasil", pesan: "Password berhasil diganti. Sesi di perangkat lain sudah diakhiri." };
}
