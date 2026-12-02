import Link from "next/link";
import { TuketimFormu } from "@/components/stok/TuketimFormu";
import { depoMiktarlari, gorevliDepolar } from "@/lib/depo";
import { kodGoster, tarihTR } from "@/lib/imece";
import { createClient } from "@/lib/supabase/server";
import { bugunIstanbul } from "@/lib/tarih";
import { islemIzni, oturum } from "@/lib/yetki";
import type { Depo, Hesap, StokDepoDurumu, StokKarti } from "@/types/database";

type Tuketim = { id: string; tuketim_no: number; tarih: string; depo_id: number; gider_hesabi: string; aciklama: string | null; durum: string };

export default async function TuketimPage() {
  const supabase = await createClient();
  const [{ data: depoVeri }, { data: kartVeri }, { data: durumVeri }, { data: hesapVeri }, { data: tuketimVeri }, { data: kalemVeri }, kim] =
    await Promise.all([
      supabase.from("depolar").select("*"),
      supabase.from("stok_kartlari").select("id, ad, kod, birim").eq("aktif", true).is("birlestirildigi_kart", null).order("kod"),
      supabase.from("stok_depo_durumu").select("*"),
      supabase.from("hesap_plani").select("kod, ad, ust_kod").eq("aktif", true).order("kod"),
      supabase.from("depo_tuketimleri").select("*").order("tuketim_no", { ascending: false }).limit(30),
      supabase.from("depo_tuketim_kalemleri").select("tuketim_id"),
      oturum(),
    ]);
  const depolar = gorevliDepolar((depoVeri ?? []) as Depo[]);
  const depoAdi = new Map(((depoVeri ?? []) as Depo[]).map((d) => [d.id, d.ad]));
  const hesaplar = (hesapVeri ?? []) as Pick<Hesap, "kod" | "ad" | "ust_kod">[];
  const altiOlan = new Set(hesaplar.map((h) => h.ust_kod).filter(Boolean));
  // Veritabanındaki kural: 7x0 ile başlayan, alt hesabı olmayan gider hesabı.
  const giderHesaplari = hesaplar.filter((h) => /^7[0-9]0/.test(h.kod) && !altiOlan.has(h.kod));
  const hesapAdi = new Map(hesaplar.map((h) => [h.kod, h.ad]));
  const tuketimler = (tuketimVeri ?? []) as Tuketim[];
  const kalemSayisi = new Map<string, number>();
  for (const k of (kalemVeri ?? []) as { tuketim_id: string }[]) kalemSayisi.set(k.tuketim_id, (kalemSayisi.get(k.tuketim_id) ?? 0) + 1);

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>Depodan tüketim</h1>
          <p>
            İkram edilen ya da işletmede kullanılan ürünü stoktan düşün. Ürün maliyet bedeliyle seçilen gider hesabına (temsil ağırlama
            için 770 Genel Yönetim Giderleri) yazılır.
          </p>
        </div>
        <div className="ust-araclar">
          <Link href="/stok/transfer" className="btn btn-cizgi">
            Depo transferi
          </Link>
          <Link href="/stok" className="btn btn-cizgi">
            Stok
          </Link>
        </div>
      </div>

      {kim && islemIzni(kim.rol, "tuketim") ? (
        giderHesaplari.length ? (
          <TuketimFormu
            depolar={depolar}
            giderHesaplari={giderHesaplari}
            urunler={(kartVeri ?? []) as Pick<StokKarti, "id" | "ad" | "kod" | "birim">[]}
            mevcut={depoMiktarlari((durumVeri ?? []) as StokDepoDurumu[])}
            bugun={bugunIstanbul()}
          />
        ) : (
          <p className="yapim">Hesap planında kullanılabilir gider hesabı (7x0) yok.</p>
        )
      ) : (
        <p className="not">Tüketim girme yetkiniz yok (depo görevlisi, ön muhasebe ve kooperatif yönetimi girer); aşağıda geçmiş kayıtları görebilirsiniz.</p>
      )}
      <p className="not">
        Yemek deposuna mal önce <Link href="/stok/transfer">Depo transferi</Link> ile Mamül&apos;den verilir; ikram edilince buradan
        tüketim girilir. KDV satırı oluşmaz.
      </p>

      {tuketimler.length > 0 && (
        <div className="kart" style={{ marginTop: 16 }}>
          <div className="kart-bas">
            <h2>Geçmiş tüketimler</h2>
          </div>
          <div className="tablo-kutu">
            <table className="kart-tablo liste-tablo">
              <thead>
                <tr>
                  <th>Tüketim</th>
                  <th>Depo</th>
                  <th>Gider hesabı</th>
                  <th className="sag">Kalem</th>
                </tr>
              </thead>
              <tbody>
                {tuketimler.map((t) => (
                  <tr key={t.id} style={t.durum === "iptal" ? { opacity: 0.55 } : undefined}>
                    <td className="liste-baslik">
                      <Link className="satir-link" href={`/stok/tuketim/${t.id}`} style={{ fontWeight: 700, color: "inherit" }}>
                        #{t.tuketim_no} · {tarihTR(t.tarih)}
                      </Link>
                      {t.durum === "iptal" && <span className="etk e-kirmizi" style={{ marginLeft: 6 }}>iptal</span>}
                      {t.aciklama && <div className="soluk" style={{ fontSize: 12.5 }}>{t.aciklama}</div>}
                    </td>
                    <td data-label="Depo">{depoAdi.get(t.depo_id)}</td>
                    <td data-label="Gider hesabı">
                      <span className="kod">{kodGoster(t.gider_hesabi)}</span> {hesapAdi.get(t.gider_hesabi)}
                    </td>
                    <td data-label="Kalem" className="sag num">
                      {kalemSayisi.get(t.id) ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
