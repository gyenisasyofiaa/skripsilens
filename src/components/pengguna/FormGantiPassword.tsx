"use client";

import { useActionState } from "react";
import { gantiPassword } from "@/app/(dashboard)/akun/actions";
import { KolomPassword } from "@/components/auth/FormAuth";
import { TombolKirim } from "@/components/ui/Form";
import { useToastHasil } from "@/components/ui/Toast";
import { STATE_AWAL } from "@/lib/validasi";

export default function FormGantiPassword() {
  const [state, kirim] = useActionState(gantiPassword, STATE_AWAL);
  useToastHasil(state);
  return (
    <form action={kirim} className="flex flex-col gap-4">
      <KolomPassword label="Password lama" name="passwordLama" autoComplete="current-password" galat={state.galat?.passwordLama} />
      <KolomPassword label="Password baru" name="password" autoComplete="new-password" galat={state.galat?.password} />
      <KolomPassword label="Ulangi password baru" name="konfirmasi" autoComplete="new-password" galat={state.galat?.konfirmasi} />
      <p className="text-xs text-neutral-600">Minimal 8 karakter, berisi huruf dan angka.</p>
      <TombolKirim memproses="Menyimpan..." className="self-start">
        Ganti password
      </TombolKirim>
    </form>
  );
}
