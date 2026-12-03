import "server-only";
import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import type { Peran } from "@/lib/izin";
import { NAMA_COOKIE_SESI } from "@/lib/sesi-konstanta";
import { skemaMasuk } from "@/lib/validasi";
import { cocokkanPassword, hashPassword } from "@/server/auth/password";
import { prisma } from "@/server/db/client";

/** Sesi berlaku paling lama 12 jam sejak login, sama seperti sebelum memakai NextAuth. */
const LAMA_SESI_DETIK = 12 * 60 * 60;
const BATAS_GAGAL = 5;
const LAMA_KUNCI_MS = 15 * 60 * 1000;

declare module "next-auth" {
  interface Session {
    user: { id: string; peran: Peran } & DefaultSession["user"];
  }
  interface User {
    peran: Peran;
    versiSesi: number;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    peran: Peran;
    /** Salinan Pengguna.versiSesi saat login; berbeda berarti password sudah diganti. */
    versiSesi: number;
    /** Waktu login (ms), untuk batas mutlak 12 jam meskipun token terus diperpanjang. */
    masukPada: number;
  }
}

/** Kegagalan login. `code` dibaca oleh Server Action `masuk` untuk memilih pesan. */
export class GagalMasuk extends CredentialsSignin {
  constructor(code: "salah" | "terkunci" | "nonaktif", public menit = 0) {
    super();
    this.code = code;
  }
}

// Hash palsu agar waktu respons sama saat email tidak terdaftar (mencegah menebak email yang terdaftar).
const HASH_PALSU = hashPassword("password-palsu-untuk-penyamaan-waktu");

const produksi = process.env.NODE_ENV === "production";

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Di VPS aplikasi berada di belakang Nginx, jadi alamat asli dibaca dari header X-Forwarded-*.
  trustHost: true,
  session: { strategy: "jwt", maxAge: LAMA_SESI_DETIK },
  pages: { signIn: "/masuk", error: "/masuk" },
  cookies: {
    // Nama cookie dibuat tetap agar proxy.ts bisa memeriksanya tanpa membuka NextAuth.
    sessionToken: {
      name: NAMA_COOKIE_SESI,
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: produksi },
    },
  },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      /**
       * Memeriksa email dan password. Setelah 5 kali gagal berturut-turut akun dikunci 15 menit.
       * Hash password tetap scrypt (src/server/auth/password.ts), jadi akun lama tidak perlu diubah.
       */
      async authorize(masukan) {
        const hasil = skemaMasuk.safeParse(masukan);
        if (!hasil.success) throw new GagalMasuk("salah");
        const { email, password } = hasil.data;

        const pengguna = await prisma.pengguna.findUnique({ where: { email } });
        if (!pengguna) {
          await cocokkanPassword(password, await HASH_PALSU);
          throw new GagalMasuk("salah");
        }
        if (pengguna.terkunciSampai && pengguna.terkunciSampai > new Date()) {
          throw new GagalMasuk("terkunci", Math.ceil((pengguna.terkunciSampai.getTime() - Date.now()) / 60000));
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
          throw new GagalMasuk(cocok ? "nonaktif" : "salah");
        }

        await prisma.pengguna.update({
          where: { id: pengguna.id },
          data: { gagalMasuk: 0, terkunciSampai: null, terakhirMasuk: new Date() },
        });
        const { id, nama, peran, versiSesi } = pengguna;
        return { id, name: nama, email: pengguna.email, peran, versiSesi };
      },
    }),
  ],
  callbacks: {
    /**
     * Kelemahan JWT: token tetap sah sampai kedaluwarsa walaupun akunnya berubah. Karena itu setiap
     * kali sesi dibaca, akun dicek ulang di database. Token ditolak bila akun dihapus atau dinonaktifkan,
     * password sudah diganti (versiSesi berbeda), atau sudah lewat 12 jam sejak login.
     * Data dari klien (trigger "update") sengaja diabaikan.
     */
    async jwt({ token, user }) {
      if (user) {
        return {
          ...token,
          id: user.id!,
          peran: user.peran,
          versiSesi: user.versiSesi,
          masukPada: Date.now(),
        };
      }

      if (!token.id || !token.masukPada || Date.now() - token.masukPada > LAMA_SESI_DETIK * 1000) return null;

      const akun = await prisma.pengguna.findUnique({
        where: { id: token.id },
        select: { nama: true, email: true, peran: true, aktif: true, versiSesi: true },
      });
      if (!akun || !akun.aktif || akun.versiSesi !== token.versiSesi) return null;

      // Nama dan email ikut diperbarui, misalnya setelah profil diubah di Akun Saya.
      return { ...token, name: akun.nama, email: akun.email, peran: akun.peran };
    },
    session({ session, token }) {
      session.user.id = token.id;
      session.user.peran = token.peran;
      return session;
    },
  },
});
