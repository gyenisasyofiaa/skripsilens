import { test } from "node:test";
import assert from "node:assert/strict";
import { opsiKoneksi } from "./koneksi";

const SUPABASE = "postgresql://postgres.abc:rahasia@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres";

test("database lokal tidak memakai TLS", () => {
  const o = opsiKoneksi("postgresql://u:p@localhost:5432/skripsilens");
  assert.equal(o.ssl, undefined);
});

test("database di luar selalu memakai TLS, tanpa verifikasi bila CA tidak diberikan", () => {
  const o = opsiKoneksi(SUPABASE);
  assert.deepEqual(o.ssl, { rejectUnauthorized: false });
});

test("CA diberikan: sertifikat diverifikasi, dan \\n dari variabel env diubah menjadi baris baru", () => {
  const o = opsiKoneksi(SUPABASE, "-----BEGIN CERTIFICATE-----\\nABC\\n-----END CERTIFICATE-----");
  assert.deepEqual(o.ssl, { ca: "-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----", rejectUnauthorized: true });
});

test("parameter sslmode di URL dibuang agar tidak menimpa pengaturan ssl", () => {
  const o = opsiKoneksi(`${SUPABASE}?sslmode=require&uselibpqcompat=true&application_name=x`);
  assert.equal(new URL(o.connectionString!).search, "?application_name=x");
});
