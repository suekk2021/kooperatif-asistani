"use client";

import { useState, useTransition } from "react";
import type { FormSonucu } from "@/app/actions/cariler";
import { hedefKaydet, kisiUretimKaydet, sorumluAta } from "@/app/actions/kisi-uretim";
import { FormMesaji } from "@/components/FormMesaji";
import { sayi, sayiGirdi, trSayi } from "@/lib/imece";
import { URETIM_BIRIMLERI, YER_ADI, YERLER } from "@/lib/kisi-uretim";
import type { UretimBirimi, UretimYeri } from "@/types/database";

export type UrunSecenegi = { id: string; ad: string; birim: UretimBirimi };
export type KayitliSatir = { urun_karti_id: string; birim: UretimBirimi; miktar: number; saat: number | null };
type Satir = { urun: string; birim: UretimBirimi; miktar: string; saat: string };

const BOS: Satir = { urun: "", birim: "kg", miktar: "", saat: "" };
const girdiye = (k: KayitliSatir): Satir => ({ urun: k.urun_karti_id, birim: k.birim, miktar: sayiGirdi(k.miktar), saat: sayiGirdi(k.saat) });
const bosMu = (s: Satir) => !s.urun && !s.miktar.trim() && !s.saat.trim();
const kayda = (s: Satir) => ({
  urun_karti_id: s.urun,
  birim: s.birim,
  miktar: trSayi(s.miktar),
  saat: s.saat.trim() ? trSayi(s.saat) : null,
});

function Satirlar({
  ad,
  satirlar,
  urunler,
  saatli,
  degistir,
}: {
  ad: string;
  satirlar: Satir[];
  urunler: UrunSecenegi[];
  saatli: boolean;
  degistir: (s: Satir[]) => void;
}) {
  const yaz = (i: number, yeni: Partial<Satir>) => degistir(satirlar.map((s, j) => (j === i ? { ...s, ...yeni } : s)));
  return (
    <>
      {satirlar.map((s, i) => {
        const m = trSayi(s.miktar);
        const h = trSayi(s.saat);
        return (
          <div className="form-satir ku-satir" key={i}>
            <div className="alan ku-urun">
              <label htmlFor={`${ad}-u${i}`}>Ürün</label>
              <select
                id={`${ad}-u${i}`}
                value={s.urun}
                onChange={(e) => yaz(i, { urun: e.target.value, birim: urunler.find((u) => u.id === e.target.value)?.birim ?? s.birim })}
              >
                <option value="">Seçin</option>
                {urunler.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.ad}
                  </option>
                ))}
              </select>
            </div>
            <div className="alan ku-dar">
              <label htmlFor={`${ad}-m${i}`}>Miktar</label>
              <input id={`${ad}-m${i}`} inputMode="decimal" autoComplete="off" value={s.miktar} onChange={(e) => yaz(i, { miktar: e.target.value })} />
            </div>
            <div className="alan ku-dar">
              <label htmlFor={`${ad}-b${i}`}>Birim</label>
              <select id={`${ad}-b${i}`} value={s.birim} onChange={(e) => yaz(i, { birim: e.target.value as UretimBirimi })}>
                {URETIM_BIRIMLERI.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </div>
            {saatli && (
              <div className="alan ku-dar">
                <label htmlFor={`${ad}-s${i}`}>Kaç saat?</label>
                <input id={`${ad}-s${i}`} inputMode="decimal" autoComplete="off" value={s.saat} onChange={(e) => yaz(i, { saat: e.target.value })} />
              </div>
            )}
            <div className="ku-son">
              {saatli && m > 0 && h > 0 && (
                <span className="soluk num">
                  saatte {sayi(Math.round((m / h) * 10) / 10)} {s.birim}
                </span>
              )}
              <button
                type="button"
                className="btn btn-cizgi"
                aria-label={`${i + 1}. satırı sil`}
                onClick={() => degistir(satirlar.length > 1 ? satirlar.filter((_, j) => j !== i) : [BOS])}
              >
                Sil
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}

function KisiKarti({
  kisi,
  kayitli,
  not,
  ...ortak
}: {
  kisi: { id: string; ad: string };
  kayitli: KayitliSatir[];
  not?: string;
  tarih: string;
  yer: UretimYeri;
  urunler: UrunSecenegi[];
}) {
  const { tarih, yer, urunler } = ortak;
  const [son, setSon] = useState<Satir[]>(() => (kayitli.length ? kayitli.map(girdiye) : [BOS]));
  const [satirlar, setSatirlar] = useState(son);
  const [sonuc, setSonuc] = useState<FormSonucu>({});
  const [bekliyor, basla] = useTransition();
  const degisti = JSON.stringify(satirlar.filter((s) => !bosMu(s))) !== JSON.stringify(son.filter((s) => !bosMu(s)));
  const ozet = son
    .filter((s) => !bosMu(s))
    .map((s) => `${s.miktar} ${s.birim} ${urunler.find((u) => u.id === s.urun)?.ad ?? ""}${s.saat ? ` (${s.saat} saat)` : ""}`)
    .join(" · ");

  function kaydet() {
    basla(async () => {
      const r = await kisiUretimKaydet(kisi.id, tarih, yer, satirlar.filter((s) => !bosMu(s)).map(kayda));
      setSonuc(r);
      if (r.basarili) setSon(satirlar);
    });
  }

  return (
    <details className="hp">
      <summary>
        <span>
          {kisi.ad} {not && <small>· {not}</small>}
          <br />
          <small>{degisti ? "Kaydedilmedi" : ozet || "Henüz girilmedi"}</small>
        </span>
      </summary>
      <div className="kart-ic" style={{ paddingTop: 0 }}>
        <Satirlar
          ad={kisi.id}
          satirlar={satirlar}
          urunler={urunler}
          saatli
          degistir={(s) => {
            setSonuc({});
            setSatirlar(s);
          }}
        />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
          <button type="button" className="btn btn-cizgi" onClick={() => setSatirlar([...satirlar, BOS])}>
            + Başka ürün de yaptı
          </button>
          <button type="button" className="btn btn-ana" onClick={kaydet} disabled={bekliyor || !degisti}>
            {bekliyor ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
        <FormMesaji sonuc={sonuc} />
      </div>
    </details>
  );
}

export function KisiUretimGirisi({
  kisiler,
  digerleri,
  kayitlar,
  ...ortak
}: {
  kisiler: { id: string; ad: string; not?: string }[];
  /** Başka yerde çalışanlar; desteğe geldiyse listeye eklenir. */
  digerleri: { id: string; ad: string; not?: string }[];
  kayitlar: Record<string, KayitliSatir[]>;
  tarih: string;
  yer: UretimYeri;
  urunler: UrunSecenegi[];
}) {
  const [eklenen, setEklenen] = useState<string[]>([]);
  const liste = [...kisiler, ...digerleri.filter((k) => eklenen.includes(k.id))];
  const kalan = digerleri.filter((k) => !eklenen.includes(k.id));
  return (
    <>
      {liste.map((k) => (
        <KisiKarti key={k.id} kisi={k} not={k.not} kayitli={kayitlar[k.id] ?? []} {...ortak} />
      ))}
      {liste.length === 0 && <p className="bos">Bu yerde çalışan kişi yok. Personel kartında “Çalıştığı yer” seçilmeli.</p>}
      {kalan.length > 0 && (
        <div className="kart-ic">
          <div className="alan" style={{ maxWidth: 320 }}>
            <label htmlFor="destek">Başka yerden desteğe gelen var mı?</label>
            <select id="destek" value="" onChange={(e) => e.target.value && setEklenen([...eklenen, e.target.value])}>
              <option value="">Kişi seçin</option>
              {kalan.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.ad} {k.not ? `(${k.not})` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </>
  );
}

export function HedefFormu({
  tarih,
  sonlar,
  yer,
  urunler,
  kayitli,
}: {
  tarih: string;
  /** Hedefin yazılabileceği son günler; ilki yalnız bu gün. */
  sonlar: { son: string; ad: string }[];
  yer: UretimYeri;
  urunler: UrunSecenegi[];
  kayitli: KayitliSatir[];
}) {
  const [son, setSon] = useState(tarih);
  const [satirlar, setSatirlar] = useState<Satir[]>(() => (kayitli.length ? kayitli.map(girdiye) : [BOS]));
  const [sonuc, setSonuc] = useState<FormSonucu>({});
  const [bekliyor, basla] = useTransition();
  return (
    <div className="kart-ic">
      <Satirlar ad="hedef" satirlar={satirlar} urunler={urunler} saatli={false} degistir={setSatirlar} />
      {sonlar.length > 1 && (
        <div className="alan" style={{ maxWidth: 320, marginTop: 12 }}>
          <label htmlFor="hedef-son">Hangi günlere yazılsın?</label>
          <select id="hedef-son" value={son} onChange={(e) => setSon(e.target.value)}>
            {sonlar.map((s) => (
              <option key={s.son} value={s.son}>
                {s.ad}
              </option>
            ))}
          </select>
          {son !== tarih && <small className="soluk">Pazar atlanır. O günlerde yazılı hedef varsa bunun yerine geçer.</small>}
        </div>
      )}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
        <button type="button" className="btn btn-cizgi" onClick={() => setSatirlar([...satirlar, BOS])}>
          + Ürün ekle
        </button>
        <button
          type="button"
          className="btn btn-ana"
          disabled={bekliyor}
          onClick={() =>
            basla(async () => {
              const dolu = satirlar.filter((s) => !bosMu(s)).map(kayda);
              setSonuc(await hedefKaydet(tarih, son, yer, dolu.map(({ urun_karti_id, birim, miktar }) => ({ urun_karti_id, birim, miktar }))));
            })
          }
        >
          {bekliyor ? "Kaydediliyor…" : "Hedefi kaydet"}
        </button>
      </div>
      <FormMesaji sonuc={sonuc} />
    </div>
  );
}

export function SorumluSecimi({ kisiler }: { kisiler: { id: string; ad: string; yer: UretimYeri | null }[] }) {
  const [sonuc, setSonuc] = useState<FormSonucu>({});
  const [bekliyor, basla] = useTransition();
  return (
    <div className="kart-ic">
      <div className="form-satir">
        {kisiler.map((k) => (
          <div className="alan" key={k.id}>
            <label htmlFor={`so-${k.id}`}>{k.ad}</label>
            <select
              id={`so-${k.id}`}
              key={k.yer ?? ""}
              defaultValue={k.yer ?? ""}
              disabled={bekliyor}
              onChange={(e) => {
                const yer = (e.target.value || null) as UretimYeri | null;
                basla(async () => setSonuc(await sorumluAta(k.id, yer)));
              }}
            >
              <option value="">Girmesin</option>
              {YERLER.map((y) => (
                <option key={y} value={y}>
                  {YER_ADI[y]} girişini yapsın
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <FormMesaji sonuc={sonuc} />
    </div>
  );
}
