import { Inbox, SearchX } from "lucide-react";

type KeadaanKosongProps = {
  judul: string;
  pesan: string;
  /** "kosong" saat belum ada data sama sekali, "tidak-ditemukan" saat hasil pencarian/filter kosong. */
  jenis?: "kosong" | "tidak-ditemukan";
  aksi?: React.ReactNode;
};

/** Tampilan informatif saat data kosong, bukan sekadar layar putih. */
export default function KeadaanKosong({ judul, pesan, jenis = "kosong", aksi }: KeadaanKosongProps) {
  const Ikon = jenis === "kosong" ? Inbox : SearchX;
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-10 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
        <Ikon className="size-5" aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-neutral-900">{judul}</p>
      <p className="max-w-md text-sm leading-relaxed text-neutral-600">{pesan}</p>
      {aksi && <div className="mt-2">{aksi}</div>}
    </div>
  );
}
