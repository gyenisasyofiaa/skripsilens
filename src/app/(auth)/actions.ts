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
import { cocokkanPassword, hashPassword } from "@/server/auth/password";
import { buatSesi, hapusSesiSaatIni, hashToken } from "@/server/auth/sesi";
import { setPesanKilat } from "@/server/pesan-kilat";
import { prisma } from "@/server/db/client";

const BATAS_GAGAL = 5;
const LAMA_KUNCI_MS = 15 * 60 * 1000;
const LAMA_TOKEN_RESET_MS = 30 * 60 * 1000;
const PESAN_SALAH = "Email atau password salah.";

// Hash palsu agar waktu respons sama saat email tidak terdaftar (mencegah menebak email yang terdaftar).
const HASH_PALSU = hashPassword("password-palsu-untuk-penyamaan-waktu");

export async function masuk(_s: StateForm, data: FormData): Promise<StateForm> {
  const hasil = validasiForm(skemaMasuk, data);
  if (!hasil.ok) return hasil.state;
  const { email, password } = hasil.data;

  const pengguna = await prisma.pengguna.findUnique({ where: { email } });
  if (!pengguna) {
    await cocokkanPassword(password, await HASH_PALSU);
    return { status: "gagal", pesan: PESAN_SALAH, nilai: nilaiForm(data) };
  }
  if (pengguna.terkunciSampai && pengguna.terkunciSampai > new Date()) {
    const menit = Math.ceil((pengguna.terkunciSampai.getTime() - Date.now()) / 60000);
    return { status: "gagal", pesan: `Terlalu banyak percobaan gagal. Coba lagi dalam ${menit} menit.`, nilai: nilaiForm(data) };
  }

  const cocok = await cocokkanPassword(password, pengguna.hashPassword);
  if (!cocok || !pengguna.aktif) {
    const gagal = cocok ? pengguna.gagalMasuk : pengguna.gagalMasuk + 1;
    await prisma.pengguna.update({
      where: { id: pengguna.id },
      data: {
        gagalMasuk: gagal >= BATAS_GAGAL ? 0 : gagal,
        terkunciSampai: gagal >= BATAS_GAGAL ? new Date(Date.now() + LAMA_KUNCI_MS) : null,
      },
    });
    return {
      status: "gagal",
      pesan: cocok ? "Akun ini dinonaktifkan. Hubungi Admin prodi." : PESAN_SALAH,
      nilai: nilaiForm(data),
    };
  }

  await prisma.pengguna.update({
    where: { id: pengguna.id },
    data: { gagalMasuk: 0, terkunciSampai: null, terakhirMasuk: new Date() },
  });
  await buatSesi(pengguna.id);
  await setPesanKilat(`Selamat datang, ${pengguna.nama}.`);
  redirect(tujuanAman(data.get("lanjut")));
}

export async function keluar() {
  await hapusSesiSaatIni();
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
      data: { hashPassword: await hashPassword(hasil.data.password), gagalMasuk: 0, terkunciSampai: null },
    }),
    prisma.tokenResetPassword.update({ where: { id: token.id }, data: { dipakaiPada: new Date() } }),
    // Semua sesi lama diakhiri, sehingga orang yang sempat memegang sesi lama ikut keluar.
    prisma.sesi.deleteMany({ where: { penggunaId: token.penggunaId } }),
  ]);

  await setPesanKilat("Password berhasil diubah. Silakan masuk dengan password baru.");
  redirect("/masuk");
}
