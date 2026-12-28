"use client";

import { useActionState, useState } from "react";
import type { FormSonucu } from "@/app/actions/cariler";

/** Başarılı kayıttan sonra formu baştan kurar, hatada yazılanları korur (React form eylemi formu kendisi sıfırlar). */
export function useKorunanForm(eylem: (fd: FormData) => Promise<FormSonucu>) {
  const [durum, setDurum] = useState<{ anahtar: number; girdi: Record<string, string> }>({ anahtar: 0, girdi: {} });
  const [sonuc, action, bekliyor] = useActionState(async (_o: FormSonucu, fd: FormData) => {
    const yazilan: Record<string, string> = {};
    fd.forEach((v, k) => {
      if (typeof v === "string") yazilan[k] = v;
    });
    const s = await eylem(fd);
    setDurum((d) => ({ anahtar: d.anahtar + 1, girdi: s.basarili ? {} : yazilan }));
    return s;
  }, {});
  return { sonuc, action, bekliyor, anahtar: durum.anahtar, girdi: durum.girdi };
}
