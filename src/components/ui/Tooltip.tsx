import { useId } from "react";

type Props = {
  /** Keterangan yang muncul di bawah teks saat disorot (hover), difokus (Tab), atau diketuk (layar sentuh). */
  teks: string;
  /** Teks pemicu, biasanya judul halaman atau judul bagian. */
  children: React.ReactNode;
};

/**
 * Judul bergaris bawah titik-titik yang menampilkan keterangan kecil saat disorot,
 * pengganti paragraf penjelasan supaya halaman tetap ringkas.
 * Tanpa JavaScript: muncul lewat CSS hover/focus, dan tetap terbaca pembaca layar lewat aria-describedby.
 */
export default function Tooltip({ teks, children }: Props) {
  const id = useId();
  return (
    <span className="group relative inline-block">
      <span
        tabIndex={0}
        aria-describedby={id}
        className="cursor-help underline decoration-neutral-300 decoration-dotted decoration-1 underline-offset-4 outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-brand/30"
      >
        {children}
      </span>
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none invisible absolute top-full left-0 z-30 mt-2 w-72 max-w-[80vw] rounded-lg bg-neutral-900 px-3 py-2 text-left text-xs leading-relaxed font-normal tracking-normal text-white opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        {teks}
      </span>
    </span>
  );
}
