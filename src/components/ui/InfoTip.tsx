import { useId } from "react";
import { Info } from "lucide-react";

type Props = {
  /** Keterangan yang muncul saat ikon disorot (hover), difokus (Tab), atau diketuk (layar sentuh). */
  teks: React.ReactNode;
  /** Sisi tempat keterangan menempel; pakai "kanan" bila ikon berada di tepi kanan kartu. */
  rata?: "kiri" | "kanan";
};

/**
 * Ikon ⓘ kecil pengganti paragraf penjelasan, supaya halaman tetap ringkas.
 * Tanpa JavaScript: muncul lewat CSS hover/focus, dan tetap terbaca pembaca layar lewat aria-describedby.
 */
export default function InfoTip({ teks, rata = "kiri" }: Props) {
  const id = useId();
  return (
    <span className="group relative inline-flex align-middle">
      <button
        type="button"
        aria-label="Keterangan"
        aria-describedby={id}
        className="inline-flex size-6 items-center justify-center rounded-full text-neutral-400 hover:text-neutral-700 focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:outline-none"
      >
        <Info className="size-4" aria-hidden="true" />
      </button>
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none invisible absolute top-full z-30 mt-1.5 w-72 max-w-[80vw] rounded-lg bg-neutral-900 px-3 py-2 text-left text-xs leading-relaxed font-normal tracking-normal text-white opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${
          rata === "kanan" ? "right-0" : "left-0"
        }`}
      >
        {teks}
      </span>
    </span>
  );
}
