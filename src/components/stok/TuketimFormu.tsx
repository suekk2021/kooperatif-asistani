"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { FormSonucu } from "@/app/actions/cariler";
import { tuketimKaydet } from "@/app/actions/tuketim";
import { FormMesaji } from "@/components/FormMesaji";
import { MalzemeSecici } from "@/components/uretim/ReceteFormu";
import { kodGoster, sayi, trSayi } from "@/lib/imece";
import type { Depo, Hesap, StokKarti } from "@/types/database";

type KartOzeti = Pick<StokKarti, "id" | "ad" | "kod" | "birim">;
type Satir = { anahtar: number; ad: string; miktar: string };

const kucuk = (s: string) => s.toLocaleLowerCase("tr-TR").trim();
let sayac = 0;

export function TuketimFormu({
  depolar,
  giderHesaplari,
  urunler,
  mevcut,
  bugun,
}: {
  depolar: Depo[];
  giderHesaplari: Pick<Hesap, "kod" | "ad">[];
  urunler: KartOzeti[];
  /** kart id → depo id → miktar */
  mevcut: Record<string, Record<number, number>>;
  bugun: string;
}) {
  const router = useRouter();
  const adla = new Map(urunler.map((m) => [kucuk(m.ad), m]));
  const [depo, setDepo] = useState((depolar.find((d) => d.gorev === "gider") ?? depolar.find((d) => d.gorev === "mamul") ?? depolar[0])?.id ?? 0);
  const [hesap, setHesap] = useState(giderHesaplari.find((h) => h.kod === "770")?.kod ?? giderHesaplari.find((h) => h.kod.startsWith("770"))?.kod ?? giderHesaplari[0]?.kod ?? "");
  const [tarih, setTarih] = useState(bugun);
  const [aciklama, setAciklama] = useState("");
  const [satirlar, setSatirlar] = useState<Satir[]>([{ anahtar: ++sayac, ad: "", miktar: "" }]);
  const [sonuc, setSonuc] = useState<FormSonucu>({});
  const [bekliyor, baslat] = useTransition();

  function guncelle(anahtar: number, d: Partial<Satir>) {
    setSatirlar((ss) => ss.map((s) => (s.anahtar === anahtar ? { ...s, ...d } : s)));
  }

  const dolu = satirlar.filter((s) => s.ad.trim() || s.miktar.trim());
  const depoAdi = depolar.find((d) => d.id === depo)?.ad ?? "";
  const eksiyeDusen = dolu.filter((s) => {
    const k = adla.get(kucuk(s.ad));
    const m = trSayi(s.miktar.trim());
    return k && Number.isFinite(m) && m > (mevcut[k.id]?.[depo] ?? 0);
  });

  function kaydet() {
    if (!hesap) return setSonuc({ hata: "Gider hesabı seçilmedi." });
    if (!dolu.length) return setSonuc({ hata: "Hiçbir ürün girilmedi." });
    for (const [i, s] of dolu.entries()) {
      if (!adla.get(kucuk(s.ad))) return setSonuc({ hata: `${i + 1}. satırdaki ürün stok kartlarında yok.` });
      const m = trSayi(s.miktar.trim());
      if (!(m > 0)) return setSonuc({ hata: `${s.ad}: miktar sıfırdan büyük olmalı.` });
    }
    baslat(async () => {
      const r = await tuketimKaydet({
        tarih,
        depo_id: depo,
        gider_hesabi: hesap,
        aciklama: aciklama || undefined,
        kalemler: dolu.map((s) => ({ stok_karti_id: adla.get(kucuk(s.ad))!.id, miktar: trSayi(s.miktar.trim()) })),
      });
      setSonuc(r.id ? {} : r);
      if (r.id) router.push(`/stok/tuketim/${r.id}`);
    });
  }

  const miktarId = (sira: number) => `tuketim-miktar-${sira}`;

  return (
    <div className="kart">
      <div className="kart-ic" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="form-satir">
          <div className="alan">
            <label htmlFor="depo">Hangi depodan</label>
            <select id="depo" value={depo} onChange={(e) => setDepo(Number(e.target.value))}>
              {depolar.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.ad}
                </option>
              ))}
            </select>
          </div>
          <div className="alan" style={{ flex: "2 1 240px" }}>
            <label htmlFor="hesap">Gider hesabı</label>
            <select id="hesap" value={hesap} onChange={(e) => setHesap(e.target.value)}>
              {giderHesaplari.map((h) => (
                <option key={h.kod} value={h.kod}>
                  {kodGoster(h.kod)} · {h.ad}
                </option>
              ))}
            </select>
          </div>
          <div className="alan">
            <label htmlFor="tarih">Tarih</label>
            <input id="tarih" type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} />
          </div>
          <div className="alan" style={{ flex: "2 1 220px" }}>
            <label htmlFor="aciklama">Not</label>
            <input id="aciklama" value={aciklama} onChange={(e) => setAciklama(e.target.value)} placeholder="Belediye ziyareti ikramı…" />
          </div>
        </div>

        <div className="rc-tablo rc-maliyetli">
          <div className="rc-satir rc-bas">
            <span className="rc-solkolon">
              <span className="rc-sira">#</span>
              <span className="rc-kodbas">Kod</span>
            </span>
            <span>Ürün</span>
            <span style={{ textAlign: "right" }}>Miktar</span>
            <span>Birim</span>
            <span className="rc-tutar">{depoAdi}</span>
            <span />
          </div>
          {satirlar.map((s, i) => {
            const kart = adla.get(kucuk(s.ad));
            const eldeki = kart ? (mevcut[kart.id]?.[depo] ?? 0) : null;
            const m = trSayi(s.miktar.trim());
            const yetmez = kart && eldeki !== null && Number.isFinite(m) && m > eldeki;
            return (
              <div key={s.anahtar} className="rc-satir">
                <span className="rc-solkolon">
                  <span className="rc-sira">{i + 1}</span>
                  <span className="rc-kod">{kart ? kodGoster(kart.kod) : ""}</span>
                </span>
                <MalzemeSecici
                  deger={s.ad}
                  malzemeler={urunler}
                  degisti={(ad) => guncelle(s.anahtar, { ad })}
                  secildi={() => document.getElementById(miktarId(i))?.focus()}
                />
                <input
                  id={miktarId(i)}
                  className="rc-miktar"
                  inputMode="decimal"
                  aria-label={`${i + 1}. ürün miktarı`}
                  value={s.miktar}
                  onChange={(e) => guncelle(s.anahtar, { miktar: e.target.value })}
                />
                <span className="rc-birim">{kart?.birim ?? ""}</span>
                <span className={`rc-tutar num${yetmez ? " kirmizi" : ""}`} title="Seçilen depoda şu an kayıtlı miktar">
                  {eldeki !== null ? sayi(eldeki) : ""}
                </span>
                <button
                  type="button"
                  className="rc-sil"
                  title="Satırı sil"
                  aria-label={`${i + 1}. satırı sil`}
                  onClick={() => setSatirlar((ss) => (ss.length > 1 ? ss.filter((x) => x.anahtar !== s.anahtar) : ss))}
                >
                  ×
                </button>
              </div>
            );
          })}
        </div>

        {eksiyeDusen.length > 0 && (
          <p className="amber" style={{ margin: 0, fontSize: 13.5 }}>
            {eksiyeDusen.map((s) => s.ad).join(", ")}: {depoAdi} deposunda kayıtlı miktardan fazla. Kaydedilirse depo eksiye düşer; önce
            transferle mal vermek gerekebilir.
          </p>
        )}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className="btn btn-cizgi" onClick={() => setSatirlar((ss) => [...ss, { anahtar: ++sayac, ad: "", miktar: "" }])}>
            + Ürün
          </button>
          <button type="button" className="btn btn-ana" onClick={kaydet} disabled={bekliyor}>
            {bekliyor ? "Kaydediliyor…" : "Tüketimi kaydet"}
          </button>
          <FormMesaji sonuc={sonuc} />
        </div>
      </div>
    </div>
  );
}
