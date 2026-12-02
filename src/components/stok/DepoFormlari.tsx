"use client";

import { useActionState } from "react";
import type { FormSonucu } from "@/app/actions/cariler";
import { depoEkle, depoGuncelle } from "@/app/actions/depolar";
import { FormMesaji } from "@/components/FormMesaji";
import { DEPO_TURU_ADI } from "@/lib/depo";
import type { Depo } from "@/types/database";

export function YeniDepoFormu() {
  const [sonuc, action, bekliyor] = useActionState(async (_o: FormSonucu, fd: FormData) => depoEkle(fd), {});
  return (
    <div className="kart" style={{ marginBottom: 16 }}>
      <div className="kart-bas">
        <h2>Yeni depo</h2>
      </div>
      <form action={action} className="kart-ic">
        <div className="form-satir">
          <div className="alan" style={{ flexBasis: 220 }}>
            <label htmlFor="ad">Depo adı *</label>
            <input id="ad" name="ad" required placeholder="Ofis satış deposu" autoComplete="off" />
          </div>
          <div className="alan" style={{ flexBasis: 200 }}>
            <label htmlFor="gorev">Türü *</label>
            <select id="gorev" name="gorev" required defaultValue="">
              <option value="">Seçiniz</option>
              <option value="satis">Satış deposu (buradan satış yapılır)</option>
              <option value="gider">Gider deposu (buradan tüketim gidere yazılır)</option>
            </select>
          </div>
          <div className="alan" style={{ flex: "2 1 260px" }}>
            <label htmlFor="aciklama">Açıklama</label>
            <input id="aciklama" name="aciklama" placeholder="Gelen vatandaşa tek paket satış" autoComplete="off" />
          </div>
        </div>
        <div style={{ marginTop: 16, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-ana" disabled={bekliyor}>
            {bekliyor ? "Kaydediliyor…" : "Depoyu aç"}
          </button>
          <FormMesaji sonuc={sonuc} />
        </div>
      </form>
    </div>
  );
}

export function DepoSatiri({ depo, kalem }: { depo: Depo; kalem: number }) {
  const [sonuc, action, bekliyor] = useActionState(async (_o: FormSonucu, fd: FormData) => depoGuncelle(depo.id, fd), {});
  const ana = depo.gorev === "hammadde" || depo.gorev === "uretim" || depo.gorev === "mamul";
  return (
    <tr>
      <td colSpan={4}>
        <form action={action} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <input name="ad" required defaultValue={depo.ad} style={{ flex: "1 1 180px" }} aria-label="Depo adı" />
          <input name="aciklama" defaultValue={depo.aciklama ?? ""} style={{ flex: "2 1 220px" }} aria-label="Açıklama" placeholder="Açıklama" />
          <span className="soluk" style={{ minWidth: 100 }}>{depo.gorev ? DEPO_TURU_ADI[depo.gorev] : "Eski etiket"}</span>
          <span className="soluk num" style={{ minWidth: 70 }}>{kalem} kalem</span>
          {ana ? (
            <input type="hidden" name="aktif" value="on" />
          ) : (
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13.5 }}>
              <input type="checkbox" name="aktif" defaultChecked={depo.aktif} /> Açık
            </label>
          )}
          <button type="submit" className="btn btn-cizgi" disabled={bekliyor}>
            {bekliyor ? "…" : "Kaydet"}
          </button>
          <FormMesaji sonuc={sonuc} />
        </form>
      </td>
    </tr>
  );
}
