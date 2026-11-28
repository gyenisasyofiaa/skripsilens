"use server";

import { skemaGantiPassword, validasiForm, type StateForm } from "@/lib/validasi";
import { cocokkanPassword, hashPassword } from "@/server/auth/password";
import { ambilPenggunaSaatIni, buatSesi } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";

export async function gantiPassword(_s: StateForm, data: FormData): Promise<StateForm> {
  const saya = await ambilPenggunaSaatIni();
  if (!saya) return { status: "gagal", pesan: "Sesi berakhir. Silakan masuk kembali." };

  const hasil = validasiForm(skemaGantiPassword, data);
  if (!hasil.ok) return hasil.state;

  const pengguna = await prisma.pengguna.findUnique({ where: { id: saya.id }, select: { hashPassword: true } });
  if (!pengguna || !(await cocokkanPassword(hasil.data.passwordLama, pengguna.hashPassword))) {
    return { status: "gagal", pesan: "Password lama salah.", galat: { passwordLama: "Password lama salah." } };
  }
  if (hasil.data.passwordLama === hasil.data.password) {
    return { status: "gagal", pesan: "Password baru harus berbeda.", galat: { password: "Password baru harus berbeda dari yang lama." } };
  }

  await prisma.$transaction([
    prisma.pengguna.update({ where: { id: saya.id }, data: { hashPassword: await hashPassword(hasil.data.password) } }),
    // Semua sesi lain (misal di komputer lain) diakhiri setelah password diganti.
    prisma.sesi.deleteMany({ where: { penggunaId: saya.id } }),
  ]);
  await buatSesi(saya.id);
  return { status: "berhasil", pesan: "Password berhasil diganti. Sesi di perangkat lain sudah diakhiri." };
}
