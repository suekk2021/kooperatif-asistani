import Link from "next/link";
import { notFound } from "next/navigation";
import { BirikmisOdeme } from "@/components/personel/BirikmisOdeme";
import { EkOdemeBitirFormu, EkOdemeFormu, PersonelBilgiFormu, UcretEkleFormu } from "@/components/personel/PersonelFormlari";
import { IzinGirFormu, IzinHakkiFormu, KisiselBilgiFormu } from "@/components/personel/PersonelEkFormlari";
import { sayi, tl, tarihTR } from "@/lib/imece";
import {
  GUN_TURU_ADI,
  MAAS_YETKI_NOTU,
  OZEL_YETKI_NOTU,
  PERFORMANS_BASLIKLARI,
  UCRET_TIPI_ADI,
  asgariYillikIzin,
  denemeBitisi,
  gecerliUcret,
  izinGunu,
  performansOrtalamasi,
  tamYil,
} from "@/lib/personel";
import { ayAdi } from "@/lib/raporlar/tipler";
import { mevcutRol } from "@/lib/rol";
import { aliciAdi, maasGorurMu, personelOzelGorurMu } from "@/lib/roller";
import { createClient } from "@/lib/supabase/server";
import { bugunIstanbul } from "@/lib/tarih";
import type {
  GunTuru,
  KullaniciRolu,
  Personel,
  PersonelBilgisi,
  PersonelDegerlendirmesi,
  PersonelEkOdemesi,
  PersonelIzinHakki,
  PersonelUcreti,
  PuantajGunu,
} from "@/types/database";

const IZIN_SAYILAN: GunTuru[] = ["yillik_izin", "mazeret_izni", "ucretsiz_izin", "raporlu", "izinli"];

const TABLO_ADI: Record<string, string> = {
  personeller: "Kişi bilgisi",
  personel_ucretleri: "Ücret",
  personel_ek_odemeleri: "Ek ödeme",
  puantaj: "Puantaj",
  maas_aylik: "Ay sonu",
  personel_izin_haklari: "İzin hakkı",
  personel_bilgileri: "Kişisel bilgiler",
  personel_degerlendirmeleri: "Performans",
  personel_uretim: "Üretim",
};
const ISLEM_ADI: Record<string, string> = { INSERT: "eklendi", UPDATE: "değiştirildi", DELETE: "silindi" };

export default async function PersonelKartiPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ilk?: string; son?: string }>;
}) {
  const rol = await mevcutRol();
  if (!maasGorurMu(rol)) {
    return (
      <div className="kart kart-ic">
        <p className="not">{MAAS_YETKI_NOTU}</p>
      </div>
    );
  }
  const { id } = await params;
  const { ilk, son } = await searchParams;
  const supabase = await createClient();
  const { data: p } = await supabase.from("personeller").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const personel = p as Personel;

  const ozel = personelOzelGorurMu(rol);
  const [{ data: uv }, { data: ev }, { data: kv }, { data: kisiler }, izinler, haklar, bilgi, puanlar] = await Promise.all([
    supabase.from("personel_ucretleri").select("*").eq("personel_id", id).order("baslangic", { ascending: false }),
    supabase.from("personel_ek_odemeleri").select("*").eq("personel_id", id).order("baslangic", { ascending: false }),
    supabase
      .from("maas_degisiklik_kaydi")
      .select("tablo, islem, kullanici, zaman")
      .eq("personel_id", id)
      .order("zaman", { ascending: false })
      .limit(15),
    supabase.from("profiller").select("id, ad_soyad, rol"),
    supabase
      .from("puantaj")
      .select("tarih, gun_turu, miktar, aciklama")
      .eq("personel_id", id)
      .in("gun_turu", IZIN_SAYILAN)
      .order("tarih", { ascending: false }),
    supabase.from("personel_izin_haklari").select("*").eq("personel_id", id).order("tarih"),
    ozel ? supabase.from("personel_bilgileri").select("*").eq("personel_id", id).maybeSingle() : null,
    ozel
      ? supabase.from("personel_degerlendirmeleri").select("*").eq("personel_id", id).order("donem", { ascending: false }).limit(12)
      : null,
  ]);
  const ucretler = (uv ?? []) as PersonelUcreti[];
  const ekler = (ev ?? []) as PersonelEkOdemesi[];
  const bugun = bugunIstanbul();
  const guncel = gecerliUcret(ucretler, bugun);

  const adlar = new Map((kisiler ?? []).map((k) => [k.id as string, aliciAdi(k as { ad_soyad: string; rol: KullaniciRolu | null })]));
  const gecmis = kv ?? [];

  const izinGunleri = ((izinler.data ?? []) as Pick<PuantajGunu, "tarih" | "gun_turu" | "miktar" | "aciklama">[]).map((g) => ({
    ...g,
    gun: izinGunu(Number(g.miktar), gecerliUcret(ucretler, g.tarih)?.ucret_tipi),
  }));
  const izinHaklari = (haklar.data ?? []) as PersonelIzinHakki[];
  const hakToplam = izinHaklari.reduce((t, h) => t + Number(h.gun), 0);
  const kullanilanYillik = izinGunleri.filter((g) => g.gun_turu === "yillik_izin").reduce((t, g) => t + g.gun, 0);
  const buYil = bugun.slice(0, 4);
  const buYilIzin = IZIN_SAYILAN.map((t) => ({
    tur: t,
    gun: izinGunleri.filter((g) => g.gun_turu === t && g.tarih.startsWith(buYil)).reduce((a, g) => a + g.gun, 0),
  })).filter((x) => x.gun > 0 || x.tur !== "izinli");
  const calismaYili = personel.ise_baslama && personel.ise_baslama <= bugun ? tamYil(personel.ise_baslama, bugun) : 0;
  const denemeSonu = denemeBitisi(personel);
  const kisisel = (bilgi?.data ?? null) as PersonelBilgisi | null;
  const degerlendirmeler = (puanlar?.data ?? []) as PersonelDegerlendirmesi[];
  const okumaHatasi = izinler.error ?? haklar.error ?? bilgi?.error ?? puanlar?.error;

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>{personel.ad_soyad}</h1>
          <p>
            {personel.unvan && `${personel.unvan} · `}
            {guncel ? `Güncel ücret: ${tl(guncel.tutar)} (${UCRET_TIPI_ADI[guncel.ucret_tipi].toLocaleLowerCase("tr")})` : "Ücret girilmedi."}
            {denemeSonu && ` · Deneme süresi ${denemeSonu >= bugun ? "bitişi" : "bitti"}: ${tarihTR(denemeSonu)}`}
          </p>
        </div>
        <div className="ust-araclar">
          <Link href={`/uretim/kisiler?gorunum=rapor&aralik=ay&kisi=${id}`} className="btn btn-cizgi">
            Üretimi
          </Link>
          <Link href="/personel" className="btn btn-cizgi">
            ← Personel
          </Link>
          <Link href={`/personel/puantaj?ay=${bugun.slice(0, 7)}&p=${id}`} className="btn btn-ana">
            Puantaj
          </Link>
        </div>
      </div>

      <div className="kart" style={{ marginBottom: 16 }}>
        <div className="kart-bas">
          <h2>Kişi bilgisi</h2>
        </div>
        <PersonelBilgiFormu personel={personel} />
      </div>

      <BirikmisOdeme personel={personel} ilk={ilk} son={son} buAy={bugun.slice(0, 7)} />

      {okumaHatasi && <p className="mesaj hata">Bazı bilgiler okunamadı, aşağıdaki sayılar eksik olabilir: {okumaHatasi.message}</p>}

      {ozel && (
        <div className="kart" style={{ marginBottom: 16 }}>
          <div className="kart-bas">
            <h2>Kişisel bilgiler</h2>
            {kisisel?.dogum_tarihi && <span className="soluk num">{tamYil(kisisel.dogum_tarihi, bugun)} yaşında</span>}
          </div>
          <p className="soluk kart-ic" style={{ fontSize: 13, paddingBottom: 0 }}>
            {OZEL_YETKI_NOTU}
          </p>
          <KisiselBilgiFormu personelId={id} bilgi={kisisel} />
        </div>
      )}

      <div className="kart" style={{ marginBottom: 16 }}>
        <div className="kart-bas">
          <h2>İzinler</h2>
          <span className="num">
            {izinHaklari.length > 0 ? (
              <>
                Kalan yıllık izin: <strong>{sayi(hakToplam - kullanilanYillik)} gün</strong>
              </>
            ) : (
              <span className="soluk">Yıllık izin hakkı girilmedi</span>
            )}
          </span>
        </div>
        <p className="kart-ic" style={{ paddingBottom: 0 }}>
          {buYil} yılında: {buYilIzin.map((x) => `${GUN_TURU_ADI[x.tur].toLocaleLowerCase("tr")} ${sayi(x.gun)} gün`).join(" · ")}
        </p>
        <p className="soluk kart-ic" style={{ fontSize: 13, paddingBottom: 0 }}>
          Yazdığınız izin puantaja işlenir; o günlerde yazılı çalışma saati varsa yerine izin geçer. Pazarlar ve puantajda tatil yazılı
          günler sayılmaz. Yarım gün izin için puantajda türü seçip 4 saat yazın. Ücretsiz izin ve raporlu gün maaştan kesilir.
        </p>
        <IzinGirFormu personelId={id} />
        {izinGunleri.length > 0 && (
          <details className="kart-ic">
            <summary>İzin günleri ({izinGunleri.length})</summary>
            <div className="tablo-kutu">
              <table className="kart-tablo">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Tür</th>
                    <th className="sag">Gün</th>
                    <th>Açıklama</th>
                  </tr>
                </thead>
                <tbody>
                  {izinGunleri.map((g) => (
                    <tr key={g.tarih}>
                      <td>
                        <Link href={`/personel/puantaj?ay=${g.tarih.slice(0, 7)}&p=${id}`}>{tarihTR(g.tarih)}</Link>
                      </td>
                      <td>{GUN_TURU_ADI[g.gun_turu]}</td>
                      <td className="sag num">{sayi(g.gun)}</td>
                      <td className="soluk">{g.aciklama}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
        <div className="kart-bas">
          <h2>Yıllık izin hakkı</h2>
          {izinHaklari.length > 0 && (
            <span className="soluk num">
              {sayi(hakToplam)} gün hak · {sayi(kullanilanYillik)} gün kullanıldı
            </span>
          )}
        </div>
        <p className="soluk kart-ic" style={{ fontSize: 13, paddingBottom: 0 }}>
          İlk satıra bugün elde kalan izni &quot;Devreden izin&quot; olarak yazın; sonra her yıl hak kazandıkça ekleyin. Yanlış girişi eksi
          sayıyla düzeltin.
          {calismaYili >= 1 &&
            ` Bu kişi ${calismaYili} yılını doldurdu; yasal asgari yıllık izin ${asgariYillikIzin(calismaYili)} gündür (18 yaş ve altı ile 50 yaş ve üstünde en az 20). Mali müşavirle teyit edin.`}
        </p>
        {izinHaklari.length > 0 && (
          <div className="tablo-kutu">
            <table className="kart-tablo">
              <tbody>
                {izinHaklari.map((h) => (
                  <tr key={h.id}>
                    <td>{tarihTR(h.tarih)}</td>
                    <td>{h.aciklama}</td>
                    <td className="sag num">{sayi(h.gun)} gün</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <IzinHakkiFormu personelId={id} />
      </div>

      {ozel && (
        <div className="kart" style={{ marginBottom: 16 }}>
          <div className="kart-bas">
            <h2>Performans (son 12 değerlendirme)</h2>
            <Link href="/personel/performans" className="btn btn-cizgi">
              Değerlendir
            </Link>
          </div>
          {degerlendirmeler.length === 0 ? (
            <p className="bos">Henüz değerlendirme yok.</p>
          ) : (
            <div className="tablo-kutu">
              <table className="kart-tablo">
                <thead>
                  <tr>
                    <th>Ay</th>
                    {PERFORMANS_BASLIKLARI.map((b) => (
                      <th key={b.kod} className="sag">
                        {b.ad}
                      </th>
                    ))}
                    <th className="sag">Ortalama</th>
                    <th>Not</th>
                  </tr>
                </thead>
                <tbody>
                  {degerlendirmeler.map((d) => {
                    const ort = performansOrtalamasi(d);
                    return (
                      <tr key={d.id}>
                        <td>
                          <Link href={`/personel/performans?ay=${d.donem.slice(0, 7)}`}>{ayAdi(d.donem.slice(0, 7))}</Link>
                        </td>
                        {PERFORMANS_BASLIKLARI.map((b) => (
                          <td key={b.kod} className="sag num" data-label={b.ad}>
                            {d[b.kod] ?? "—"}
                          </td>
                        ))}
                        <td className="sag num" data-label="Ortalama">
                          <strong>{ort === null ? "—" : ort.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}</strong>
                        </td>
                        <td data-label="Not">{d.notu}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="kart" style={{ marginBottom: 16 }}>
        <div className="kart-bas">
          <h2>Ücret geçmişi</h2>
        </div>
        <p className="soluk kart-ic" style={{ fontSize: 13, paddingBottom: 0 }}>
          Ücret değişince eskisini düzeltmeyin; yeni ücreti geçerli olduğu tarihle ekleyin. Böylece geçmiş aylar eski ücretle kalır. Deneme
          süresi yarım ücreti de böyle girilir: ilk tarihte yarım ücret, tam ücrete geçtiği tarihte tam ücret.
        </p>
        {ucretler.length > 0 && (
          <div className="tablo-kutu">
            <table className="kart-tablo">
              <thead>
                <tr>
                  <th>Geçerli olduğu tarih</th>
                  <th>Tip</th>
                  <th className="sag">Ücret</th>
                  <th>Açıklama</th>
                </tr>
              </thead>
              <tbody>
                {ucretler.map((u) => (
                  <tr key={u.id}>
                    <td>
                      {tarihTR(u.baslangic)}
                      {u.id === guncel?.id && <span className="soluk"> · güncel</span>}
                    </td>
                    <td>{UCRET_TIPI_ADI[u.ucret_tipi]}</td>
                    <td className="sag num">{tl(u.tutar)}</td>
                    <td className="soluk">{u.aciklama}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <UcretEkleFormu personelId={id} sonTip={guncel?.ucret_tipi ?? "aylik"} />
      </div>

      <div className="kart" style={{ marginBottom: 16 }}>
        <div className="kart-bas">
          <h2>Ek ödemeler (yol, sigorta parası…)</h2>
        </div>
        <p className="soluk kart-ic" style={{ fontSize: 13, paddingBottom: 0 }}>
          &quot;Geldiği her gün&quot;: puantajda çalıştığı her gün için bir kez eklenir (fazla mesaili gün de bir sayılır). &quot;Ayda bir&quot;:
          o ay için bir kez eklenir.
        </p>
        {ekler.length > 0 && (
          <div className="tablo-kutu">
            <table className="kart-tablo">
              <thead>
                <tr>
                  <th>Ödeme</th>
                  <th>Nasıl</th>
                  <th className="sag">Tutar</th>
                  <th>Başlangıç</th>
                  <th>Bitiş</th>
                </tr>
              </thead>
              <tbody>
                {ekler.map((e) => (
                  <tr key={e.id}>
                    <td>{e.ad}</td>
                    <td>{e.birim === "gunluk" ? "Geldiği her gün" : "Ayda bir"}</td>
                    <td className="sag num">{tl(e.tutar)}</td>
                    <td>{tarihTR(e.baslangic)}</td>
                    <td>{e.bitis ? tarihTR(e.bitis) : <EkOdemeBitirFormu id={e.id} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <EkOdemeFormu personelId={id} />
      </div>

      <div className="kart">
        <div className="kart-bas">
          <h2>Son değişiklikler</h2>
        </div>
        {gecmis.length === 0 ? (
          <p className="bos">Kayıt yok.</p>
        ) : (
          <div className="tablo-kutu">
            <table className="kart-tablo">
              <tbody>
                {gecmis.map((k, i) => (
                  <tr key={i}>
                    <td className="soluk">{new Date(k.zaman as string).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</td>
                    <td>
                      {TABLO_ADI[k.tablo as string] ?? k.tablo} {ISLEM_ADI[k.islem as string] ?? k.islem}
                    </td>
                    <td>{adlar.get(k.kullanici as string) ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
