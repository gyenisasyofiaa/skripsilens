import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { HasilDuplikasi, HasilFormula } from "../rubrik-prodi";
import { PARAMETER_AKTIF_BAWAAN, bacaParameter, bentukFaktaDasar, validasiParameter, type DataUntukFakta } from "./fakta";

const formula = (jumlahAda: number): HasilFormula => {
  const kode = ["METODE", "TUJUAN", "OBJEK", "SUMBER_DATA"] as const;
  const komponen = kode.map((k, i) => ({ kode: k, ada: i < jumlahAda, temuan: i < jumlahAda ? "x" : null }));
  return { komponen, lengkap: jumlahAda === 4 };
};

const duplikat = (tingkat: HasilDuplikasi["tingkat"], kemiripan: number): HasilDuplikasi => ({
  id: "1",
  judul: "Judul lama",
  asal: "Repository",
  peminatan: null,
  status: null,
  kemiripan,
  metodeBersama: [],
  objekSama: false,
  objek: null,
  objekLain: null,
  kataBersama: [],
  identik: tingkat === "IDENTIK",
  tingkat,
});

const dasar: DataUntukFakta = {
  skorTotal: 82,
  adaLatarBelakang: true,
  formula: formula(4),
  peminatan: "Sistem Cerdas",
  duplikasi: [],
  syarat: { adaPengaturan: true, lengkap: true, jumlahButir: 5, jumlahBelum: 0 },
};

function benar(d: Partial<DataUntukFakta>) {
  return bentukFaktaDasar({ ...dasar, ...d }, PARAMETER_AKTIF_BAWAAN)
    .filter((f) => f.benar)
    .map((f) => f.kode);
}

describe("bentukFaktaDasar", () => {
  test("judul ideal menghasilkan F3, F4, F6, F7, F11", () => {
    assert.deepEqual(benar({}), ["F3", "F4", "F6", "F7", "F11"]);
  });

  test("selalu menghasilkan 13 fakta dasar F1–F13", () => {
    const kode = bentukFaktaDasar(dasar, PARAMETER_AKTIF_BAWAAN).map((f) => f.kode);
    assert.deepEqual(kode, ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13"]);
  });

  test("batas skor: 75 → F4, 74 dan 50 → F5, 49 → F8", () => {
    assert.ok(benar({ skorTotal: 75 }).includes("F4"));
    assert.ok(benar({ skorTotal: 74 }).includes("F5"));
    assert.ok(benar({ skorTotal: 50 }).includes("F5"));
    assert.ok(benar({ skorTotal: 49 }).includes("F8"));
    for (const skor of [0, 49, 50, 74, 75, 100]) {
      const f = benar({ skorTotal: skor });
      assert.equal(["F4", "F5", "F8"].filter((k) => f.includes(k)).length, 1, `tepat satu fakta skor untuk ${skor}`);
    }
  });

  test("judul identik → F1, bukan F2 dan bukan F11", () => {
    const f = benar({ duplikasi: [duplikat("IDENTIK", 90)] });
    assert.ok(f.includes("F1"));
    assert.ok(!f.includes("F2"));
    assert.ok(!f.includes("F11"));
  });

  test("judul sangat mirip → F2, bukan F11", () => {
    const f = benar({ duplikasi: [duplikat("SANGAT_MIRIP", 60)] });
    assert.ok(f.includes("F2"));
    assert.ok(!f.includes("F1"));
    assert.ok(!f.includes("F11"));
  });

  test("judul hanya serupa tetap dianggap orisinal (F11)", () => {
    assert.ok(benar({ duplikasi: [duplikat("SERUPA", 30)] }).includes("F11"));
  });

  test("formula 3/4 → F10, peminatan tidak terdeteksi → F12", () => {
    const f = benar({ formula: formula(3), peminatan: null });
    assert.ok(f.includes("F10") && !f.includes("F3"));
    assert.ok(f.includes("F12") && !f.includes("F6"));
  });

  test("syarat belum lengkap atau belum ada periode → F13", () => {
    assert.ok(benar({ syarat: { adaPengaturan: true, lengkap: false, jumlahButir: 5, jumlahBelum: 2 } }).includes("F13"));
    assert.ok(benar({ syarat: { adaPengaturan: false, lengkap: false, jumlahButir: 0, jumlahBelum: 0 } }).includes("F13"));
  });

  test("Latar Belakang tidak ditemukan → F9", () => {
    assert.ok(benar({ adaLatarBelakang: false, skorTotal: 0 }).includes("F9"));
  });

  test("ambang skor mengikuti parameter Kaprodi", () => {
    const p = { ...PARAMETER_AKTIF_BAWAAN, minSkorSinkron: 70 };
    const f = bentukFaktaDasar({ ...dasar, skorTotal: 72 }, p).filter((x) => x.benar).map((x) => x.kode);
    assert.ok(f.includes("F4"));
  });
});

describe("parameter fakta", () => {
  test("nilai yang hilang memakai bawaan", () => {
    assert.deepEqual(bacaParameter({}), PARAMETER_AKTIF_BAWAAN);
    assert.equal(bacaParameter({ F4: { minSkor: 80 } }).minSkorSinkron, 80);
  });

  test("validasi menolak ambang yang saling bertentangan", () => {
    assert.equal(validasiParameter(PARAMETER_AKTIF_BAWAAN), null);
    assert.notEqual(validasiParameter({ ...PARAMETER_AKTIF_BAWAAN, batasSkorTidakSinkron: 80 }), null);
    assert.notEqual(validasiParameter({ ...PARAMETER_AKTIF_BAWAAN, ambangSangatMiripPersen: 85 }), null);
    assert.notEqual(validasiParameter({ ...PARAMETER_AKTIF_BAWAAN, minSkorSinkron: 75.5 }), null);
  });
});
