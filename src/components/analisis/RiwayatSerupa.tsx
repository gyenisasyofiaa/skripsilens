import { CircleCheck, TriangleAlert } from "lucide-react";
import type { HasilDuplikasi, TingkatKemiripan } from "@/lib/rubrik-prodi";

const TINGKAT: Record<TingkatKemiripan, { label: string; kartu: string; pil: string }> = {
  IDENTIK: { label: "Sudah pernah diteliti", kartu: "border-red-200 bg-red-50 text-red-900", pil: "bg-red-600 text-white" },
  SANGAT_MIRIP: { label: "Sangat mirip", kartu: "border-amber-200 bg-amber-50 text-amber-900", pil: "bg-amber-500 text-white" },
  SERUPA: { label: "Topik serupa", kartu: "border-neutral-200 bg-neutral-50 text-neutral-800", pil: "bg-neutral-600 text-white" },
};

export function ringkasDuplikasi(daftar: HasilDuplikasi[]) {
  if (daftar.some((d) => d.tingkat === "IDENTIK")) {
    return {
      kelas: "border-red-300 bg-red-50 text-red-900",
      judul: "Judul ini sudah pernah diteliti mahasiswa sebelumnya",
      pengaruh:
        "Metode dan objeknya sama dengan judul terdahulu, sehingga rekomendasi akhir DITOLAK dengan alasan duplikasi. Nilai sinkron judul–isi tetap dihitung terpisah; minta mahasiswa mengganti objek, metode, atau sumber data.",
    };
  }
  if (daftar.some((d) => d.tingkat === "SANGAT_MIRIP")) {
    return {
      kelas: "border-amber-300 bg-amber-50 text-amber-900",
      judul: "Ada judul terdahulu yang sangat mirip",
      pengaruh:
        "Belum dianggap duplikat dan tidak mengubah rekomendasi, tetapi Kaprodi perlu memastikan kebaruannya (objek, data, atau metode yang berbeda).",
    };
  }
  if (daftar.length > 0) {
    return {
      kelas: "border-neutral-200 bg-neutral-50 text-neutral-800",
      judul: "Topik serupa pernah diteliti",
      pengaruh: "Hanya informasi dan tidak memengaruhi rekomendasi. Bisa dipakai mahasiswa sebagai referensi penelitian terdahulu.",
    };
  }
  return null;
}

/** Daftar judul terdahulu yang paling mirip, diurutkan dari yang paling mirip. Dipakai di detail dan form Analisis Baru. */
export default function RiwayatSerupa({ daftar, jumlahRepository }: { daftar: HasilDuplikasi[]; jumlahRepository: number }) {
  const ringkas = ringkasDuplikasi(daftar);
  if (!ringkas) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-[13px] text-green-800">
        <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
        Belum ada judul serupa di {jumlahRepository} judul repository prodi maupun di pengajuan lain.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className={`flex flex-col gap-1 rounded-lg border px-3 py-2.5 ${ringkas.kelas}`}>
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          {ringkas.judul}
        </p>
        <p className="text-[13px] leading-relaxed">
          <span className="font-semibold">Pengaruh ke rekomendasi: </span>
          {ringkas.pengaruh}
        </p>
      </div>
      <ol className="flex flex-col gap-2.5">
        {daftar.map((d, i) => {
          const t = TINGKAT[d.tingkat];
          return (
            <li key={`${d.id}-${i}`} className={`flex flex-col gap-1.5 rounded-lg border px-3 py-2.5 ${t.kartu}`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold tabular-nums">#{i + 1}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${t.pil}`}>{t.label}</span>
                <span className="text-xs font-semibold tabular-nums">Kemiripan {d.kemiripan}%</span>
              </div>
              <p className="text-[13px] font-medium leading-relaxed">{d.judul}</p>
              <dl className="grid gap-x-4 gap-y-0.5 text-xs sm:grid-cols-2">
                <Info label="Sumber" nilai={d.asal} />
                {d.peminatan && <Info label="Peminatan" nilai={d.peminatan} />}
                {d.status && <Info label="Status" nilai={d.status} />}
                <Info label="Metode sama" nilai={d.metodeBersama.length ? d.metodeBersama.join(", ") : "tidak"} />
                <Info
                  label="Objek sama"
                  nilai={d.objekSama ? `ya${d.objek ? ` (${d.objek})` : ""}` : d.objekLain ? `tidak (${d.objekLain})` : "tidak"}
                />
                {d.kataBersama.length > 0 && <Info label="Kata yang sama" nilai={d.kataBersama.slice(0, 8).join(", ")} lebar />}
              </dl>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Info({ label, nilai, lebar }: { label: string; nilai: string; lebar?: boolean }) {
  return (
    <div className={lebar ? "sm:col-span-2" : undefined}>
      <dt className="inline opacity-75">{label}: </dt>
      <dd className="inline">{nilai}</dd>
    </div>
  );
}
