import { hepsiniGetir, tek, type Istemci } from "./sorgu";
import { ayAdi, yuvarla, type Donem, type Hucre, type Rapor, type RaporBolumu } from "./tipler";

type Satir = {
  hesap_kodu: string;
  borc: number;
  alacak: number;
  aciklama: string | null;
  yevmiye_fisleri: { fis_no: number; tarih: string; aciklama: string; kaynak_tur: string; kaynak_id: string | null } | null;
};
type Sonuc<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

const KAYNAK_SAYFASI: Record<string, string> = { alis: "/alis/", tuketim: "/stok/tuketim/" };

/** 7/A gider hesaplarının (730, 760, 770…) seçilen aydaki hareketleri: hesap bazında toplam + satır satır döküm. */
export async function giderRaporu(s: Istemci, d: Donem): Promise<Rapor> {
  const [satirlar, { data: hesaplar, error }] = await Promise.all([
    hepsiniGetir<Satir>((bas, son) =>
      s
        .from("yevmiye_satirlari")
        .select("hesap_kodu, borc, alacak, aciklama, yevmiye_fisleri!inner(fis_no, tarih, aciklama, kaynak_tur, kaynak_id)")
        .like("hesap_kodu", "7%")
        .gte("yevmiye_fisleri.tarih", d.bas)
        .lte("yevmiye_fisleri.tarih", d.son)
        .order("id")
        .range(bas, son) as unknown as Sonuc<Satir>
    ),
    s.from("hesap_plani").select("kod, ad"),
  ]);
  if (error) throw new Error(`Rapor verisi okunamadı: ${error.message}`);
  const ad = new Map((hesaplar ?? []).map((h) => [h.kod, h.ad]));

  const gruplar = new Map<string, { satir: Hucre[]; yol: string | null; tarih: string; fisNo: number }[]>();
  for (const x of satirlar) {
    const f = tek(x.yevmiye_fisleri);
    if (!f) continue;
    const ana = x.hesap_kodu.split(".")[0];
    const tutar = yuvarla(Number(x.borc) - Number(x.alacak));
    const detay = x.aciklama && x.aciklama !== f.aciklama ? x.aciklama : "";
    const sayfa = KAYNAK_SAYFASI[f.kaynak_tur];
    const liste = gruplar.get(ana) ?? [];
    liste.push({
      satir: [f.tarih, f.aciklama, x.hesap_kodu === ana ? "" : `${x.hesap_kodu} · ${ad.get(x.hesap_kodu) ?? ""}`, detay, f.fis_no, tutar],
      yol: sayfa && f.kaynak_id ? sayfa + f.kaynak_id : null,
      tarih: f.tarih,
      fisNo: f.fis_no,
    });
    gruplar.set(ana, liste);
  }

  const kodlar = [...gruplar.keys()].sort((a, b) => a.localeCompare(b, "tr", { numeric: true }));
  const toplam = (k: string) => yuvarla(gruplar.get(k)!.reduce((t, r) => t + Number(r.satir[5]), 0));
  const genel = yuvarla(kodlar.reduce((t, k) => t + toplam(k), 0));

  const ozet: RaporBolumu = {
    baslik: "Hesap bazında toplam",
    sutunlar: [
      { ad: "Hesap kodu", tur: "metin" },
      { ad: "Hesap adı", tur: "metin" },
      { ad: "Kayıt sayısı", tur: "sayi" },
      { ad: "Tutar", tur: "tl" },
    ],
    satirlar: kodlar.map((k) => [k, ad.get(k) ?? "", gruplar.get(k)!.length, toplam(k)]),
    toplam: ["", "Genel toplam", satirlar.length, genel],
  };

  const dokumler: RaporBolumu[] = kodlar.map((k) => {
    const liste = gruplar.get(k)!.sort((a, b) => a.tarih.localeCompare(b.tarih) || a.fisNo - b.fisNo);
    return {
      baslik: `${k} · ${ad.get(k) ?? ""}`,
      sutunlar: [
        { ad: "Tarih", tur: "tarih" },
        { ad: "Kayıt", tur: "metin" },
        { ad: "Alt hesap", tur: "metin" },
        { ad: "Satır açıklaması", tur: "metin" },
        { ad: "Fiş no", tur: "sayi" },
        { ad: "Tutar", tur: "tl" },
      ],
      satirlar: liste.map((r) => r.satir),
      baglantilar: liste.map((r) => r.yol),
      toplam: ["", "Ara toplam", "", "", null, toplam(k)],
    };
  });

  return {
    baslik: "Gider dökümü",
    donemYazisi: ayAdi(d.ay),
    notlar: [
      "7 ile başlayan gider hesaplarının (730 Genel Üretim, 760 Pazarlama Satış Dağıtım, 770 Genel Yönetim…) yalnızca seçilen aydaki kayıtlarıdır.",
      "Tutar KDV hariçtir. İptal edilen kayıtlar eksi tutarla görünür, toplamdan düşer.",
      "Alış ve tüketim kayıtlarının adına tıklayınca belgenin kendisi açılır.",
    ],
    bolumler: [ozet, ...dokumler],
  };
}
