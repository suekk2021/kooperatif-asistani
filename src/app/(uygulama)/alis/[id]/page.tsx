import Link from "next/link";
import { notFound } from "next/navigation";
import { IptalFormu } from "@/components/IptalFormu";
import { KayitIzi } from "@/components/KayitIzi";
import { FaturaIadeleri } from "@/components/iade/FaturaIadeleri";
import { oturum, iptalEdebilir, islemIzni, IPTAL_YETKI_NOTU } from "@/lib/yetki";
import { MuhasebeKarsiligi } from "@/components/MuhasebeKarsiligi";
import { kodGoster, sayi, tarihTR, tl } from "@/lib/imece";
import { duzenlemeYetkisiVarMi, mevcutRol } from "@/lib/rol";
import { createClient } from "@/lib/supabase/server";
import type { AlisFaturasi, AlisKalemi, Cari, KasaBankaHesabi, ParaHareketi, StokKarti, YevmiyeSatiri } from "@/types/database";

export default async function AlisDetayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: faturaVeri } = await supabase.from("alis_faturalari").select("*").eq("id", id).maybeSingle();
  if (!faturaVeri) notFound();
  const f = faturaVeri as AlisFaturasi;

  const [{ data: kalemVeri }, { data: cariVeri }, { data: odemeVeri }, { data: hesapVeri }, { data: oncekiVeri }, rol] = await Promise.all([
    supabase.from("alis_kalemleri").select("*").eq("fatura_id", id).order("sira"),
    supabase.from("cariler").select("*").eq("id", f.cari_id).single(),
    supabase.from("para_hareketleri").select("*").eq("alis_fatura_id", id),
    supabase.from("hesap_plani").select("kod, ad"),
    supabase.from("alis_faturalari").select("id, genel_toplam").eq("yerine_gecen", id).maybeSingle(),
    mevcutRol(),
  ]);
  const kim = await oturum();
  const kalemler = (kalemVeri ?? []) as AlisKalemi[];
  const cari = cariVeri as Cari;
  const odemeler = (odemeVeri ?? []) as ParaHareketi[];
  const hesapAdlari = new Map(((hesapVeri ?? []) as { kod: string; ad: string }[]).map((h) => [h.kod, h.ad]));

  const stokIdleri = kalemler.map((k) => k.stok_karti_id).filter(Boolean) as string[];
  const fisIdleri = [f.fis_id, f.iptal_fis_id, ...odemeler.flatMap((o) => [o.fis_id, o.iptal_fis_id])].filter(Boolean) as string[];
  const [{ data: stokVeri }, { data: satirVeri }, { data: odemeHesapVeri }] = await Promise.all([
    stokIdleri.length ? supabase.from("stok_kartlari").select("id, ad, kod, birim").in("id", stokIdleri) : Promise.resolve({ data: [] }),
    supabase.from("yevmiye_satirlari").select("*").in("fis_id", fisIdleri).order("sira"),
    f.odeme_hesap_id
      ? supabase.from("kasa_banka_hesaplari").select("*").eq("id", f.odeme_hesap_id).single()
      : Promise.resolve({ data: null }),
  ]);
  const stok = new Map(((stokVeri ?? []) as Pick<StokKarti, "id" | "ad" | "kod" | "birim">[]).map((s) => [s.id, s]));
  const satirlar = (satirVeri ?? []) as YevmiyeSatiri[];
  const odemeHesabi = odemeHesapVeri as KasaBankaHesabi | null;
  const iptal = f.durum === "iptal";
  const onceki = oncekiVeri as Pick<AlisFaturasi, "id" | "genel_toplam"> | null;
  const degistirebilir = iptalEdebilir(kim, f) && islemIzni(kim?.rol ?? null, "alis");

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>
            Alış · {f.belge_no} {iptal && <span className="etk e-kirmizi">{f.yerine_gecen ? "eski hali" : "iptal"}</span>}
          </h1>
          <p>
            {cari.unvan} <span className="kod">{kodGoster(cari.kod)}</span> · {tarihTR(f.tarih)}
            {f.vade_tarihi && ` · vade ${tarihTR(f.vade_tarihi)}`}
          </p>
        </div>
        <div className="ust-araclar">
          <Link href="/alis" className="btn btn-cizgi">
            Alış listesi
          </Link>
          {duzenlemeYetkisiVarMi(rol) && (
            <Link href="/alis/yeni" className="btn btn-ana">
              + Yeni alış
            </Link>
          )}
        </div>
      </div>

      {f.yerine_gecen && (
        <p className="not" style={{ marginTop: 0, marginBottom: 16 }}>
          Bu fatura düzenlendi; burada eski halini görüyorsunuz. Geçerli kayıt: <Link href={`/alis/${f.yerine_gecen}`}>yeni hali ›</Link>
        </p>
      )}
      {iptal && !f.yerine_gecen && (
        <p className="not" style={{ marginTop: 0, marginBottom: 16 }}>
          Bu fatura iptal edildi: <b>{f.iptal_nedeni}</b>. Stok, tedarikçi borcu ve varsa ödeme ters kayıtla geri alındı.
        </p>
      )}

      <div className="kart">
        <div className="tablo-kutu">
          <table className="kart-tablo liste-tablo">
            <thead>
              <tr>
                <th>Kalem</th>
                <th>Kod</th>
                <th className="sag">Miktar</th>
                <th className="sag">Birim fiyat</th>
                <th className="sag">KDV</th>
                <th className="sag">Tutar</th>
              </tr>
            </thead>
            <tbody>
              {kalemler.map((k) => {
                const s = k.stok_karti_id ? stok.get(k.stok_karti_id) : undefined;
                return (
                  <tr key={k.id}>
                    <td className="liste-baslik">
                      <b>{s?.ad ?? k.aciklama ?? hesapAdlari.get(k.hesap_kodu ?? "")}</b>
                      {!s && k.aciklama && <span className="soluk"> · {hesapAdlari.get(k.hesap_kodu ?? "")}</span>}
                    </td>
                    <td data-label="Kod" className="mobil-gizle">
                      <span className="kod">{kodGoster(s?.kod ?? k.hesap_kodu)}</span>
                    </td>
                    <td data-label="Miktar" className="sag num">
                      {sayi(k.miktar)} {s?.birim ?? ""}
                    </td>
                    <td data-label="Birim fiyat" className="sag num">
                      {tl(k.birim_fiyat)}
                      {Number(k.iskonto_orani) > 0 && <div className="soluk" style={{ fontSize: 12 }}>%{Number(k.iskonto_orani)} iskonto</div>}
                    </td>
                    <td data-label="KDV" className="sag num mobil-gizle">
                      %{Number(k.kdv_orani)} · {tl(k.kdv_tutari)}
                    </td>
                    <td data-label="Tutar" className="sag num ana-deger">
                      {tl(k.tutar)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="kart-ic" style={{ display: "flex", flexWrap: "wrap", gap: 16, justifyContent: "space-between", alignItems: "flex-end", borderTop: "1px solid var(--cizgi)" }}>
          <div>
            <span className="soluk">Ödeme: </span>
            {odemeHesabi ? (
              <span className="etk e-yesil">
                Peşin · {odemeHesabi.ad} ({kodGoster(odemeHesabi.kod)})
              </span>
            ) : (
              <span className="etk e-amber">Vadeli</span>
            )}
            {f.aciklama && <p className="soluk" style={{ margin: "8px 0 0" }}>Not: {f.aciklama}</p>}
          </div>
          <div className="toplam">
            {Number(f.iskonto_toplam) > 0 && (
              <span className="num soluk">
                İskonto −{tl(f.iskonto_toplam)} (maliyetten düşüldü)
              </span>
            )}
            <span className="num soluk">
              Ara toplam {tl(f.ara_toplam)} · KDV {tl(f.kdv_toplam)}
            </span>
            <span className="buyuk num">{tl(f.genel_toplam)}</span>
          </div>
        </div>
      </div>

      <MuhasebeKarsiligi satirlar={satirlar.filter((s) => s.fis_id === f.fis_id)} hesapAdlari={hesapAdlari} />
      {odemeler.map((o) => (
        <MuhasebeKarsiligi
          key={o.id}
          baslik="Peşin ödeme kaydı"
          satirlar={satirlar.filter((s) => s.fis_id === o.fis_id)}
          hesapAdlari={hesapAdlari}
        />
      ))}
      {f.iptal_fis_id && (
        <MuhasebeKarsiligi
          baslik={f.yerine_gecen ? "Eski halini kapatan ters kayıt" : "İptal (ters kayıt)"}
          etiket={f.yerine_gecen ? "düzenlendi" : "iptal"}
          satirlar={satirlar.filter((s) => s.fis_id === f.iptal_fis_id)}
          hesapAdlari={hesapAdlari}
        />
      )}

      <FaturaIadeleri tur="alis" faturaId={f.id} faturaIptal={iptal} />

      <KayitIzi tablo="alis_faturalari" id={f.id} olusturan={f.olusturan} zaman={f.created_at} />

      {onceki && (
        <p className="soluk" style={{ fontSize: 13, margin: "4px 2px 0" }}>
          Bu fatura düzenlendi · önceki toplam {tl(onceki.genel_toplam)} · <Link href={`/alis/${onceki.id}`}>eski halini gör ›</Link>
        </p>
      )}

      {!iptal && duzenlemeYetkisiVarMi(rol) && (
        <div className="kart kart-ic" style={{ marginTop: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span className="soluk" style={{ maxWidth: 560 }}>
            {degistirebilir
              ? "Miktar, fiyat ya da başka bir bilgi yanlışsa Düzenle deyin; stok, borç, ödeme ve muhasebe kaydı yeni haline göre düzelir. Fatura hiç girilmemeliydiyse iptal edin."
              : IPTAL_YETKI_NOTU}
          </span>
          {degistirebilir && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
              <Link href={`/alis/${f.id}/duzenle`} className="btn btn-ana" style={{ minHeight: 34, padding: "6px 14px", fontSize: 13 }}>
                Düzenle
              </Link>
              <IptalFormu tur="alis" id={f.id} etiket="Faturayı iptal et" />
            </div>
          )}
        </div>
      )}
    </>
  );
}
