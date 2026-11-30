import Link from "next/link";
import { CircleCheck, TriangleAlert } from "lucide-react";
import type { TingkatKemiripanIsi } from "@/lib/kemiripan-isi";
import type { RingkasanKemiripanIsi } from "@/server/syarat/isi";
import KartuLipat, { type NadaRingkasan } from "@/components/ui/KartuLipat";

const TINGKAT: Record<TingkatKemiripanIsi, { label: string; kartu: string; pil: string }> = {
  TINGGI: { label: "Isi sangat mirip", kartu: "border-red-200 bg-red-50 text-red-900", pil: "bg-red-600 text-white" },
  SEDANG: { label: "Isi cukup mirip", kartu: "border-amber-200 bg-amber-50 text-amber-900", pil: "bg-amber-500 text-white" },
  RENDAH: { label: "Topik berdekatan", kartu: "border-neutral-200 bg-neutral-50 text-neutral-800", pil: "bg-neutral-600 text-white" },
};

/** Kemiripan isi Bab 1 proposal dengan Bab 1 skripsi terdahulu dan pengajuan lain. Hanya informasi untuk Kaprodi. */
export default function KemiripanIsi({ data }: { data: RingkasanKemiripanIsi }) {
  const { adaTeks, jumlahBab1Terdahulu, jumlahPengajuanLain, hasil } = data;
  const tinggi = hasil.some((h) => h.tingkat === "TINGGI");
  const teratas = hasil[0];
  const [ringkasan, nada]: [string, NadaRingkasan] = !adaTeks
    ? ["Teks Bab 1 tidak tersedia", "netral"]
    : jumlahBab1Terdahulu + jumlahPengajuanLain === 0
      ? ["Belum ada Bab 1 pembanding", "waspada"]
      : !teratas
        ? ["Tidak ada Bab 1 lain yang isinya mirip", "baik"]
        : [
            `${hasil.length} Bab 1 mirip · tertinggi ${TINGKAT[teratas.tingkat].label.toLowerCase()} (topik ${teratas.kemiripan}%)`,
            tinggi ? "bahaya" : teratas.tingkat === "SEDANG" ? "waspada" : "netral",
          ];

  return (
    <KartuLipat judul="Kemiripan isi Bab 1" ringkasan={ringkasan} nada={nada} sorot={tinggi}>
      <p className="text-[13px] leading-relaxed text-neutral-600">
        Isi Bab 1 dibandingkan dengan{" "}
        <Link href="/judul-terdahulu" className="font-medium text-brand underline">
          {jumlahBab1Terdahulu} Bab 1 skripsi terdahulu
        </Link>{" "}
        dan {jumlahPengajuanLain} pengajuan lain. Kemiripan topik dihitung dari kata-kata penting, sedangkan kalimat sama
        menandai rangkaian 8 kata yang persis sama. Hanya informasi, tidak mengubah rekomendasi.
      </p>

      {!adaTeks ? (
        <p className="text-[13px] text-neutral-600">Teks Bab 1 pengajuan ini tidak tersedia, jadi isinya tidak bisa dibandingkan.</p>
      ) : jumlahBab1Terdahulu + jumlahPengajuanLain === 0 ? (
        <p className="text-[13px] text-amber-800">
          Belum ada Bab 1 pembanding. Unggah Bab 1 skripsi terdahulu di menu Referensi › Judul Terdahulu.
        </p>
      ) : hasil.length === 0 ? (
        <p className="flex items-center gap-2 text-[13px] text-green-800">
          <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
          Tidak ada Bab 1 lain yang isinya mirip.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {hasil.map((h) => {
            const t = TINGKAT[h.tingkat];
            return (
              <li key={h.id} className={`flex flex-col gap-2 rounded-lg border px-4 py-3 ${t.kartu}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${t.pil}`}>{t.label}</span>
                  <span className="text-xs">
                    Topik {h.kemiripan}% · Kalimat sama {h.tumpangTindih}%
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed font-medium">{h.judul}</p>
                <p className="text-xs opacity-80">{h.asal}</p>
                {h.cuplikan.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <p className="flex items-center gap-1.5 text-xs font-semibold">
                      <TriangleAlert className="size-3.5" aria-hidden="true" />
                      Contoh kalimat yang sama
                    </p>
                    <ul className="flex flex-col gap-1">
                      {h.cuplikan.map((c) => (
                        <li key={c} className="rounded bg-white/70 px-2 py-1 text-xs leading-relaxed italic">
                          “{c}”
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </KartuLipat>
  );
}
