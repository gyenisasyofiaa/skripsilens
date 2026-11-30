import { Suspense } from "react";
import type { Metadata } from "next";
import { ArrowRight, Plus, Power, TriangleAlert } from "lucide-react";
import FormAturan from "@/components/pakar/FormAturan";
import FormFaktaAntara from "@/components/pakar/FormFaktaAntara";
import FormParameter from "@/components/pakar/FormParameter";
import SimulasiPakar from "@/components/pakar/SimulasiPakar";
import TombolTerapkan from "@/components/pakar/TombolTerapkan";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import Dialog from "@/components/ui/Dialog";
import TombolHapus from "@/components/ui/TombolHapus";
import { TombolKirim } from "@/components/ui/Form";
import { punyaIzin } from "@/lib/izin";
import { LABEL_HASIL } from "@/lib/pakar/bawaan";
import { bacaParameter, deskripsiDenganAmbang } from "@/lib/pakar/fakta";
import { periksaBasis } from "@/lib/pakar/validasi";
import { wajibIzin } from "@/server/auth/sesi";
import { prisma } from "@/server/db/client";
import { ambilBasisAturan, type AturanBasis, type FaktaBasis } from "@/server/pakar";
import { hapusAturan, hapusFaktaAntara, kembalikanBawaan, ubahStatusAturan } from "./actions";

export const metadata: Metadata = { title: "Basis Aturan" };

const formatTanggal = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

function Kartu({ judul, deskripsi, aksi, children }: { judul: string; deskripsi?: string; aksi?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-[15px] font-semibold text-neutral-900">{judul}</h2>
          {deskripsi && <p className="max-w-3xl text-[13px] leading-relaxed text-neutral-600">{deskripsi}</p>}
        </div>
        {aksi}
      </div>
      {children}
    </section>
  );
}

function Kode({ kode }: { kode: string }) {
  const warna = kode.startsWith("F")
    ? "bg-blue-100 text-blue-900"
    : kode.startsWith("H")
      ? "bg-violet-100 text-violet-900"
      : kode.startsWith("G")
        ? "bg-neutral-900 text-white"
        : "bg-amber-100 text-amber-900";
  return <span className={`inline-flex rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold ${warna}`}>{kode}</span>;
}

function saranKode(daftar: { kode: string }[], awalan: string) {
  const angka = daftar.map((d) => Number(d.kode.slice(1))).filter(Number.isFinite);
  return `${awalan}${Math.max(0, ...angka) + 1}`;
}

function TabelAturan({
  aturan,
  fakta,
  bolehUbah,
  deskripsi,
}: {
  aturan: AturanBasis[];
  fakta: FaktaBasis[];
  bolehUbah: boolean;
  deskripsi: Map<string, string>;
}) {
  const opsi = fakta.map((f) => ({ kode: f.kode, jenis: f.jenis, deskripsi: deskripsi.get(f.kode) ?? f.deskripsi }));
  const tahap = (a: AturanBasis) => (fakta.find((f) => f.kode === a.konsekuen)?.jenis === "TUJUAN" ? 2 : 1);
  // Nomor urut berlanjut dari Tahap 1 ke Tahap 2, sesuai urutan tampil.
  const nomor = new Map([1, 2].flatMap((t) => aturan.filter((a) => tahap(a) === t)).map((a, i) => [a.id, i + 1]));

  return (
    <div className="flex flex-col gap-5">
      {[1, 2].map((t) => (
        <div key={t} className="flex flex-col gap-2">
          <h3 className="text-[13px] font-semibold text-neutral-900">
            {t === 1 ? "Tahap 1 · fakta dasar → fakta antara" : "Tahap 2 · fakta antara → kesimpulan"}
          </h3>
          <ol className="flex flex-col divide-y divide-neutral-100 rounded-lg border border-neutral-200">
            {aturan
              .filter((a) => tahap(a) === t)
              .map((a) => (
                <li key={a.id} className={`flex items-start gap-2 px-3 py-2.5 ${a.aktif ? "" : "bg-neutral-50 opacity-60"}`}>
                  <span className="w-6 shrink-0 pt-0.5 text-right text-xs text-neutral-500 tabular-nums">{nomor.get(a.id)}.</span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-1 text-xs">
                      <Kode kode={a.kode} />
                      <span className="text-neutral-600">IF</span>
                      {a.premis.map((p, i) => (
                        <span key={p} className="inline-flex items-center gap-1">
                          {i > 0 && <span className="text-neutral-500">∧</span>}
                          <Kode kode={p} />
                        </span>
                      ))}
                      <span className="text-neutral-600">THEN</span>
                      <Kode kode={a.konsekuen} />
                      <span className="text-neutral-700">{deskripsi.get(a.konsekuen)}</span>
                      {!a.aktif && <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[11px] text-neutral-700">nonaktif</span>}
                    </span>
                    <span className="text-xs text-neutral-600">{a.penjelasan}</span>
                  </div>
                  {bolehUbah && (
                    <>
                      <form action={ubahStatusAturan.bind(null, a.id, !a.aktif)}>
                        <TombolKirim varian="garis" className="min-h-9! px-2.5! text-xs" ikon={<Power className="size-3.5" aria-hidden="true" />}>
                          {a.aktif ? "Nonaktifkan" : "Aktifkan"}
                        </TombolKirim>
                      </form>
                      <Dialog judul={`Ubah aturan ${a.kode}`} label={`Ubah aturan ${a.kode}`}>
                        <FormAturan fakta={opsi} awal={a} />
                      </Dialog>
                      <TombolHapus
                        aksi={hapusAturan}
                        data={{ id: a.id }}
                        label={`Hapus aturan ${a.kode}`}
                        judul={`Hapus aturan ${a.kode}?`}
                        pesan="Aturan ini tidak lagi dipakai mesin inferensi. Versi lama tetap tersimpan di riwayat."
                      />
                    </>
                  )}
                </li>
              ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

async function IsiBasisAturan() {
  const pengguna = await wajibIzin("aturan:lihat");
  const bolehUbah = punyaIzin(pengguna.peran, "aturan:kelola");
  const [basis, versi, riwayat] = await Promise.all([
    ambilBasisAturan(),
    prisma.versiBasisAturan.findFirst({ orderBy: { nomor: "desc" }, select: { nomor: true } }),
    prisma.versiBasisAturan.findMany({
      orderBy: { nomor: "desc" },
      take: 10,
      select: { id: true, nomor: true, catatan: true, dibuatPada: true, dibuatOleh: { select: { nama: true } }, _count: { select: { inferensi: true } } },
    }),
  ]);
  // Versi pertama dibuat saat inferensi pertama kali dijalankan (lihat ambilVersiTerbaru).
  const nomorVersi = versi?.nomor ?? 0;
  const jumlahKedaluwarsa = await prisma.hasilInferensi.count({
    where: { pengajuan: { arsip: false }, versi: { nomor: { lt: nomorVersi } } },
  });

  const parameter = bacaParameter(Object.fromEntries(basis.fakta.map((f) => [f.kode, f.parameter])));
  const deskripsi = new Map(basis.fakta.map((f) => [f.kode, deskripsiDenganAmbang(f.kode, f.deskripsi, parameter)]));
  const peringatan = periksaBasis(basis.aturan, basis.fakta);
  const dasar = basis.fakta.filter((f) => f.jenis === "DASAR");
  const antara = basis.fakta.filter((f) => f.jenis === "ANTARA");
  const tujuan = basis.fakta.filter((f) => f.jenis === "TUJUAN");
  const dipakai = new Set(basis.aturan.flatMap((a) => [...a.premis, a.konsekuen]));
  const opsi = basis.fakta.map((f) => ({ kode: f.kode, jenis: f.jenis, deskripsi: deskripsi.get(f.kode) ?? f.deskripsi }));
  const urutanBerikut = Math.max(0, ...basis.aturan.map((a) => a.urutan)) + 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 bg-white px-5 py-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-semibold text-neutral-900">
            Basis aturan {nomorVersi ? `versi ${nomorVersi}` : "bawaan"} · {basis.aturan.filter((a) => a.aktif).length} aturan aktif · {basis.fakta.length} fakta
          </span>
          <span className="text-xs text-neutral-600">
            {jumlahKedaluwarsa > 0
              ? `${jumlahKedaluwarsa} judul aktif masih memakai versi lama dan sedang/akan dihitung ulang.`
              : "Semua judul aktif sudah memakai versi terbaru."}
          </span>
        </div>
        {bolehUbah && (
          <>
            <TombolTerapkan />
            <TombolHapus
              aksi={kembalikanBawaan}
              tampilan="teks"
              label="Kembalikan ke aturan bawaan"
              labelKonfirmasi="Ya, kembalikan"
              judul="Kembalikan basis aturan ke bawaan?"
              pesan="Semua aturan dan fakta antara buatan sendiri diganti dengan R1–R17 dan H1–H8 bawaan. Ambang fakta kembali ke nilai awal. Versi sekarang tetap tersimpan di riwayat."
            />
          </>
        )}
      </div>

      {peringatan.length > 0 && (
        <ul className="flex flex-col gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          {peringatan.map((p) => (
            <li key={p} className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {p}
            </li>
          ))}
        </ul>
      )}

      <Kartu
        judul="Basis aturan (IF–THEN)"
        deskripsi="Mesin inferensi forward chaining mencocokkan fakta dengan aturan aktif secara berurutan per iterasi sampai tidak ada aturan baru yang aktif. Bila beberapa kesimpulan tercapai, dipilih prioritas tertinggi: DITOLAK > PERLU REVISI > DITERIMA. Bila tidak ada, dipakai R0 (PERLU REVISI)."
        aksi={
          bolehUbah && (
            <Dialog judul="Tambah aturan" label="Tambah aturan" tampilan="utama" ikon={<Plus className="size-4" aria-hidden="true" />}>
              <FormAturan fakta={opsi} saran={{ kode: saranKode(basis.aturan, "R"), urutan: urutanBerikut }} />
            </Dialog>
          )
        }
      >
        <TabelAturan aturan={basis.aturan} fakta={basis.fakta} bolehUbah={bolehUbah} deskripsi={deskripsi} />
      </Kartu>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Kartu judul="Fakta dasar (F)" deskripsi="Dihasilkan modul NLP (text similarity, formula judul, skor sinkron LLM, peminatan) dan checklist syarat akademik. Logikanya ada di kode; ambangnya bisa diubah di bawah.">
          <ul className="flex flex-col gap-1.5">
            {dasar.map((f) => (
              <li key={f.kode} className="flex items-start gap-2 text-[13px] text-neutral-800">
                <Kode kode={f.kode} />
                <span>{deskripsi.get(f.kode)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-neutral-100 pt-4">
            <h3 className="mb-3 text-[13px] font-semibold text-neutral-900">Ambang fakta dasar</h3>
            <FormParameter awal={parameter} bolehUbah={bolehUbah} />
          </div>
        </Kartu>

        <div className="flex flex-col gap-6">
          <Kartu
            judul="Fakta antara (H)"
            deskripsi="Kesimpulan sementara hasil aturan tahap 1, dipakai sebagai premis aturan tahap 2."
            aksi={
              bolehUbah && (
                <Dialog judul="Tambah fakta antara" label="Tambah fakta" tampilan="tombol" ikon={<Plus className="size-4" aria-hidden="true" />}>
                  <FormFaktaAntara saranKode={saranKode(antara, "H")} />
                </Dialog>
              )
            }
          >
            <ul className="flex flex-col divide-y divide-neutral-100">
              {antara.map((f) => (
                <li key={f.kode} className="flex items-center gap-2 py-1.5 text-[13px] text-neutral-800">
                  <Kode kode={f.kode} />
                  <span className="flex-1">{f.deskripsi}</span>
                  {bolehUbah && (
                    <>
                      <Dialog judul={`Ubah fakta ${f.kode}`} label={`Ubah fakta ${f.kode}`}>
                        <FormFaktaAntara awal={f} />
                      </Dialog>
                      {!dipakai.has(f.kode) && (
                        <TombolHapus
                          aksi={hapusFaktaAntara}
                          data={{ id: f.id }}
                          label={`Hapus fakta ${f.kode}`}
                          judul={`Hapus fakta ${f.kode}?`}
                          pesan="Fakta ini tidak dipakai aturan mana pun."
                        />
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </Kartu>

          <Kartu judul="Kesimpulan (G)">
            <ul className="flex flex-col gap-1.5">
              {tujuan.map((f) => (
                <li key={f.kode} className="flex items-center gap-2 text-[13px] text-neutral-800">
                  <Kode kode={f.kode} />
                  <ArrowRight className="size-3.5 text-neutral-500" aria-hidden="true" />
                  <span className="font-semibold">{f.hasil ? LABEL_HASIL[f.hasil] : f.deskripsi}</span>
                </li>
              ))}
            </ul>
          </Kartu>
        </div>
      </div>

      <Kartu
        judul="Simulasi"
        deskripsi="Pilih fakta dasar untuk melihat jalannya forward chaining dengan basis aturan saat ini, tanpa menyimpan apa pun. Cocok untuk menguji aturan baru dan untuk pengujian black-box."
      >
        <SimulasiPakar
          fakta={basis.fakta.map((f) => ({ kode: f.kode, jenis: f.jenis, hasil: f.hasil ?? null, deskripsi: deskripsi.get(f.kode) ?? f.deskripsi }))}
          aturan={basis.aturan.map(({ kode, urutan, premis, konsekuen, penjelasan, aktif }) => ({ kode, urutan, premis, konsekuen, penjelasan, aktif }))}
        />
      </Kartu>

      <Kartu judul="Riwayat versi" deskripsi="Setiap perubahan membuat versi baru. Hasil inferensi menyimpan nomor versinya, jadi alasan lama tetap bisa dijelaskan.">
        <ol className="flex flex-col divide-y divide-neutral-100">
          {riwayat.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2 text-[13px]">
              <span className="font-semibold text-neutral-900">Versi {v.nomor}</span>
              <span className="flex-1 text-neutral-700">{v.catatan ?? "—"}</span>
              <span className="text-xs text-neutral-600">
                {formatTanggal.format(v.dibuatPada)} WIB{v.dibuatOleh ? ` · ${v.dibuatOleh.nama}` : ""} · dipakai {v._count.inferensi} judul
              </span>
            </li>
          ))}
        </ol>
      </Kartu>
    </div>
  );
}

function Kerangka() {
  return (
    <div className="flex flex-col gap-6" aria-hidden="true">
      <div className="h-16 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
      <div className="h-96 animate-pulse rounded-xl border border-neutral-200 bg-neutral-100" />
    </div>
  );
}

export default function BasisAturanPage() {
  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-2">
        <Breadcrumbs item={[{ label: "Basis Aturan" }]} />
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Basis Aturan Sistem Pakar</h1>
        <p className="max-w-3xl text-[15px] leading-relaxed text-neutral-600">
          Rekomendasi ACC judul ditarik dengan metode forward chaining dari fakta hasil analisis. Kaprodi dapat melihat, mengubah,
          dan menguji aturan di sini.
        </p>
      </header>
      <Suspense fallback={<Kerangka />}>
        <IsiBasisAturan />
      </Suspense>
    </div>
  );
}
