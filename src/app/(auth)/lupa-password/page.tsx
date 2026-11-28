import type { Metadata } from "next";
import { FormLupaPassword } from "@/components/auth/FormAuth";

export const metadata: Metadata = { title: "Lupa Password" };

export default function LupaPasswordPage() {
  return <FormLupaPassword />;
}
