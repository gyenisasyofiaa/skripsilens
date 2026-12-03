"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { ubahProfil } from "@/app/(dashboard)/akun/actions";
import { KolomPassword } from "@/components/auth/FormAuth";
import { Kolom, TombolKirim } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { STATE_AWAL } from "@/lib/validasi";

export default function FormProfil({ awal }: { awal: { nama: string; email: string } }) {
  const [state, kirim] = useActionState(ubahProfil, STATE_AWAL);
  useToastHasil(state);
  const v = state.status === "gagal" ? state.nilai : undefined;
  const g = state.galat;

  return (
    <form action={kirim} noValidate className="flex flex-col gap-4">
      <Kolom label="Nama lengkap" name="nama" required maxLength={100} defaultValue={v?.nama ?? awal.nama} galat={g?.nama} />
      <Kolom
        label="Email"
        name="email"
        type="email"
        required
        autoComplete="email"
        defaultValue={v?.email ?? awal.email}
        galat={g?.email}
        petunjuk="Dipakai untuk masuk."
      />
      <KolomPassword label="Password saat ini" name="passwordSaatIni" autoComplete="current-password" galat={g?.passwordSaatIni} />
      <TombolKirim memproses="Menyimpan..." className="self-start" ikon={<Save className="size-4" aria-hidden="true" />}>
        Simpan profil
      </TombolKirim>
    </form>
  );
}
