import type { PoolConfig } from "pg";

const HOST_LOKAL = new Set(["localhost", "127.0.0.1", "::1"]);

/**
 * Opsi koneksi node-postgres. Database di luar komputer ini (misal Supabase) selalu dihubungi lewat TLS,
 * supaya kata sandi dan data tidak lewat internet tanpa enkripsi.
 *
 * - `caPem` diisi (sertifikat CA Supabase, format PEM): sertifikat server diverifikasi penuh.
 * - `caPem` kosong: koneksi tetap terenkripsi, tetapi sertifikat tidak diverifikasi.
 *
 * Parameter `sslmode` di URL dibuang karena node-postgres menafsirkannya berbeda dari libpq
 * dan akan menimpa pengaturan `ssl` di bawah.
 */
export function opsiKoneksi(url: string, caPem?: string): PoolConfig {
  const u = new URL(url);
  for (const p of ["sslmode", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) u.searchParams.delete(p);
  const connectionString = u.toString();

  if (HOST_LOKAL.has(u.hostname.replace(/^\[|\]$/g, ""))) return { connectionString };

  const ca = caPem?.trim().replace(/\\n/g, "\n");
  return { connectionString, ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false } };
}
