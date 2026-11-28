import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ATURAN_BAWAAN, FAKTA_BAWAAN, LABEL_HASIL } from "./bawaan";
import { jalankanForwardChaining, ringkasJejak, type AturanMesin } from "./inferensi";

const aturan: AturanMesin[] = ATURAN_BAWAAN.map((a) => ({ ...a, aktif: true }));
const fakta = FAKTA_BAWAAN.map((f) => ({ kode: f.kode, jenis: f.jenis, hasil: f.hasil }));
const jalankan = (faktaBenar: string[], daftar = aturan) => jalankanForwardChaining(faktaBenar, daftar, fakta);
const aturanAktif = (h: ReturnType<typeof jalankan>, iterasi?: number) =>
  h.langkah.filter((l) => iterasi === undefined || l.iterasi === iterasi).map((l) => l.aturan);

// Kasus uji dihitung manual dari tabel aturan (bahan pengujian Bab 4).
describe("forward chaining dengan basis aturan bawaan", () => {
  test("kasus 1: judul ideal → DITERIMA lewat R17 di iterasi 2", () => {
    const h = jalankan(["F3", "F4", "F6", "F7", "F11"]);
    assert.equal(h.kesimpulan, "DITERIMA");
    assert.equal(h.tujuan, "G1");
    assert.deepEqual(aturanAktif(h, 1), ["R3", "R4", "R8"]);
    assert.deepEqual(aturanAktif(h, 2), ["R17"]);
    assert.equal(h.jumlahIterasi, 2);
    assert.equal(ringkasJejak(h, LABEL_HASIL), "F3, F4, F6, F7, F11 → R3, R4, R8 → H1, H4, H7 → R17 → DITERIMA");
  });

  test("kasus 2: judul identik + formula tidak lengkap → DITOLAK, kedua alasan tercatat", () => {
    const h = jalankan(["F1", "F4", "F10", "F6", "F7"]);
    assert.equal(h.kesimpulan, "DITOLAK");
    assert.deepEqual(aturanAktif(h, 1), ["R1", "R4", "R9"]);
    assert.deepEqual(aturanAktif(h, 2), ["R11", "R15"]);
    assert.deepEqual(
      h.alasan.map((a) => [a.aturan, a.hasil]),
      [
        ["R11", "DITOLAK"],
        ["R15", "PERLU_REVISI"],
      ],
    );
  });

  test("kasus 3: skor sedang → PERLU REVISI lewat R5 → H5 → R14", () => {
    const h = jalankan(["F3", "F5", "F6", "F7", "F11"]);
    assert.equal(h.kesimpulan, "PERLU_REVISI");
    assert.ok(aturanAktif(h).includes("R5") && aturanAktif(h).includes("R14"));
    assert.ok(!aturanAktif(h).includes("R17"), "R17 tidak aktif karena H4 tidak ada");
  });

  test("kasus 4: syarat akademik belum terpenuhi → PERLU REVISI lewat R16", () => {
    const h = jalankan(["F3", "F4", "F6", "F13", "F11"]);
    assert.equal(h.kesimpulan, "PERLU_REVISI");
    assert.deepEqual(aturanAktif(h, 1), ["R3", "R4", "R8", "R16"]);
    assert.ok(!aturanAktif(h).includes("R17"));
  });

  test("kasus 5: Latar Belakang tidak ada → DITOLAK lewat R7 → H6 → R12", () => {
    const h = jalankan(["F8", "F9", "F10", "F12", "F11", "F13"]);
    assert.equal(h.kesimpulan, "DITOLAK");
    const r12 = h.langkah.find((l) => l.aturan === "R12");
    assert.equal(r12?.iterasi, 2);
    // R6 dan R7 sama-sama menghasilkan H6: aturan kedua dicatat tetapi tidak menambah fakta baru.
    assert.deepEqual(
      h.langkah.filter((l) => l.konsekuen === "H6").map((l) => [l.aturan, l.baru]),
      [
        ["R6", true],
        ["R7", false],
      ],
    );
  });

  test("kasus 6: judul sangat mirip → PERLU REVISI lewat R2 → H3 → R13", () => {
    const h = jalankan(["F2", "F3", "F4", "F6", "F7"]);
    assert.equal(h.kesimpulan, "PERLU_REVISI");
    assert.ok(aturanAktif(h).includes("R13"));
  });

  test("prioritas DITOLAK > PERLU REVISI > DITERIMA bila beberapa tujuan tercapai", () => {
    const tambahan: AturanMesin = { kode: "R99", urutan: 99, premis: ["F4"], konsekuen: "G1", penjelasan: "uji", aktif: true };
    const h = jalankan(["F1", "F4"], [...aturan, tambahan]);
    assert.ok(h.memoriKerja.includes("G1") && h.memoriKerja.includes("G3"));
    assert.equal(h.kesimpulan, "DITOLAK");
  });

  test("tanpa aturan yang menghasilkan tujuan → R0 (PERLU REVISI)", () => {
    const h = jalankan([]);
    assert.equal(h.kesimpulan, "PERLU_REVISI");
    assert.equal(h.memakaiR0, true);
    assert.equal(h.tujuan, null);
    assert.equal(h.alasan[0].aturan, "R0");
    assert.equal(h.jumlahIterasi, 0);
  });

  test("aturan nonaktif tidak dipakai", () => {
    const tanpaR17 = aturan.map((a) => (a.kode === "R17" ? { ...a, aktif: false } : a));
    const h = jalankan(["F3", "F4", "F6", "F7", "F11"], tanpaR17);
    assert.ok(!aturanAktif(h).includes("R17"));
    assert.equal(h.memakaiR0, true);
  });

  test("setiap aturan hanya aktif sekali dan inferensi berhenti pada titik tetap", () => {
    const siklus: AturanMesin[] = [
      { kode: "A", urutan: 1, premis: ["X"], konsekuen: "Y", penjelasan: "", aktif: true },
      { kode: "B", urutan: 2, premis: ["Y"], konsekuen: "X", penjelasan: "", aktif: true },
    ];
    const h = jalankanForwardChaining(["X"], siklus, []);
    assert.deepEqual(aturanAktif(h), ["A", "B"]);
    assert.equal(h.jumlahIterasi, 2);
  });

  test("urutan aturan mengikuti nomor urut, bukan urutan di array", () => {
    const terbalik = [...aturan].reverse();
    assert.deepEqual(aturanAktif(jalankan(["F3", "F4", "F6", "F7", "F11"], terbalik)), ["R3", "R4", "R8", "R17"]);
  });

  test("setiap kombinasi fakta dasar yang konsisten menghasilkan tepat satu kesimpulan", () => {
    // 3 pilihan duplikasi × 2 formula × 3 skor × 2 peminatan × 2 syarat × 2 Latar Belakang = 144 kasus.
    let jumlah = 0;
    for (const dup of [["F1"], ["F2"], ["F11"]])
      for (const formula of [["F3"], ["F10"]])
        for (const skor of [["F4"], ["F5"], ["F8"]])
          for (const peminatan of [["F6"], ["F12"]])
            for (const syarat of [["F7"], ["F13"]])
              for (const lb of [[], ["F9"]]) {
                const faktaBenar = [...dup, ...formula, ...skor, ...peminatan, ...syarat, ...lb];
                const h = jalankan(faktaBenar);
                const ideal = ["F11", "F3", "F4", "F6", "F7"].every((f) => faktaBenar.includes(f)) && lb.length === 0;
                const tolak = dup[0] === "F1" || skor[0] === "F8" || lb.length > 0;
                const harapan = tolak ? "DITOLAK" : ideal ? "DITERIMA" : "PERLU_REVISI";
                assert.equal(h.kesimpulan, harapan, faktaBenar.join(","));
                assert.equal(h.memakaiR0, false, `R0 tidak boleh dipakai untuk ${faktaBenar.join(",")}`);
                jumlah += 1;
              }
    assert.equal(jumlah, 144);
  });
});
