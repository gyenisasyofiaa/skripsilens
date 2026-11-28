import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ATURAN_BAWAAN, FAKTA_BAWAAN } from "./bawaan";
import { periksaBasis, validasiAturan, type AturanValidasi } from "./validasi";

const fakta = FAKTA_BAWAAN.map((f) => ({ kode: f.kode, jenis: f.jenis }));
const aturan: AturanValidasi[] = ATURAN_BAWAAN.map((a) => ({ ...a, id: a.kode, aktif: true }));
const baru = (x: Partial<AturanValidasi>): AturanValidasi => ({
  kode: "R18",
  urutan: 18,
  premis: ["F4", "F6"],
  konsekuen: "H4",
  aktif: true,
  penjelasan: "Contoh aturan baru.",
  ...x,
});

describe("validasiAturan", () => {
  test("aturan baru yang benar lolos", () => {
    assert.deepEqual(validasiAturan(baru({}), aturan, fakta), {});
  });

  test("menolak kode ganda, R0, dan format salah", () => {
    assert.ok(validasiAturan(baru({ kode: "R1" }), aturan, fakta).kode);
    assert.ok(validasiAturan(baru({ kode: "R0" }), aturan, fakta).kode);
    assert.ok(validasiAturan(baru({ kode: "aturan" }), aturan, fakta).kode);
  });

  test("mengubah aturan sendiri tidak dianggap kode ganda", () => {
    const r1 = aturan[0];
    assert.equal(validasiAturan({ ...r1, penjelasan: "Diubah." }, aturan, fakta).kode, undefined);
  });

  test("menolak premis kosong, tujuan sebagai premis, dan fakta tak dikenal", () => {
    assert.ok(validasiAturan(baru({ premis: [] }), aturan, fakta).premis);
    assert.ok(validasiAturan(baru({ premis: ["G1"] }), aturan, fakta).premis);
    assert.ok(validasiAturan(baru({ premis: ["F99"] }), aturan, fakta).premis);
  });

  test("menolak konsekuen fakta dasar atau sama dengan premis", () => {
    assert.ok(validasiAturan(baru({ konsekuen: "F3" }), aturan, fakta).konsekuen);
    assert.ok(validasiAturan(baru({ premis: ["H4"], konsekuen: "H4" }), aturan, fakta).konsekuen);
  });

  test("menolak aturan kembar dengan premis dan konsekuen yang sama", () => {
    assert.match(validasiAturan(baru({ premis: ["F6", "F3"], konsekuen: "H7" }), aturan, fakta).premis ?? "", /R8/);
  });
});

describe("periksaBasis", () => {
  test("basis aturan bawaan tanpa peringatan", () => {
    assert.deepEqual(periksaBasis(aturan, fakta), []);
  });

  test("memperingatkan bila DITERIMA tidak bisa dicapai", () => {
    const tanpaR17 = aturan.map((a) => (a.kode === "R17" ? { ...a, aktif: false } : a));
    const p = periksaBasis(tanpaR17, fakta);
    assert.ok(p.some((x) => x.includes("G1")));
  });

  test("memperingatkan aturan yang premis antaranya tidak pernah dihasilkan", () => {
    const tanpaR3 = aturan.map((a) => (a.kode === "R3" ? { ...a, aktif: false } : a));
    assert.ok(periksaBasis(tanpaR3, fakta).some((x) => x.startsWith("R17")));
  });
});
