import "server-only";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const PANJANG_KUNCI = 64;

/**
 * Hash password dengan scrypt (bawaan Node.js, tanpa library tambahan).
 * Salt acak per pengguna membuat dua password yang sama tetap menghasilkan hash berbeda.
 */
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, PANJANG_KUNCI);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function cocokkanPassword(password: string, tersimpan: string) {
  const [algoritma, saltB64, hashB64] = tersimpan.split("$");
  if (algoritma !== "scrypt" || !saltB64 || !hashB64) return false;
  const harapan = Buffer.from(hashB64, "base64");
  const hasil = await scrypt(password, Buffer.from(saltB64, "base64"), harapan.length);
  // timingSafeEqual mencegah penyerang menebak hash dari lama waktu perbandingan.
  return hasil.length === harapan.length && timingSafeEqual(hasil, harapan);
}
