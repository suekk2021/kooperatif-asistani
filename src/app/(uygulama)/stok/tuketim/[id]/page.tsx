import Link from "next/link";
import { notFound } from "next/navigation";
import { IptalFormu } from "@/components/IptalFormu";
import { KayitIzi } from "@/components/KayitIzi";
import { kodGoster, sayi, tarihTR, tl } from "@/lib/imece";
import { maliyetGorurMu } from "@/lib/roller";
import { createClient } from "@/lib/supabase/server";
import { IPTAL_YETKI_NOTU, iptalEdebilir, islemIzni, oturum } from "@/lib/yetki";
import type { StokKarti } from "@/types/database";

type Tuketim = {
  id: string;
  tuketim_no: number;
  tarih: string;
  depo_id: number;
  gider_hesabi: string;
  aciklama: string | null;
  durum: string;
  iptal_nedeni: string | null;
  fis_id: string | null;
  olusturan: string | null;
  created_at: string;
};
type Kalem = { id: number; stok_karti_id: string; miktar: number; birim_maliyet: number; tutar: number };

export default async function TuketimDetayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: veri } = await supabase.from("depo_tuketimleri").select("*").eq("id", id).maybeSingle();
  if (!veri) notFound();
  const t = veri as Tuketim;

  const [{ data: kalemVeri }, { data: depoVeri }, { data: hesapVeri }, kim] = await Promise.all([
    supabase.from("depo_tuketim_kalemleri").select("*").eq("tuketim_id", id).order("id"),
    supabase.from("depolar").select("ad").eq("id", t.depo_id).maybeSingle(),
    supabase.from("hesap_plani").select("ad").eq("kod", t.gider_hesabi).maybeSingle(),
    oturum(),
  ]);
  const kalemler = (kalemVeri ?? []) as Kalem[];
  const { data: kartVeri } = await supabase.from("stok_kartlari").select("id, ad, kod, birim").in("id", kalemler.map((k) => k.stok_karti_id));
  const kart = new Map(((kartVeri ?? []) as Pick<StokKarti, "id" | "ad" | "kod" | "birim">[]).map((k) => [k.id, k]));
  const iptal = t.durum === "iptal";
  const maliyetGorur = maliyetGorurMu(kim?.rol);
  const toplam = kalemler.reduce((s, k) => s + Number(k.tutar), 0);

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>
            Tüketim #{t.tuketim_no} {iptal && <span className="etk e-kirmizi">iptal</span>}
          </h1>
          <p>
            {tarihTR(t.tarih)} · <b>{(depoVeri as { ad: string } | null)?.ad}</b> → <span className="kod">{kodGoster(t.gider_hesabi)}</span>{" "}
            {(hesapVeri as { ad: string } | null)?.ad}
            {t.aciklama && ` · ${t.aciklama}`}
          </p>
        </div>
        <div className="ust-araclar">
          <Link href="/stok/tuketim" className="btn btn-cizgi">
            Tüketimler
          </Link>
        </div>
      </div>

      {iptal && (
        <p className="not" style={{ marginTop: 0, marginBottom: 16 }}>
          Bu tüketim iptal edildi: <b>{t.iptal_nedeni}</b>. Mallar depoya döndü, gider kaydı ters fişle geri alındı.
        </p>
      )}

      <div className="kart">
        <div className="tablo-kutu">
          <table className="kart-tablo liste-tablo">
            <thead>
              <tr>
                <th>Ürün</th>
                <th className="sag">Miktar</th>
                {maliyetGorur && <th className="sag">Birim maliyet</th>}
                {maliyetGorur && <th className="sag">Tutar</th>}
              </tr>
            </thead>
            <tbody>
              {kalemler.map((k) => {
                const c = kart.get(k.stok_karti_id);
                return (
                  <tr key={k.id}>
                    <td className="liste-baslik">
                      <Link href={`/stok/${k.stok_karti_id}`} style={{ fontWeight: 700, color: "inherit" }}>
                        {c?.ad}
                      </Link>{" "}
                      <span className="kod">{kodGoster(c?.kod)}</span>
                    </td>
                    <td data-label="Miktar" className="sag num ana-deger">
                      {sayi(k.miktar)} {c?.birim}
                    </td>
                    {maliyetGorur && (
                      <td data-label="Birim maliyet" className="sag num">
                        {tl(k.birim_maliyet)}
                      </td>
                    )}
                    {maliyetGorur && (
                      <td data-label="Tutar" className="sag num">
                        {tl(k.tutar)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {maliyetGorur && (
          <div className="kart-ic soluk num" style={{ borderTop: "1px solid var(--cizgi)", textAlign: "right" }}>
            Gidere yazılan <b>{tl(toplam)}</b> (ortalama maliyetle)
          </div>
        )}
      </div>

      <p className="not">
        Muhasebe: {kodGoster(t.gider_hesabi)} borç / ürünlerin stok hesabı alacak, maliyet bedeliyle.
        {!t.fis_id && " Ürünlerin maliyeti sıfır olduğu için fiş oluşmadı."}
      </p>

      <KayitIzi tablo="depo_tuketimleri" id={t.id} olusturan={t.olusturan} zaman={t.created_at} />

      {!iptal && kim && islemIzni(kim.rol, "tuketim") && (
        <div className="kart kart-ic" style={{ marginTop: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span className="soluk" style={{ maxWidth: 560 }}>
            {iptalEdebilir(kim, t)
              ? "Yanlış girildiyse iptal edin: mallar depoya döner, gider kaydı geri alınır; sonra doğrusunu yeniden girin."
              : IPTAL_YETKI_NOTU}
          </span>
          {iptalEdebilir(kim, t) && <IptalFormu tur="tuketim" id={t.id} etiket="Tüketimi iptal et" />}
        </div>
      )}
    </>
  );
}
