"use client";

import { useActionState } from "react";
import type { FormSonucu } from "@/app/actions/cariler";
import { subeEkle, subeGuncelle } from "@/app/actions/subeler";
import { FormMesaji } from "@/components/FormMesaji";
import type { CariSubesi, Il } from "@/types/database";

function IlSecimi({ iller, deger, id }: { iller: Il[]; deger?: number; id?: string }) {
  return (
    <select id={id} name="il_kodu" required defaultValue={deger ? String(deger) : ""} aria-label="İl">
      <option value="">İl seçin</option>
      {iller.map((il) => (
        <option key={il.kod} value={il.kod}>
          {il.ad}
        </option>
      ))}
    </select>
  );
}

/** Müşteri kartında ve satış formunda kullanılır; eklenen şube onEklendi ile geri verilir. */
export function YeniSubeFormu({ cariId, iller, onEklendi }: { cariId: string; iller: Il[]; onEklendi?: (s: CariSubesi) => void }) {
  const [sonuc, action, bekliyor] = useActionState(async (_o: FormSonucu, fd: FormData) => {
    const s = await subeEkle(cariId, fd);
    if (s.sube) onEklendi?.(s.sube);
    return s;
  }, {});
  return (
    <form action={action}>
      <div className="form-satir">
        <div className="alan" style={{ flex: "1 1 140px" }}>
          <label htmlFor={`sube-kod-${cariId}`}>Kısa tanım (kod) *</label>
          <input id={`sube-kod-${cariId}`} name="kod" required maxLength={60} placeholder="AMS-MERKEZ" autoComplete="off" />
        </div>
        <div className="alan" style={{ flex: "3 1 260px" }}>
          <label htmlFor={`sube-adres-${cariId}`}>Açık tanım (adres) *</label>
          <input id={`sube-adres-${cariId}`} name="adres" required maxLength={500} placeholder="Migros Amasya Merkez, Atatürk Cd. No 1, Merkez" autoComplete="off" />
        </div>
        <div className="alan" style={{ flex: "1 1 150px" }}>
          <label htmlFor={`sube-il-${cariId}`}>İl *</label>
          <IlSecimi iller={iller} id={`sube-il-${cariId}`} />
        </div>
      </div>
      <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button type="submit" className="btn btn-ana" disabled={bekliyor}>
          {bekliyor ? "Kaydediliyor…" : "Şubeyi ekle"}
        </button>
        <FormMesaji sonuc={sonuc} />
      </div>
    </form>
  );
}

export function SubeSatiri({ sube, iller }: { sube: CariSubesi; iller: Il[] }) {
  const [sonuc, action, bekliyor] = useActionState(async (_o: FormSonucu, fd: FormData) => subeGuncelle(sube.id, sube.cari_id, fd), {});
  return (
    <tr style={sube.aktif ? undefined : { opacity: 0.6 }}>
      <td>
        <form action={action} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <input name="kod" required maxLength={60} defaultValue={sube.kod} style={{ flex: "1 1 120px" }} aria-label="Kısa tanım" />
          <input name="adres" required maxLength={500} defaultValue={sube.adres} style={{ flex: "3 1 240px" }} aria-label="Açık tanım" />
          <span style={{ flex: "1 1 140px", display: "flex" }}>
            <IlSecimi iller={iller} deger={sube.il_kodu} />
          </span>
          <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13.5 }}>
            <input type="checkbox" name="aktif" defaultChecked={sube.aktif} /> Açık
          </label>
          <button type="submit" className="btn btn-cizgi" disabled={bekliyor}>
            {bekliyor ? "…" : "Kaydet"}
          </button>
          <FormMesaji sonuc={sonuc} />
        </form>
      </td>
    </tr>
  );
}
