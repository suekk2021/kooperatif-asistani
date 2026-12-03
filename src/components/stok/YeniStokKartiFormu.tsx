"use client";

import { useActionState, useState } from "react";
import type { FormSonucu } from "@/app/actions/cariler";
import { stokKartiEkle } from "@/app/actions/stok";
import { FormMesaji } from "@/components/FormMesaji";
import { STOK_BIRIMLERI, STOK_TURU_ADI } from "@/lib/imece";
import { ALIS_FIYATLI_TURLER } from "@/lib/maliyet";
import type { KdvOrani, StokGrubu } from "@/types/database";

type Girdi = Record<string, string>;

type Ortak = {
  gruplar: StokGrubu[];
  kdvOranlari: KdvOrani[];
  mevcutAdlar: string[];
};

// Alanlar her kayıttan sonra baştan kurulur (key). React form eylemi bitince formu kendisi sıfırlar; seçim
// kutuları o zaman ilk seçeneğe döner ama buradaki durum (grup, kod) eski kalırdı: kutu "15010" gösterirken kod
// alanı kapalı kalıyordu. Baştan kurulurken başlangıç değerleri verilir: başarılı kayıtta boş, hatada kullanıcının
// yazdıkları (düzeltip tekrar kaydedebilsin).
function KartAlanlari({
  gruplar,
  kdvOranlari,
  mevcutAdlar,
  bekliyor,
  girdi,
}: Ortak & { bekliyor: boolean; girdi: Girdi }) {
  const [grupId, setGrupId] = useState(girdi.grup_id ?? "");
  const [kodSon, setKodSon] = useState(girdi.kod_son ?? "");
  const grup = gruplar.find((g) => g.id === grupId);
  const onEk = grup ? `${grup.ana_kod}${grup.grup_kodu}` : "";
  const kodBicimiYanlis = kodSon !== "" && !/^[0-9]{1,3}$/.test(kodSon);

  return (
    <>
    <div className="form-satir">
      <div className="alan" style={{ flexBasis: 260 }}>
        <label htmlFor="grup_id">Stok grubu *</label>
        <select id="grup_id" name="grup_id" required defaultValue={girdi.grup_id ?? ""} onChange={(e) => setGrupId(e.target.value)}>
          <option value="">Seçiniz</option>
          {gruplar.map((g) => (
            <option key={g.id} value={g.id}>
              {g.ana_kod}
              {g.grup_kodu} · {g.ad}
            </option>
          ))}
        </select>
      </div>
      <div className="alan" style={{ flexBasis: 220 }}>
        <label htmlFor="kod_son">Kod (son 3 hane; boşsa sıradaki)</label>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span className="kod">{onEk || "Önce grup seçin"}</span>
          <input
            id="kod_son"
            name="kod_son"
            inputMode="numeric"
            maxLength={3}
            placeholder="003"
            defaultValue={girdi.kod_son ?? ""}
            onChange={(e) => setKodSon(e.target.value.trim())}
            autoComplete="off"
            disabled={!grup}
          />
        </div>
        {kodBicimiYanlis && <small className="kirmizi">Yalnız rakam, en çok 3 hane.</small>}
        <small className="soluk">Kaydedilince kod değişmez.</small>
      </div>
      <div className="alan" style={{ flexBasis: 170, flexGrow: 0 }}>
        <label htmlFor="tur_goster">Tür (gruptan gelir)</label>
        <input id="tur_goster" readOnly tabIndex={-1} value={grup ? STOK_TURU_ADI[grup.tur] : ""} placeholder="—" />
      </div>
    </div>
    <div className="form-satir" style={{ marginTop: 12 }}>
      <div className="alan" style={{ flexBasis: 300 }}>
        <label htmlFor="ad">Ad *</label>
        <input id="ad" name="ad" required list="mevcut-kartlar" autoComplete="off" placeholder="Un (Tip 550)" defaultValue={girdi.ad ?? ""} />
        <datalist id="mevcut-kartlar">
          {mevcutAdlar.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </div>
      <div className="alan" style={{ flexBasis: 120, flexGrow: 0 }}>
        <label htmlFor="birim">Birim *</label>
        <select id="birim" name="birim" required defaultValue={girdi.birim ?? ""}>
          <option value="">Seçiniz</option>
          {STOK_BIRIMLERI.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>
    </div>
    <div className="form-satir" style={{ marginTop: 12 }}>
      <div className="alan" style={{ flexBasis: 120, flexGrow: 0 }}>
        <label htmlFor="kdv_orani">KDV</label>
        <select id="kdv_orani" name="kdv_orani" defaultValue={girdi.kdv_orani ?? "1"}>
          {kdvOranlari.map((k) => (
            <option key={k.oran} value={Number(k.oran)}>
              %{Number(k.oran)}
            </option>
          ))}
        </select>
      </div>
      <div className="alan">
        <label htmlFor="min_stok">Asgari stok (uyarı sınırı)</label>
        <input id="min_stok" name="min_stok" inputMode="decimal" placeholder="Örn. 50" defaultValue={girdi.min_stok ?? ""} />
      </div>
      {grup && ALIS_FIYATLI_TURLER.includes(grup.tur) && (
        <div className="alan">
          <label htmlFor="satis_fiyati">Tahmini alış fiyatı (KDV hariç)</label>
          <input id="satis_fiyati" name="satis_fiyati" inputMode="decimal" placeholder="0,00" defaultValue={girdi.satis_fiyati ?? ""} />
          <small className="soluk">Alış faturası girilene kadar reçete maliyetinde kullanılır. Ürünlerin satış fiyatı fiyat listesinden gelir.</small>
        </div>
      )}
      {(grup?.tur === "mamul" || grup?.tur === "yari_mamul") && (
        <div className="alan" style={{ flexBasis: 160, flexGrow: 0 }}>
          <label htmlFor="raf_omru_gun">Raf ömrü (gün)</label>
          <input id="raf_omru_gun" name="raf_omru_gun" inputMode="numeric" placeholder="Örn. 180" defaultValue={girdi.raf_omru_gun ?? ""} />
          <small className="soluk">Üretimde SKT bundan hesaplanır.</small>
        </div>
      )}
    </div>
      <div style={{ marginTop: 16 }}>
        <button type="submit" className="btn btn-ana" disabled={bekliyor || kodBicimiYanlis}>
          {bekliyor ? "Kaydediliyor…" : "Kartı aç"}
        </button>
      </div>
    </>
  );
}

export function YeniStokKartiFormu(props: Ortak) {
  const [durum, setDurum] = useState<{ anahtar: number; girdi: Girdi }>({ anahtar: 0, girdi: {} });
  const [sonuc, action, bekliyor] = useActionState(async (_onceki: FormSonucu, formData: FormData) => {
    const yazilan: Girdi = {};
    formData.forEach((v, k) => {
      if (typeof v === "string") yazilan[k] = v;
    });
    const s = await stokKartiEkle(formData);
    setDurum((d) => ({ anahtar: d.anahtar + 1, girdi: s.basarili ? {} : yazilan }));
    return s;
  }, {});

  return (
    <details className="kart form-ac" style={{ marginBottom: 16 }}>
      <summary className="kart-ic" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span className="btn btn-ana">+ Yeni stok kartı</span>
        <span className="soluk">Yazarken var olan kartlar önerilir — aynı malzemeye ikinci kart açmayın.</span>
      </summary>
      <div className="kart-bas">
        <h2>Yeni stok kartı</h2>
      </div>
      <form action={action} className="kart-ic">
        <KartAlanlari key={durum.anahtar} {...props} bekliyor={bekliyor} girdi={durum.girdi} />
        <FormMesaji sonuc={sonuc} />
      </form>
    </details>
  );
}
