import Link from "next/link";
import { HedefFormu, KisiUretimGirisi, SorumluSecimi, type KayitliSatir, type UrunSecenegi } from "@/components/uretim/KisiUretimFormlari";
import { sayi, tarihTR } from "@/lib/imece";
import {
  YERLER,
  YER_ADI,
  aralikKaydir,
  aralikSinirlari,
  gunEkle,
  hedefKarsilastir,
  hedefKayitlari,
  hiz,
  isGunuSayisi,
  kisiToplamlari,
  uretimKayitlari,
  type Aralik,
} from "@/lib/kisi-uretim";
import { mevcutRol } from "@/lib/rol";
import { aliciAdi, maasGorurMu } from "@/lib/roller";
import { createClient } from "@/lib/supabase/server";
import { bugunIstanbul } from "@/lib/tarih";
import type { KullaniciRolu, PersonelUretim, StokKarti, UretimYeri } from "@/types/database";

type Gorunum = "giris" | "gun" | "rapor";
type Kisi = { id: string; ad_soyad: string; yer: UretimYeri | null; calisiyor: boolean };

const ARALIK_ADI: Record<Aralik, string> = { gun: "Gün", hafta: "Hafta", ay: "Ay" };
const gunAdi = (t: string, bicim: "long" | "short") =>
  new Intl.DateTimeFormat("tr-TR", { weekday: bicim, timeZone: "UTC" }).format(new Date(`${t}T12:00:00Z`));
const hizYazisi = (h: number | null, birim: string) => (h === null ? "" : `${sayi(Math.round(h * 10) / 10)} ${birim}`);
const satira = (k: { urun_karti_id: string; birim: KayitliSatir["birim"]; miktar: number; saat?: number | null }): KayitliSatir => ({
  urun_karti_id: k.urun_karti_id,
  birim: k.birim,
  miktar: Number(k.miktar),
  saat: k.saat ? Number(k.saat) : null,
});

export default async function KisiUretimiPage({
  searchParams,
}: {
  searchParams: Promise<{ gorunum?: string; tarih?: string; yer?: string; aralik?: string; kisi?: string }>;
}) {
  const q = await searchParams;
  const supabase = await createClient();
  const [rol, { data: oturum }] = await Promise.all([mevcutRol(), supabase.auth.getUser()]);
  const yonetim = maasGorurMu(rol);
  const { data: atamaVeri } = await supabase.from("uretim_sorumlulari").select("profil_id, yer");
  const atamalar = (atamaVeri ?? []) as { profil_id: string; yer: UretimYeri }[];
  const kendiYeri = atamalar.find((a) => a.profil_id === oturum.user?.id)?.yer;
  const yerler = yonetim ? YERLER : kendiYeri ? [kendiYeri] : [];

  if (yerler.length === 0) {
    return (
      <div className="kart kart-ic">
        <p className="not">
          Kişi üretimini yönetim ve bu iş için seçilen sorumlular girer. Girişi siz yapacaksanız yönetimden bu sayfanın altındaki “Girişi kim yapacak?”
          bölümünde sizi seçmesini isteyin.
        </p>
      </div>
    );
  }

  const bugun = bugunIstanbul();
  const gorunum: Gorunum = q.gorunum === "rapor" || q.gorunum === "gun" ? q.gorunum : "giris";
  const tarihGecerli = q.tarih && /^\d{4}-\d{2}-\d{2}$/.test(q.tarih) && !Number.isNaN(Date.parse(q.tarih));
  // Hedef ileri tarihe yazılabilir; yapılan iş yazılamaz.
  const tarih = tarihGecerli && (gorunum === "gun" || q.tarih! <= bugun) ? q.tarih! : bugun;
  const aralik: Aralik = gorunum === "giris" ? "gun" : q.aralik === "gun" || q.aralik === "hafta" || q.aralik === "ay" ? q.aralik : gorunum === "gun" ? "gun" : "hafta";
  // Raporda yer seçilmemişse yönetim ikisini birden görür; giriş her zaman tek yer içindir.
  const secilenYer = yerler.find((y) => y === q.yer) ?? (gorunum === "rapor" && yerler.length > 1 ? undefined : yerler[0]);
  const { bas, son } = aralikSinirlari(tarih, aralik);

  const { data: kisiVeri, error: kisiHata } = await supabase.rpc("kisi_uretim_kisileri", { p_tarih: son });
  const kisiler = (kisiVeri ?? []) as Kisi[];
  const kisiAdi = new Map(kisiler.map((k) => [k.id, k.ad_soyad]));
  const kisi = gorunum === "rapor" && q.kisi && kisiAdi.has(q.kisi) ? q.kisi : undefined;

  const [{ kayitlar, hata: kayitHata }, { data: kartVeri }] = await Promise.all([
    uretimKayitlari(supabase, { bas, son, yer: secilenYer, kisi }),
    supabase.from("stok_kartlari").select("id, ad, birim, aktif, birlestirildigi_kart").in("tur", ["mamul", "yari_mamul"]).order("ad"),
  ]);
  const kartlar = (kartVeri ?? []) as Pick<StokKarti, "id" | "ad" | "birim" | "aktif" | "birlestirildigi_kart">[];
  const urunAdi = new Map(kartlar.map((k) => [k.id, k.ad]));
  const hata = kisiHata?.message ?? kayitHata;

  const adres = (p: { gorunum?: Gorunum; tarih?: string; yer?: string; aralik?: Aralik; kisi?: string }) => {
    // Sekme değişince aralık o sekmenin kendi varsayılanına döner (hedef: gün, rapor: hafta).
    const s = { gorunum, tarih, yer: secilenYer ?? "", aralik: p.gorunum ? undefined : aralik, kisi: kisi ?? "", ...p };
    const u = new URLSearchParams({ gorunum: s.gorunum, tarih: s.tarih });
    if (s.yer) u.set("yer", s.yer);
    if (s.gorunum !== "giris" && s.aralik) u.set("aralik", s.aralik);
    if (s.gorunum === "rapor" && s.kisi) u.set("kisi", s.kisi);
    return `/uretim/kisiler?${u}`;
  };
  const sonraki = aralikKaydir(tarih, aralik, 1);
  const ileriVar = gorunum === "gun" || sonraki <= bugun;

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>Kişi Üretimi</h1>
          <p>
            {bas === son ? `${tarihTR(bas)} ${gunAdi(bas, "long")}` : `${tarihTR(bas)} – ${tarihTR(son)}`} ·{" "}
            {secilenYer ? YER_ADI[secilenYer] : "Merkez ve şube"}. Yalnız takip içindir; maaşı ve stoğu değiştirmez.
          </p>
        </div>
        <div className="ust-araclar">
          <Link href={adres({ tarih: aralikKaydir(tarih, aralik, -1) })} className="btn btn-cizgi" aria-label="Önceki">
            ‹
          </Link>
          <form method="get" style={{ display: "flex", gap: 8 }}>
            <input type="hidden" name="gorunum" value={gorunum} />
            {secilenYer && <input type="hidden" name="yer" value={secilenYer} />}
            {gorunum !== "giris" && <input type="hidden" name="aralik" value={aralik} />}
            {kisi && <input type="hidden" name="kisi" value={kisi} />}
            <input
              key={tarih}
              type="date"
              name="tarih"
              defaultValue={tarih}
              max={gorunum === "gun" ? undefined : bugun}
              aria-label="Tarih"
              style={{ minHeight: 42 }}
            />
            <button type="submit" className="btn btn-cizgi">
              Git
            </button>
          </form>
          {ileriVar && (
            <Link href={adres({ tarih: sonraki })} className="btn btn-cizgi" aria-label="Sonraki">
              ›
            </Link>
          )}
        </div>
      </div>

      <div className="sekmeler">
        {(
          [
            ["giris", "Üretim gir"],
            ["gun", "Hedef ve sonuç"],
            ["rapor", "Rapor"],
          ] as const
        ).map(([g, ad]) => (
          <Link key={g} href={adres({ gorunum: g })} className={g === gorunum ? "aktif" : undefined}>
            {ad}
          </Link>
        ))}
      </div>
      {yerler.length > 1 && (
        <div className="sekmeler" aria-label="Yer">
          {gorunum === "rapor" && (
            <Link href={adres({ yer: "" })} className={secilenYer ? undefined : "aktif"}>
              İkisi birden
            </Link>
          )}
          {yerler.map((y) => (
            <Link key={y} href={adres({ yer: y })} className={y === secilenYer ? "aktif" : undefined}>
              {YER_ADI[y]}
            </Link>
          ))}
        </div>
      )}

      {hata ? (
        <p className="mesaj hata">Kayıtlar okunamadı: {hata}</p>
      ) : gorunum === "rapor" ? (
        Rapor()
      ) : gorunum === "gun" ? (
        await GunSonucu(secilenYer!)
      ) : (
        Giris(secilenYer!)
      )}
      {!hata && gorunum === "giris" && yonetim && (await SorumluKarti())}
    </>
  );

  /** Seçim listesi: aktif kartlar + kaydı olan eski kartlar. */
  function urunSecenekleri(kullanilan: string[]): UrunSecenegi[] {
    return kartlar
      .filter((k) => (k.aktif && !k.birlestirildigi_kart) || kullanilan.includes(k.id))
      .map((k) => ({ id: k.id, ad: k.ad, birim: k.birim === "kg" || k.birim === "g" ? "kg" : "adet" }));
  }

  function Giris(yer: UretimYeri) {
    const grup: Record<string, KayitliSatir[]> = {};
    for (const k of kayitlar) (grup[k.personel_id] ??= []).push(satira(k));
    const buradaMi = (k: Kisi) => Boolean(grup[k.id]) || (k.calisiyor && (k.yer ?? "merkez") === yer);
    const secenek = (k: Kisi) => ({
      id: k.id,
      ad: k.ad_soyad,
      not: k.yer === null ? "yeri seçilmedi" : k.yer !== yer ? `asıl yeri ${YER_ADI[k.yer]}` : undefined,
    });
    return (
      <div className="kart" style={{ marginBottom: 16 }}>
        <div className="kart-bas">
          <h2>{YER_ADI[yer]}: kim ne yaptı?</h2>
          <span className="soluk">
            {Object.keys(grup).length} kişi girildi
          </span>
        </div>
        <p className="soluk" style={{ padding: "12px 20px 0", margin: 0, fontSize: 13.5 }}>
          İsme dokunun, yaptığı ürünü, miktarı ve kaç saatte yaptığını yazın. İşi birlikte yaptılarsa herkese kendi payını yazın.
        </p>
        <KisiUretimGirisi
          key={`${tarih}-${yer}`}
          kisiler={kisiler.filter(buradaMi).map(secenek)}
          digerleri={kisiler.filter((k) => k.calisiyor && !buradaMi(k)).map(secenek)}
          kayitlar={grup}
          tarih={tarih}
          yer={yer}
          urunler={urunSecenekleri(kayitlar.map((k) => k.urun_karti_id))}
        />
      </div>
    );
  }

  function AralikSecimi() {
    return (
      <div className="sekmeler" style={{ margin: 0 }}>
        {(Object.keys(ARALIK_ADI) as Aralik[]).map((a) => (
          <Link key={a} href={adres({ aralik: a })} className={a === aralik ? "aktif" : undefined}>
            {ARALIK_ADI[a]}
          </Link>
        ))}
      </div>
    );
  }

  async function GunSonucu(yer: UretimYeri) {
    // Hedef güne yazılır; hafta ve ay günlerin toplamıdır.
    const donem = aralik === "gun" ? null : aralik;
    const bitti = son < bugun;
    const [{ kayitlar: hedefler, hata: hedefHata }, onceki, { data: partiVeri, error: partiHata }] = await Promise.all([
      hedefKayitlari(supabase, { bas, son, yer }),
      uretimKayitlari(supabase, { bas: gunEkle(bas, -30), son: gunEkle(bas, -1), yer }),
      supabase
        .from("uretim_partileri")
        .select("id, parti_no, tarih, urun_karti_id, uretilen_miktar, olusturan, profiller:profiller!olusturan(ad_soyad, rol)")
        .gte("tarih", bas)
        .lte("tarih", son)
        .eq("durum", "tamamlandi")
        .order("parti_no"),
    ]);
    if (hedefHata || onceki.hata) return <p className="mesaj hata">Hedefler okunamadı: {hedefHata ?? onceki.hata}</p>;
    const hedefliGun = new Set(hedefler.map((h) => h.tarih)).size;
    const cumartesi = gunEkle(aralikSinirlari(tarih, "hafta").bas, 5);
    const aySonu = aralikSinirlari(tarih, "ay").son;
    const sonlar = [
      { son: tarih, ad: "Yalnız bu gün" },
      ...(cumartesi > tarih ? [{ son: cumartesi, ad: `Cumartesiye kadar her gün (${tarihTR(cumartesi)})` }] : []),
      ...(aySonu > tarih && aySonu !== cumartesi ? [{ son: aySonu, ad: `Ay sonuna kadar her gün (${tarihTR(aySonu)})` }] : []),
    ];
    const satirlar = hedefKarsilastir(kayitlar, hedefler, onceki.kayitlar).sort((a, b) =>
      (urunAdi.get(a.urun) ?? "").localeCompare(urunAdi.get(b.urun) ?? "", "tr")
    );
    const partiler = (partiVeri ?? []) as unknown as {
      id: string;
      parti_no: number;
      tarih: string;
      uretilen_miktar: number | null;
      urun_karti_id: string;
      profiller: { ad_soyad: string; rol: KullaniciRolu } | null;
    }[];
    return (
      <>
        <div className="kart" style={{ marginBottom: 16 }}>
          <div className="kart-bas" style={{ flexWrap: "wrap" }}>
            <h2>Hedef tuttu mu?</h2>
            {AralikSecimi()}
          </div>
          {satirlar.length === 0 ? (
            <p className="bos">Bu dönem için hedef ya da üretim yazılmamış.</p>
          ) : (
            <div className="tablo-kutu">
              <table className="kart-tablo">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th className="sag">Hedef</th>
                    <th className="sag">Yapılan</th>
                    <th>Sonuç</th>
                    <th className="sag">Bir kişi saatte</th>
                    <th className="sag">Önceki 30 günde</th>
                  </tr>
                </thead>
                <tbody>
                  {satirlar.map((s) => (
                    <tr key={s.anahtar}>
                      <td data-label="Ürün">{urunAdi.get(s.urun) ?? "Ürün"}</td>
                      <td data-label="Hedef" className="sag num">
                        {s.hedef === null ? "" : `${sayi(s.hedef)} ${s.birim}`}
                      </td>
                      <td data-label="Yapılan" className="sag num">
                        {sayi(s.yapilan)} {s.birim}
                      </td>
                      <td data-label="Sonuç">
                        {s.hedef === null ? (
                          <span className="soluk">hedef yok</span>
                        ) : s.yapilan >= s.hedef ? (
                          <b>Hedef tuttu</b>
                        ) : (
                          <>
                            {bitti && <b>Tutmadı: </b>}
                            {sayi(Math.round((s.hedef - s.yapilan) * 1000) / 1000)} {s.birim} {bitti ? "eksik" : "kaldı"} (%
                            {Math.floor((s.yapilan / s.hedef) * 100)})
                          </>
                        )}
                      </td>
                      <td data-label="Bir kişi saatte" className="sag num">
                        {hizYazisi(s.hiz, s.birim)}
                      </td>
                      <td data-label="Önceki 30 günde" className="sag num">
                        {hizYazisi(s.oncekiHiz, s.birim)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {donem && (
            <p className="soluk" style={{ padding: "12px 20px 14px", margin: 0, fontSize: 13 }}>
              {donem === "hafta" ? "Haftalık" : "Aylık"} hedef, günlük hedeflerin toplamıdır. Bu {donem} {isGunuSayisi(bas, son)} iş gününün{" "}
              {hedefliGun} gününe hedef yazılmış. Hedef yazmak için “Gün”ü seçin.
            </p>
          )}
        </div>
        {!donem && (
          <div className="kart" style={{ marginBottom: 16 }}>
            <div className="kart-bas">
              <h2>
                {YER_ADI[yer]} için bu günün hedefi
              </h2>
              <span className="soluk">isteğe bağlı</span>
            </div>
            <p className="soluk" style={{ padding: "12px 20px 0", margin: 0, fontSize: 13.5 }}>
              Eksik personel varsa o günün hedefini düşürün; haftalık ve aylık toplam kendiliğinden değişir.
            </p>
            <HedefFormu
              key={`${tarih}-${yer}`}
              tarih={tarih}
              sonlar={sonlar}
              yer={yer}
              urunler={urunSecenekleri(hedefler.map((h) => h.urun_karti_id))}
              kayitli={hedefler.map(satira)}
            />
          </div>
        )}
        <div className="kart" style={{ marginBottom: 16 }}>
          <div className="kart-bas">
            <h2>{donem ? `Bu ${donem} stoğa girilen üretim` : "Aynı gün stoğa girilen üretim"}</h2>
            <span className="soluk">merkez ve şube birlikte</span>
          </div>
          {partiHata ? (
            <p className="mesaj hata">Stok girişleri okunamadı: {partiHata.message}</p>
          ) : partiler.length === 0 ? (
            <p className="bos">Bu dönemde stoğa üretim girilmemiş.</p>
          ) : (
            <div className="tablo-kutu">
              <table className="kart-tablo">
                <thead>
                  <tr>
                    <th>Parti</th>
                    {donem && <th>Tarih</th>}
                    <th>Ürün</th>
                    <th className="sag">Miktar</th>
                    <th>Kaydı giren</th>
                  </tr>
                </thead>
                <tbody>
                  {partiler.map((p) => (
                    <tr key={p.id}>
                      <td data-label="Parti">
                        <Link href={`/uretim/${p.id}`}>{p.parti_no}</Link>
                      </td>
                      {donem && <td data-label="Tarih">{tarihTR(p.tarih)}</td>}
                      <td data-label="Ürün">{urunAdi.get(p.urun_karti_id)}</td>
                      <td data-label="Miktar" className="sag num">
                        {sayi(p.uretilen_miktar)} {kartlar.find((k) => k.id === p.urun_karti_id)?.birim}
                      </td>
                      <td data-label="Kaydı giren">{p.profiller ? aliciAdi(p.profiller) : ""}</td>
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

  function Rapor() {
    const gunler = aralik === "gun" ? [] : Array.from({ length: aralik === "hafta" ? 7 : Number(son.slice(8)) }, (_, i) => gunEkle(bas, i));
    const satirlar = kisiToplamlari(kayitlar).sort(
      (a, b) =>
        (kisiAdi.get(a.personel) ?? "").localeCompare(kisiAdi.get(b.personel) ?? "", "tr") ||
        (urunAdi.get(a.urun) ?? "").localeCompare(urunAdi.get(b.urun) ?? "", "tr")
    );
    const gunSayisi = (id: string) => new Set(kayitlar.filter((k: PersonelUretim) => k.personel_id === id).map((k) => k.tarih)).size;
    return (
      <div className="kart" style={{ marginBottom: 16 }}>
        <div className="kart-bas" style={{ flexWrap: "wrap" }}>
          {AralikSecimi()}
          <form method="get" style={{ display: "flex", gap: 8 }}>
            <input type="hidden" name="gorunum" value="rapor" />
            <input type="hidden" name="tarih" value={tarih} />
            <input type="hidden" name="aralik" value={aralik} />
            {secilenYer && <input type="hidden" name="yer" value={secilenYer} />}
            <select key={kisi ?? ""} name="kisi" defaultValue={kisi ?? ""} aria-label="Kişi" style={{ minHeight: 42 }}>
              <option value="">Herkes</option>
              {kisiler.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.ad_soyad}
                </option>
              ))}
            </select>
            <button type="submit" className="btn btn-cizgi">
              Göster
            </button>
          </form>
        </div>
        {satirlar.length === 0 ? (
          <p className="bos">Bu dönemde kişi üretimi girilmemiş.</p>
        ) : (
          <div className="tablo-kutu">
            <table className={aralik === "ay" ? "kart-tablo ay-gunleri" : "kart-tablo"}>
              <thead>
                <tr>
                  <th>Kişi</th>
                  <th>Ürün</th>
                  {gunler.map((g) => (
                    <th key={g} className="sag">
                      {gunAdi(g, "short")} {aralik === "ay" && <br />}
                      {Number(g.slice(8))}
                    </th>
                  ))}
                  <th className="sag">Toplam</th>
                  {aralik !== "gun" && <th className="sag">Günlük ortalama</th>}
                  <th className="sag">Saat</th>
                  <th className="sag">Saatte</th>
                </tr>
              </thead>
              <tbody>
                {satirlar.map((s, i) => (
                  <tr key={`${s.personel}-${s.urun}-${s.birim}`}>
                    <td data-label="Kişi">
                      {satirlar[i - 1]?.personel === s.personel ? (
                        <span className="soluk">{kisiAdi.get(s.personel)}</span>
                      ) : (
                        <>
                          <b>{kisiAdi.get(s.personel)}</b>
                          {aralik !== "gun" && <small className="soluk"> · {gunSayisi(s.personel)} gün</small>}
                        </>
                      )}
                    </td>
                    <td data-label="Ürün">{urunAdi.get(s.urun) ?? "Ürün"}</td>
                    {gunler.map((g) => (
                      <td key={g} data-label={`${gunAdi(g, "short")} ${Number(g.slice(8))}`} className="sag num">
                        {s.gunler.has(g) ? sayi(s.gunler.get(g)) : ""}
                      </td>
                    ))}
                    <td data-label="Toplam" className="sag num">
                      <b>
                        {sayi(s.miktar)} {s.birim}
                      </b>
                    </td>
                    {aralik !== "gun" && (
                      <td data-label="Günlük ortalama" className="sag num">
                        {sayi(Math.round((s.miktar / s.gunler.size) * 100) / 100)} {s.birim}
                        <small className="soluk"> · {s.gunler.size} gün</small>
                      </td>
                    )}
                    <td data-label="Saat" className="sag num">
                      {s.saat ? sayi(s.saat) : ""}
                    </td>
                    <td data-label="Saatte" className="sag num">
                      {hizYazisi(hiz(s), s.birim)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="soluk" style={{ padding: "0 20px 14px", fontSize: 13 }}>
          {aralik !== "gun" && "“Günlük ortalama”, toplamın o ürün için kayıt girilen gün sayısına bölünmesidir. "}
          “Saatte” yalnız saati yazılmış işlerden hesaplanır.
        </p>
      </div>
    );
  }

  async function SorumluKarti() {
    const { data } = await supabase.from("profiller").select("id, ad_soyad, rol").eq("rol", "depo").order("ad_soyad");
    const profiller = (data ?? []) as { id: string; ad_soyad: string }[];
    return (
      <div className="kart">
        <div className="kart-bas">
          <h2>Girişi kim yapacak?</h2>
        </div>
        <p className="soluk" style={{ padding: "12px 20px 0", margin: 0, fontSize: 13.5 }}>
          Yönetim ve ön muhasebe zaten girebilir. Burada seçtiğiniz kişi yalnız kendi yerinin üretimini girer ve görür; ücret, izin ve kişisel bilgileri
          göremez. Listede “Depo / üretim görevlisi” rolündekiler çıkar; yeni kişi Ayarlar’dan eklenir.
        </p>
        {profiller.length === 0 ? (
          <p className="bos">Bu rolde kullanıcı yok.</p>
        ) : (
          <SorumluSecimi
            kisiler={profiller.map((p) => ({ id: p.id, ad: p.ad_soyad, yer: atamalar.find((a) => a.profil_id === p.id)?.yer ?? null }))}
          />
        )}
      </div>
    );
  }
}
