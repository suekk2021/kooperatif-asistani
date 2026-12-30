"use client";

import { useState, useTransition } from "react";
import type { FormSonucu } from "@/app/actions/cariler";
import { degerlendirmeKaydet, type DegerlendirmeSatiri } from "@/app/actions/personel";
import { FormMesaji } from "@/components/FormMesaji";
import { PERFORMANS_BASLIKLARI, performansOrtalamasi } from "@/lib/personel";
import type { PerformansBasligi } from "@/types/database";

export type PerformansKisi = { ad: string; uretim: string; satir: DegerlendirmeSatiri };

const ayni = (a: DegerlendirmeSatiri, b: DegerlendirmeSatiri) =>
  PERFORMANS_BASLIKLARI.every((x) => a[x.kod] === b[x.kod]) && (a.notu ?? "").trim() === (b.notu ?? "").trim();

export function PerformansTablosu({ ay, kisiler }: { ay: string; kisiler: PerformansKisi[] }) {
  const [kayitli, setKayitli] = useState(() => kisiler.map((k) => k.satir));
  const [satirlar, setSatirlar] = useState(kayitli);
  const [sonuc, setSonuc] = useState<FormSonucu>({});
  const [bekliyor, basla] = useTransition();
  const degisen = satirlar.filter((s, i) => !ayni(s, kayitli[i]));

  function degistir(i: number, yeni: Partial<Record<PerformansBasligi, number | null>> & { notu?: string }) {
    setSonuc({});
    setSatirlar((l) => l.map((s, j) => (j === i ? { ...s, ...yeni } : s)));
  }

  function kaydet() {
    basla(async () => {
      const s = await degerlendirmeKaydet(ay, degisen);
      setSonuc(s);
      if (s.basarili) setKayitli(satirlar);
    });
  }

  return (
    <>
      <div className="tablo-kutu">
        <table className="kart-tablo">
          <thead>
            <tr>
              <th>Personel</th>
              {PERFORMANS_BASLIKLARI.map((b) => (
                <th key={b.kod}>{b.ad}</th>
              ))}
              <th className="sag">Ortalama</th>
              <th>Not</th>
            </tr>
          </thead>
          <tbody>
            {satirlar.map((s, i) => (
              <tr key={s.personel_id}>
                <td>
                  {kisiler[i].ad}
                  {kisiler[i].uretim && (
                    <small className="soluk" style={{ display: "block" }}>
                      Bu ay: {kisiler[i].uretim}
                    </small>
                  )}
                </td>
                {PERFORMANS_BASLIKLARI.map((b) => (
                  <td key={b.kod} data-label={b.ad}>
                    <select
                      value={s[b.kod] ?? ""}
                      onChange={(e) => degistir(i, { [b.kod]: e.target.value ? Number(e.target.value) : null })}
                      aria-label={`${kisiler[i].ad}: ${b.ad}`}
                    >
                      <option value="">—</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </td>
                ))}
                <td className="sag num" data-label="Ortalama">
                  {performansOrtalamasi(s)?.toLocaleString("tr-TR", { maximumFractionDigits: 1 }) ?? ""}
                </td>
                <td data-label="Not">
                  <input
                    value={s.notu ?? ""}
                    onChange={(e) => degistir(i, { notu: e.target.value })}
                    style={{ minWidth: 180 }}
                    aria-label={`${kisiler[i].ad}: not`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="kart-ic" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn btn-ana" onClick={kaydet} disabled={bekliyor || degisen.length === 0}>
          {bekliyor ? "Kaydediliyor…" : degisen.length ? `Kaydet (${degisen.length} kişi)` : "Kaydet"}
        </button>
        <FormMesaji sonuc={sonuc} />
      </div>
    </>
  );
}
