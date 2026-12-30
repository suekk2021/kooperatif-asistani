"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { FormSonucu } from "@/app/actions/cariler";
import { dokumKaydet, dokumSil } from "@/app/actions/hesap-dokumu";
import { FormMesaji } from "@/components/FormMesaji";
import { useKorunanForm } from "@/components/personel/useKorunanForm";
import { sayiGirdi } from "@/lib/imece";
import type { DokumHesabi, DokumSatiri } from "@/types/database";

export function DokumFormu({ hesap, bugun, satir, donus }: { hesap: DokumHesabi; bugun: string; satir?: DokumSatiri; donus: string }) {
  const router = useRouter();
  const { sonuc, action, bekliyor, anahtar, girdi } = useKorunanForm(async (fd) => {
    const r = await dokumKaydet(hesap, satir?.id ?? null, fd);
    if (r.basarili && satir) router.push(donus);
    return r;
  });
  const [silme, setSilme] = useState<FormSonucu>({});
  const [siliniyor, basla] = useTransition();
  return (
    <form action={action} className="kart-ic" key={anahtar}>
      <div className="form-satir">
        <div className="alan">
          <label htmlFor="tarih">Tarih *</label>
          <input id="tarih" name="tarih" type="date" required max={bugun} defaultValue={girdi.tarih ?? satir?.tarih ?? bugun} />
        </div>
        <div className="alan" style={{ flex: "3 1 260px" }}>
          <label htmlFor="aciklama">Açıklama *</label>
          <input id="aciklama" name="aciklama" required autoComplete="off" defaultValue={girdi.aciklama ?? satir?.aciklama ?? ""} />
        </div>
        <div className="alan">
          <label htmlFor="gelen">Gelen (₺)</label>
          <input id="gelen" name="gelen" inputMode="decimal" autoComplete="off" defaultValue={girdi.gelen ?? sayiGirdi(satir?.gelen || null)} />
        </div>
        <div className="alan">
          <label htmlFor="giden">Giden (₺)</label>
          <input id="giden" name="giden" inputMode="decimal" autoComplete="off" defaultValue={girdi.giden ?? sayiGirdi(satir?.giden || null)} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
        <button type="submit" className="btn btn-ana" disabled={bekliyor || siliniyor}>
          {bekliyor ? "Kaydediliyor…" : satir ? "Düzeltmeyi kaydet" : "Satırı ekle"}
        </button>
        {satir && (
          <>
            <button type="button" className="btn btn-cizgi" onClick={() => router.push(donus)}>
              Vazgeç
            </button>
            <button
              type="button"
              className="btn btn-cizgi"
              disabled={bekliyor || siliniyor}
              onClick={() => {
                if (!confirm("Bu satır silinsin mi?")) return;
                basla(async () => {
                  const r = await dokumSil(satir.id);
                  setSilme(r);
                  if (r.basarili) router.push(donus);
                });
              }}
            >
              Satırı sil
            </button>
          </>
        )}
      </div>
      <FormMesaji sonuc={silme.hata ? silme : sonuc} />
    </form>
  );
}
