"use client";

import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import StatusBadge from "@/components/analisis/StatusBadge";
import { LABEL_HASIL, type HasilPakar, type JenisFakta } from "@/lib/pakar/bawaan";
import { jalankanForwardChaining, ringkasJejak, type AturanMesin } from "@/lib/pakar/inferensi";

type FaktaSimulasi = { kode: string; jenis: JenisFakta; hasil: HasilPakar | null; deskripsi: string };

/** Fakta dasar yang saling meniadakan ditampilkan sebagai satu pilihan, supaya kombinasi selalu konsisten. */
const KELOMPOK: { label: string; pilihan: string[] }[] = [
  { label: "Duplikasi judul", pilihan: ["F11", "F2", "F1"] },
  { label: "Formula judul", pilihan: ["F3", "F10"] },
  { label: "Skor sinkron judul–isi", pilihan: ["F4", "F5", "F8"] },
  { label: "Peminatan", pilihan: ["F6", "F12"] },
  { label: "Syarat akademik", pilihan: ["F7", "F13"] },
];

const CONTOH: { label: string; fakta: Record<string, string>; f9?: boolean }[] = [
  { label: "Judul ideal", fakta: { "Duplikasi judul": "F11", "Formula judul": "F3", "Skor sinkron judul–isi": "F4", Peminatan: "F6", "Syarat akademik": "F7" } },
  { label: "Judul identik", fakta: { "Duplikasi judul": "F1", "Formula judul": "F10", "Skor sinkron judul–isi": "F4", Peminatan: "F6", "Syarat akademik": "F7" } },
  { label: "Skor sedang", fakta: { "Duplikasi judul": "F11", "Formula judul": "F3", "Skor sinkron judul–isi": "F5", Peminatan: "F6", "Syarat akademik": "F7" } },
  { label: "Syarat belum lengkap", fakta: { "Duplikasi judul": "F11", "Formula judul": "F3", "Skor sinkron judul–isi": "F4", Peminatan: "F6", "Syarat akademik": "F13" } },
];

export default function SimulasiPakar({ fakta, aturan }: { fakta: FaktaSimulasi[]; aturan: AturanMesin[] }) {
  const [pilihan, setPilihan] = useState<Record<string, string>>(CONTOH[0].fakta);
  const [tanpaLatarBelakang, setTanpaLatarBelakang] = useState(false);
  const [tambahan, setTambahan] = useState<Set<string>>(new Set());

  const deskripsi = new Map(fakta.map((f) => [f.kode, f.deskripsi]));
  const dikelompokkan = new Set([...KELOMPOK.flatMap((k) => k.pilihan), "F9"]);
  const faktaLain = fakta.filter((f) => f.jenis === "DASAR" && !dikelompokkan.has(f.kode));

  const faktaBenar = useMemo(
    () => [...Object.values(pilihan), ...(tanpaLatarBelakang ? ["F9"] : []), ...tambahan],
    [pilihan, tanpaLatarBelakang, tambahan],
  );
  const hasil = useMemo(() => jalankanForwardChaining(faktaBenar, aturan, fakta), [faktaBenar, aturan, fakta]);
  const iterasi = [...new Set(hasil.langkah.map((l) => l.iterasi))];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Contoh kasus">
          {CONTOH.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => {
                setPilihan(c.fakta);
                setTanpaLatarBelakang(Boolean(c.f9));
                setTambahan(new Set());
              }}
              className="min-h-9 rounded-full border border-neutral-300 px-3 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
            >
              {c.label}
            </button>
          ))}
        </div>
        {KELOMPOK.map((k) => (
          <fieldset key={k.label} className="flex flex-col gap-1.5">
            <legend className="mb-1 text-xs font-semibold text-neutral-700">{k.label}</legend>
            {k.pilihan
              .filter((kode) => deskripsi.has(kode))
              .map((kode) => (
                <label key={kode} className="flex min-h-9 cursor-pointer items-start gap-2 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs has-checked:border-brand has-checked:bg-brand/5">
                  <input
                    type="radio"
                    name={k.label}
                    checked={pilihan[k.label] === kode}
                    onChange={() => setPilihan((p) => ({ ...p, [k.label]: kode }))}
                    className="mt-0.5 accent-brand"
                  />
                  <span>
                    <span className="font-mono font-semibold">{kode}</span> {deskripsi.get(kode)}
                  </span>
                </label>
              ))}
          </fieldset>
        ))}
        <label className="flex min-h-9 cursor-pointer items-start gap-2 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs has-checked:border-brand has-checked:bg-brand/5">
          <input type="checkbox" checked={tanpaLatarBelakang} onChange={(e) => setTanpaLatarBelakang(e.target.checked)} className="mt-0.5 accent-brand" />
          <span>
            <span className="font-mono font-semibold">F9</span> {deskripsi.get("F9")}
          </span>
        </label>
        {faktaLain.map((f) => (
          <label key={f.kode} className="flex min-h-9 cursor-pointer items-start gap-2 rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs has-checked:border-brand has-checked:bg-brand/5">
            <input
              type="checkbox"
              checked={tambahan.has(f.kode)}
              onChange={(e) =>
                setTambahan((t) => {
                  const baru = new Set(t);
                  if (e.target.checked) baru.add(f.kode);
                  else baru.delete(f.kode);
                  return baru;
                })
              }
              className="mt-0.5 accent-brand"
            />
            <span>
              <span className="font-mono font-semibold">{f.kode}</span> {f.deskripsi}
            </span>
          </label>
        ))}
      </div>

      <div className="flex flex-col gap-3 self-start rounded-xl bg-neutral-50 p-4 lg:sticky lg:top-4" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-semibold text-neutral-900">Hasil inferensi</span>
          <StatusBadge status={hasil.kesimpulan} />
        </div>
        <p className="font-mono text-[12px] leading-relaxed break-words text-neutral-900">{ringkasJejak(hasil, LABEL_HASIL)}</p>
        {iterasi.map((i) => (
          <div key={i} className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-neutral-700">Iterasi {i}</span>
            <ul className="flex flex-col gap-1 border-l-2 border-neutral-200 pl-3">
              {hasil.langkah
                .filter((l) => l.iterasi === i)
                .map((l) => (
                  <li key={l.aturan} className="flex flex-wrap items-center gap-1 font-mono text-[11px] text-neutral-800">
                    <span className="font-semibold">{l.aturan}</span>: {l.premis.join(" ∧ ")}
                    <ArrowRight className="size-3" aria-label="maka" /> {l.konsekuen}
                    <span className="font-sans text-neutral-600">{deskripsi.get(l.konsekuen)}</span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
        <ul className="flex flex-col gap-1 border-t border-neutral-200 pt-2">
          {hasil.alasan.map((a) => (
            <li key={a.aturan} className="text-xs text-neutral-700">
              <span className="font-semibold">{a.aturan}</span> ({LABEL_HASIL[a.hasil]}): {a.penjelasan}
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-neutral-500">
          {hasil.jumlahIterasi} iterasi sampai titik tetap. Simulasi memakai basis aturan yang tersimpan saat halaman dibuka.
        </p>
      </div>
    </div>
  );
}
