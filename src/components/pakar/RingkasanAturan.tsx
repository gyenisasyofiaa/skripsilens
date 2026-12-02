import Link from "next/link";
import { ArrowRight } from "lucide-react";
import StatusBadge from "@/components/analisis/StatusBadge";
import { PRIORITAS_HASIL, type HasilPakar } from "@/lib/pakar/bawaan";
import { ambilBasisAturan } from "@/server/pakar";
import InfoTip from "@/components/ui/InfoTip";

/**
 * Ringkasan aturan yang langsung menghasilkan kesimpulan (G1–G3), dibaca dari basis aturan di
 * database sehingga selalu sama dengan yang dipakai mesin inferensi.
 */
export default async function RingkasanAturan() {
  const basis = await ambilBasisAturan();
  const hasilPerKode = new Map(basis.fakta.filter((f) => f.hasil).map((f) => [f.kode, f.hasil as HasilPakar]));
  const aktif = basis.aturan.filter((a) => a.aktif);
  const urutanHasil = (Object.keys(PRIORITAS_HASIL) as HasilPakar[]).sort((a, b) => PRIORITAS_HASIL[a] - PRIORITAS_HASIL[b]);

  return (
    <section className="flex flex-col gap-3.5 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold text-neutral-900">
          Aturan rekomendasi
          <InfoTip
            rata="kanan"
            teks="Sistem pakar forward chaining. Bila beberapa kesimpulan tercapai, dipakai yang prioritasnya tertinggi: DITOLAK > PERLU REVISI > DITERIMA. Bila tidak ada, hasilnya PERLU REVISI (R0)."
          />
        </h2>
      </div>
      <ul className="flex flex-col gap-4">
        {urutanHasil.map((hasil) => {
          const daftar = aktif.filter((a) => hasilPerKode.get(a.konsekuen) === hasil);
          return (
            <li key={hasil} className="flex flex-col items-start gap-1.5">
              <StatusBadge status={hasil} />
              {daftar.length === 0 ? (
                <p className="text-[13px] text-neutral-600">Tidak ada aturan aktif.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {daftar.map((a) => (
                    <li key={a.id} className="text-[13px] leading-relaxed text-neutral-700">
                      <span className="font-mono text-xs font-semibold text-neutral-900">{a.kode}</span> {a.penjelasan}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <Link href="/basis-aturan" className="inline-flex items-center gap-1 self-start text-[13px] font-medium text-brand hover:underline">
        Lihat basis aturan lengkap
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}
