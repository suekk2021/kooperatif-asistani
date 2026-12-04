import Link from "next/link";
import { notFound } from "next/navigation";
import { CariDuzenleFormu } from "@/components/KartDuzenleFormlari";
import { SubeSatiri, YeniSubeFormu } from "@/components/cari/SubeFormlari";
import { CARI_TURU_ADI, kodGoster, tarihTR, tl } from "@/lib/imece";
import { duzenlemeYetkisiVarMi, mevcutRol } from "@/lib/rol";
import { fiyatYetkiliMi } from "@/lib/roller";
import { createClient } from "@/lib/supabase/server";
import type { Cari, CariSubesi, FiyatListesi, Il, YevmiyeSatiri } from "@/types/database";

type EkstreSatiri = YevmiyeSatiri & {
  yevmiye_fisleri: { fis_no: number; tarih: string; aciklama: string; kaynak_tur: string; kaynak_id: string | null; created_at: string };
};

const KAYNAK_ADI: Record<string, string> = {
  alis: "Alış faturası",
  satis: "Satış",
  tahsilat: "Tahsilat",
  odeme: "Ödeme",
  virman: "Virman",
  iptal: "İptal",
  acilis: "Açılış",
  manuel: "Elle kayıt",
  iade: "İade",
  evrak: "Çek/Senet",
};

export default async function CariEkstrePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: cariVeri } = await supabase.from("cariler").select("*").eq("id", id).maybeSingle();
  if (!cariVeri) notFound();
  const cari = cariVeri as Cari;

  const musteri = cari.tur === "musteri";
  const [{ data: iadeVeri }, { data: evrakHareketVeri }, { data: listeVeri }, { data: subeVeri }, { data: ilVeri }] = await Promise.all([
    supabase.from("iadeler").select("id").eq("cari_id", id),
    supabase.from("evrak_hareketleri").select("id, evrak_id").eq("cari_id", id),
    supabase.from("fiyat_listeleri").select("id, ad, aktif").order("ad"),
    musteri ? supabase.from("cari_subeleri").select("*").eq("cari_id", id) : Promise.resolve({ data: [] }),
    musteri ? supabase.from("iller").select("kod, ad").order("ad") : Promise.resolve({ data: [] }),
  ]);
  const iller = ((ilVeri ?? []) as Il[]).sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  const ilAdi = new Map(iller.map((il) => [il.kod, il.ad]));
  const subeler = ((subeVeri ?? []) as CariSubesi[]).sort(
    (a, b) => Number(b.aktif) - Number(a.aktif) || a.kod.localeCompare(b.kod, "tr")
  );
  const fiyatListeleri = (listeVeri ?? []) as Pick<FiyatListesi, "id" | "ad" | "aktif">[];
  const iadeIdleri = new Set((iadeVeri ?? []).map((i) => i.id as string));
  const evrakHareketi = new Map((evrakHareketVeri ?? []).map((h) => [h.id as string, h.evrak_id as string]));
  const [{ data: satirVeri }, { data: alisVeri }, { data: satisVeri }, rol] = await Promise.all([
    supabase
      .from("yevmiye_satirlari")
      .select("*, yevmiye_fisleri(fis_no, tarih, aciklama, kaynak_tur, kaynak_id, created_at)")
      .eq("hesap_kodu", cari.kod),
    supabase.from("alis_faturalari").select("id").eq("cari_id", id),
    supabase.from("satis_faturalari").select("id").eq("cari_id", id),
    mevcutRol(),
  ]);
  const alisIdleri = new Set(((alisVeri ?? []) as { id: string }[]).map((a) => a.id));
  const satisIdleri = new Set(((satisVeri ?? []) as { id: string }[]).map((s) => s.id));

  const satirlar = ((satirVeri ?? []) as EkstreSatiri[]).sort(
    (a, b) =>
      a.yevmiye_fisleri.tarih.localeCompare(b.yevmiye_fisleri.tarih) ||
      a.yevmiye_fisleri.fis_no - b.yevmiye_fisleri.fis_no
  );

  // Müşteride borç bakiyesi = bize borcu (alacağımız); tedarikçide alacak bakiyesi = bizim borcumuz.
  const isaret = cari.tur === "musteri" ? 1 : -1;
  const gosterim = satirlar.reduce<{ s: EkstreSatiri; bakiye: number }[]>((liste, s) => {
    const onceki = liste.length ? liste[liste.length - 1].bakiye : 0;
    liste.push({ s, bakiye: onceki + isaret * (Number(s.borc) - Number(s.alacak)) });
    return liste;
  }, []);
  const yuruyen = gosterim.length ? gosterim[gosterim.length - 1].bakiye : 0;
  const toplamBorc = satirlar.reduce((t, s) => t + Number(s.borc), 0);
  const toplamAlacak = satirlar.reduce((t, s) => t + Number(s.alacak), 0);

  function belgeBaglantisi(kaynakId: string | null, tur: string) {
    if (!kaynakId) return null;
    if (alisIdleri.has(kaynakId)) return `/alis/${kaynakId}`;
    if (satisIdleri.has(kaynakId)) return `/satis/${kaynakId}`;
    if (iadeIdleri.has(kaynakId)) return `/iade/${kaynakId}`;
    if (evrakHareketi.has(kaynakId)) return `/cek-senet/${evrakHareketi.get(kaynakId)}`;
    if (tur === "tahsilat" || tur === "odeme") return "/kasa";
    return null;
  }

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>{cari.unvan}</h1>
          <p>
            {CARI_TURU_ADI[cari.tur].tekil} <span className="kod">{kodGoster(cari.kod)}</span>
            {cari.telefon && ` · ${cari.telefon}`}
            {cari.vergi_no && ` · VKN ${cari.vergi_no}`}
            {cari.vade_gun > 0 && ` · vade ${cari.vade_gun} gün`}
            {cari.tur === "musteri" &&
              (() => {
                const liste = fiyatListeleri.find((l) => l.id === cari.fiyat_listesi_id && l.aktif);
                return liste ? (
                  <>
                    {" · fiyat listesi "}
                    <Link href={`/satis/fiyat-listeleri/${liste.id}`}>{liste.ad}</Link>
                  </>
                ) : (
                  <span className="amber"> · fiyat listesi yok, satış yapılamaz</span>
                );
              })()}
          </p>
        </div>
        <div className="ust-araclar">
          <Link href={`/cariler?tur=${cari.tur}`} className="btn btn-cizgi">
            {CARI_TURU_ADI[cari.tur].cogul}
          </Link>
          <Link href={cari.tur === "musteri" ? "/satis/yeni" : "/alis/yeni"} className="btn btn-ana">
            {cari.tur === "musteri" ? "+ Satış" : "+ Alış"}
          </Link>
        </div>
      </div>

      {duzenlemeYetkisiVarMi(rol) && (
        <details className="kart form-ac" style={{ marginBottom: 16 }}>
          <summary className="kart-ic">
            <span className="btn btn-cizgi">Bilgileri düzenle</span>
            {!cari.aktif && <span className="etk e-gri" style={{ marginLeft: 8 }}>pasif</span>}
          </summary>
          <CariDuzenleFormu cari={cari} fiyatListeleri={fiyatListeleri} fiyatYetkili={fiyatYetkiliMi(rol)} />
        </details>
      )}

      {musteri && (
        <div className="kart" style={{ marginBottom: 16 }}>
          <div className="kart-bas">
            <h2>Şubeler / teslim yerleri</h2>
            <span className="soluk">{subeler.filter((s) => s.aktif).length} açık şube · satışta şube seçimi zorunlu</span>
          </div>
          {subeler.length > 0 && (
            <div className="tablo-kutu">
              <table className="kart-tablo liste-tablo">
                <tbody>
                  {subeler.map((s) =>
                    duzenlemeYetkisiVarMi(rol) ? (
                      <SubeSatiri key={s.id} sube={s} iller={iller} />
                    ) : (
                      <tr key={s.id} style={s.aktif ? undefined : { opacity: 0.6 }}>
                        <td className="liste-baslik">
                          <b>{s.kod}</b>
                          {!s.aktif && <span className="etk e-kirmizi" style={{ marginLeft: 6 }}>kapalı</span>}
                        </td>
                        <td data-label="Adres">{s.adres}</td>
                        <td data-label="İl">{ilAdi.get(s.il_kodu)}</td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}
          {duzenlemeYetkisiVarMi(rol) && (
            <details className="form-ac" open={subeler.length === 0}>
              <summary className="kart-ic">
                <span className="btn btn-cizgi">+ Yeni şube ekle</span>
              </summary>
              <div className="kart-ic" style={{ paddingTop: 0 }}>
                <YeniSubeFormu cariId={cari.id} iller={iller} />
              </div>
            </details>
          )}
          {subeler.length === 0 && !duzenlemeYetkisiVarMi(rol) && <p className="bos">Şube yok; satış yapılabilmesi için en az bir şube açılmalı.</p>}
        </div>
      )}

      <div className="izgara g3" style={{ marginBottom: 16 }}>
        <div className="kart kart-ic metrik">
          <div className="etiket">{cari.tur === "musteri" ? "Alacağımız" : "Borcumuz"}</div>
          <div className={`deger num${yuruyen > 0 ? " kirmizi" : ""}`}>{tl(yuruyen)}</div>
          <div className="alt">{yuruyen < 0 ? "Ters bakiye (fazla ödeme / avans)" : "Güncel bakiye"}</div>
        </div>
        <div className="kart kart-ic metrik">
          <div className="etiket">Toplam borç kaydı</div>
          <div className="deger num">{tl(toplamBorc)}</div>
        </div>
        <div className="kart kart-ic metrik">
          <div className="etiket">Toplam alacak kaydı</div>
          <div className="deger num">{tl(toplamAlacak)}</div>
        </div>
      </div>

      <div className="kart">
        <div className="kart-bas">
          <h2>Cari ekstre</h2>
          <span className="soluk">{satirlar.length} hareket</span>
        </div>
        {satirlar.length === 0 ? (
          <p className="bos">Bu cariyle henüz hareket yok.</p>
        ) : (
          <div className="tablo-kutu">
            <table className="kart-tablo liste-tablo">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>İşlem</th>
                  <th className="sag">Borç</th>
                  <th className="sag">Alacak</th>
                  <th className="sag">Bakiye</th>
                </tr>
              </thead>
              <tbody>
                {gosterim.map(({ s, bakiye }) => {
                  const f = s.yevmiye_fisleri;
                  const yol = belgeBaglantisi(f.kaynak_id, f.kaynak_tur);
                  return (
                    <tr key={s.id} style={f.kaynak_tur === "iptal" ? { opacity: 0.7 } : undefined}>
                      <td className="num">{tarihTR(f.tarih)}</td>
                      <td data-label="İşlem" className="liste-baslik">
                        <span className={`etk ${f.kaynak_tur === "iptal" ? "e-kirmizi" : "e-gri"}`}>{KAYNAK_ADI[f.kaynak_tur] ?? f.kaynak_tur}</span>{" "}
                        {yol ? <Link href={yol}>{f.aciklama}</Link> : f.aciklama}
                      </td>
                      <td data-label="Borç" className="sag num">
                        {Number(s.borc) > 0 ? tl(s.borc) : ""}
                      </td>
                      <td data-label="Alacak" className="sag num">
                        {Number(s.alacak) > 0 ? tl(s.alacak) : ""}
                      </td>
                      <td data-label="Bakiye" className="sag num ana-deger">
                        <b>{tl(bakiye)}</b>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
