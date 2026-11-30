"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, RefreshCw, Save } from "lucide-react";
import { periksaSinkron, terapkanSinkronRepository, type StateSinkron } from "@/app/(dashboard)/judul-terdahulu/actions";
import { tampilkanToast } from "@/components/ui/Toast";

/** Ambil judul langsung dari repository prodi: periksa dulu (pratinjau), lalu simpan. */
export default function SinkronRepository({ url }: { url: string }) {
  const [state, setState] = useState<StateSinkron>({ status: "awal" });
  const [langkah, setLangkah] = useState<"periksa" | "simpan" | null>(null);
  const [, mulai] = useTransition();
  const p = state.pratinjau;

  function jalankan(jenis: "periksa" | "simpan") {
    setLangkah(jenis);
    mulai(async () => {
      const hasil = jenis === "periksa" ? await periksaSinkron() : await terapkanSinkronRepository();
      setLangkah(null);
      if (hasil.status === "gagal" || jenis === "simpan") {
        tampilkanToast(hasil.pesan ?? "Selesai.", hasil.status === "gagal" ? "gagal" : "berhasil");
      }
      setState(jenis === "simpan" && hasil.status === "berhasil" ? { status: "awal" } : hasil);
    });
  }

  const tombol = "flex min-h-10 items-center justify-center gap-2 self-start rounded-lg px-4 text-sm font-semibold disabled:opacity-70";

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] leading-relaxed text-neutral-600">
        Ambil semua judul terbaru dari{" "}
        <a href={url} target="_blank" rel="noreferrer" className="font-medium text-brand underline">
          repository prodi
        </a>
        , termasuk yang berstatus Sudah Wisuda. Judul baru ditambahkan, peminatan dan status judul lama diperbarui. Tidak
        ada judul yang dihapus.
      </p>

      {state.status === "gagal" && state.pesan && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">
          {state.pesan}
        </p>
      )}

      {p && (
        <div className="flex flex-col gap-2 rounded-lg bg-neutral-50 p-3 text-[13px] leading-relaxed text-neutral-800">
          <p>
            Di repository: <strong>{p.total.toLocaleString("id-ID")} judul</strong>. Akan ditambahkan{" "}
            <strong>{p.baru}</strong>, diperbarui <strong>{p.ubah}</strong>, sudah sama {p.tetap}.
          </p>
          {p.dariKataKunci > 0 && (
            <p className="text-xs text-neutral-600">
              {p.dariKataKunci} judul tidak berlabel peminatan di repository, jadi peminatannya ditentukan dari kata kunci.
            </p>
          )}
          <p className="text-xs text-neutral-600">
            {p.perPeminatan.map(([n, j]) => `${n} ${j}`).join(" · ")}
            <br />
            {p.perStatus.map(([n, j]) => `${n} ${j}`).join(" · ")}
          </p>
          {p.contohBaru.length > 0 && (
            <details>
              <summary className="cursor-pointer text-xs font-semibold">Contoh judul baru</summary>
              <ul className="mt-1 list-disc pl-5 text-xs">
                {p.contohBaru.map((j) => (
                  <li key={j}>{j}</li>
                ))}
              </ul>
            </details>
          )}
          {p.contohUbah.length > 0 && (
            <details>
              <summary className="cursor-pointer text-xs font-semibold">Contoh judul yang diperbarui</summary>
              <ul className="mt-1 list-disc pl-5 text-xs">
                {p.contohUbah.map((u) => (
                  <li key={u.judul}>
                    {u.judul} <span className="text-neutral-600">({u.ringkas.join("; ")})</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => jalankan("periksa")}
          disabled={langkah !== null}
          className={`${tombol} border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50`}
        >
          {langkah === "periksa" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
          {langkah === "periksa" ? "Memeriksa..." : p ? "Periksa ulang" : "Periksa repository"}
        </button>
        {p && p.baru + p.ubah > 0 && (
          <button
            type="button"
            onClick={() => jalankan("simpan")}
            disabled={langkah !== null}
            className={`${tombol} bg-brand text-white hover:bg-brand-hover`}
          >
            {langkah === "simpan" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            {langkah === "simpan" ? "Menyimpan..." : "Simpan perubahan"}
          </button>
        )}
      </div>
    </div>
  );
}
