"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { tujuanAman } from "@/lib/sesi-konstanta";
import {
  skemaLupaPassword,
  skemaMasuk,
  skemaResetPassword,
  validasiForm,
  nilaiForm,
  type StateForm,
} from "@/lib/validasi";
import { kirimTautanReset } from "@/server/auth/email";
import { AuthError, CredentialsSignin } from "next-auth";
import { GagalMasuk, signIn, signOut } from "@/auth";
import { hashPassword } from "@/server/auth/password";
import { hashToken } from "@/server/auth/sesi";
import { setPesanKilat } from "@/server/pesan-kilat";
import { prisma } from "@/server/db/client";

const LAMA_TOKEN_RESET_MS = 30 * 60 * 1000;
const PESAN_GAGAL: Record<string, string> = {
  salah: "Email atau password salah.",
  nonaktif: "Akun ini dinonaktifkan.",
};

/**
 * Login lewat NextAuth (Credentials provider di src/auth.ts). Pemeriksaan password dan penguncian
 * akun ada di `authorize`; di sini hanya validasi form dan penerjemahan galat menjadi pesan.
 */
export async function masuk(_s: StateForm, data: FormData): Promise<StateForm> {
  const hasil = validasiForm(skemaMasuk, data);
  if (!hasil.ok) return hasil.state;

  try {
    await signIn("credentials", { ...hasil.data, redirect: false });
  } catch (e) {
    if (e instanceof AuthError) {
      const pesan =
        e instanceof GagalMasuk && e.code === "terkunci"
          ? `Terlalu banyak percobaan gagal. Coba lagi dalam ${e.menit} menit.`
          : (e instanceof CredentialsSignin && PESAN_GAGAL[e.code]) || "Gagal masuk. Coba lagi.";
      return { status: "gagal", pesan, nilai: nilaiForm(data) };
    }
    throw e;
  }

  const pengguna = await prisma.pengguna.findUnique({ where: { email: hasil.data.email }, select: { nama: true } });
  await setPesanKilat(`Selamat datang, ${pengguna?.nama ?? ""}.`);
  redirect(tujuanAman(data.get("lanjut")));
}

export async function keluar() {
  await signOut({ redirect: false });
  await setPesanKilat("Anda sudah keluar.");
  redirect("/masuk");
}

export async function mintaResetPassword(_s: StateForm, data: FormData): Promise<StateForm> {
  const hasil = validasiForm(skemaLupaPassword, data);
  if (!hasil.ok) return hasil.state;

  const pengguna = await prisma.pengguna.findUnique({
    where: { email: hasil.data.email },
    select: { id: true, nama: true, email: true, aktif: true },
  });

  if (pengguna?.aktif) {
    const token = randomBytes(32).toString("base64url");
    await prisma.$transaction([
      // Token lama yang belum dipakai dibatalkan agar hanya tautan terbaru yang berlaku.
      prisma.tokenResetPassword.deleteMany({ where: { penggunaId: pengguna.id, dipakaiPada: null } }),
      prisma.tokenResetPassword.create({
        data: { id: hashToken(token), penggunaId: pengguna.id, kedaluwarsa: new Date(Date.now() + LAMA_TOKEN_RESET_MS) },
      }),
    ]);
    const h = await headers();
    const asal = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:3000"}`;
    await kirimTautanReset(pengguna, `${asal}/reset-password?token=${token}`);
  }

  // Pesan sama untuk email terdaftar atau tidak, agar daftar email pengguna tidak bocor.
  return {
    status: "berhasil",
    pesan: "Jika email terdaftar, tautan reset password sudah dikirim. Tautan berlaku 30 menit.",
  };
}

export async function resetPassword(_s: StateForm, data: FormData): Promise<StateForm> {
  const hasil = validasiForm(skemaResetPassword, data);
  if (!hasil.ok) return hasil.state;

  const token = await prisma.tokenResetPassword.findUnique({ where: { id: hashToken(hasil.data.token) } });
  if (!token || token.dipakaiPada || token.kedaluwarsa < new Date()) {
    return { status: "gagal", pesan: "Tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru." };
  }

  await prisma.$transaction([
    prisma.pengguna.update({
      where: { id: token.penggunaId },
      // versiSesi naik, sehingga semua JWT lama ditolak dan orang yang sempat memegangnya ikut keluar.
      data: {
        hashPassword: await hashPassword(hasil.data.password),
        gagalMasuk: 0,
        terkunciSampai: null,
        versiSesi: { increment: 1 },
      },
    }),
    prisma.tokenResetPassword.update({ where: { id: token.id }, data: { dipakaiPada: new Date() } }),
  ]);

  await setPesanKilat("Password berhasil diubah. Silakan masuk dengan password baru.");
  redirect("/masuk");
}
