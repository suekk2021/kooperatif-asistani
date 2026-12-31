import { tarihTR } from "@/lib/imece";
import { hepsiniGetir, tek, type Istemci } from "./sorgu";
import { yuvarla, type Hucre, type Rapor, type RaporBolumu, type Sutun, type TarihAraligi } from "./tipler";

type Kart = { kod: string; ad: string; birim: string };
type Cari = { kod: string; unvan: string };
type Kalem = {
  sira: number;
  stok_karti_id: string | null;
  hesap_kodu: string | null;
  aciklama: string | null;
  miktar: number;
  tutar: number;
  kdv_tutari: number;
  stok_kartlari: Kart | null;
  hesap_plani: { ad: string } | null;
  alis_faturalari: { id: string; tarih: string; belge_no: string; cari_id: string; cariler: Cari | null } | null;
};
type IadeKalemi = {
  sira: number;
  stok_karti_id: string;
  miktar: number;
  tutar: number;
  kdv_tutari: number;
  stok_kartlari: Kart | null;
  iadeler: { id: string; iade_no: number; tarih: string; belge_no: string | null; cari_id: string; cariler: Cari | null } | null;
};
type Sonuc<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Alış ve iade kalemleri tek biçimde; iadede miktar ve tutarlar eksidir. */
type Satir = {
  malzeme: boolean;
  iade: boolean;
  anahtar: string;
  kod: string;
  ad: string;
  aciklama: string;
  birim: string;
  miktar: number;
  tutar: number;
  kdv: number;
  tarih: string;
  belge: string;
  sira: number;
  yol: string;
  cariId: string;
  cari: string;
};

const miktarYuvarla = (n: number) => Math.round(n * 1000) / 1000;
const topla = (l: Satir[], f: (x: Satir) => number) => yuvarla(l.reduce((t, x) => t + f(x), 0));
const tutarlar = (l: Satir[]) => {
  const haric = topla(l, (x) => x.tutar);
  const kdv = topla(l, (x) => x.kdv);
  return [haric, kdv, yuvarla(haric + kdv)];
};
const TUTAR_SUTUNLARI: Sutun[] = [
  { ad: "KDV hariç", tur: "tl" },
  { ad: "KDV", tur: "tl" },
  { ad: "KDV dahil", tur: "tl" },
];

function grupla(liste: Satir[], anahtar: (x: Satir) => string): [string, Satir[]][] {
  const m = new Map<string, Satir[]>();
  for (const x of liste) m.set(anahtar(x), [...(m.get(anahtar(x)) ?? []), x]);
  return [...m.entries()];
}

export async function alisRaporu(s: Istemci, a: TarihAraligi): Promise<Rapor> {
  const [kalemler, iadeler] = await Promise.all([
    hepsiniGetir<Kalem>((bas, son) =>
      s
        .from("alis_kalemleri")
        .select(
          "sira, stok_karti_id, hesap_kodu, aciklama, miktar, tutar, kdv_tutari, stok_kartlari(kod, ad, birim), hesap_plani(ad), alis_faturalari!inner(id, tarih, belge_no, cari_id, cariler(kod, unvan))"
        )
        .eq("alis_faturalari.durum", "kayitli")
        .gte("alis_faturalari.tarih", a.bas)
        .lte("alis_faturalari.tarih", a.son)
        .order("id")
        .range(bas, son) as unknown as Sonuc<Kalem>
    ),
    hepsiniGetir<IadeKalemi>((bas, son) =>
      s
        .from("iade_kalemleri")
        .select(
          "sira, stok_karti_id, miktar, tutar, kdv_tutari, stok_kartlari(kod, ad, birim), iadeler!inner(id, iade_no, tarih, belge_no, cari_id, cariler(kod, unvan))"
        )
        .eq("iadeler.tur", "alis")
        .eq("iadeler.durum", "kayitli")
        .gte("iadeler.tarih", a.bas)
        .lte("iadeler.tarih", a.son)
        .order("id")
        .range(bas, son) as unknown as Sonuc<IadeKalemi>
    ),
  ]);

  const satirlar: Satir[] = [];
  for (const k of kalemler) {
    const f = tek(k.alis_faturalari)!;
    const kart = tek(k.stok_kartlari);
    const malzeme = k.stok_karti_id !== null;
    satirlar.push({
      malzeme,
      iade: false,
      anahtar: k.stok_karti_id ?? k.hesap_kodu ?? "",
      kod: (malzeme ? kart?.kod : k.hesap_kodu) ?? "",
      ad: (malzeme ? kart?.ad : tek(k.hesap_plani)?.ad) ?? "?",
      aciklama: k.aciklama ?? "",
      birim: kart?.birim ?? "",
      miktar: Number(k.miktar),
      tutar: Number(k.tutar),
      kdv: Number(k.kdv_tutari),
      tarih: f.tarih,
      belge: f.belge_no,
      sira: k.sira,
      yol: `/alis/${f.id}`,
      cariId: f.cari_id,
      cari: tek(f.cariler)?.unvan ?? "?",
    });
  }
  for (const k of iadeler) {
    const i = tek(k.iadeler)!;
    const kart = tek(k.stok_kartlari);
    satirlar.push({
      malzeme: true,
      iade: true,
      anahtar: k.stok_karti_id,
      kod: kart?.kod ?? "",
      ad: kart?.ad ?? "?",
      aciklama: "",
      birim: kart?.birim ?? "",
      miktar: -Number(k.miktar),
      tutar: -Number(k.tutar),
      kdv: -Number(k.kdv_tutari),
      tarih: i.tarih,
      belge: `İade ${i.belge_no ?? i.iade_no}`,
      sira: k.sira,
      yol: `/iade/${i.id}`,
      cariId: i.cari_id,
      cari: tek(i.cariler)?.unvan ?? "?",
    });
  }

  satirlar.sort((x, y) => x.tarih.localeCompare(y.tarih) || x.belge.localeCompare(y.belge, "tr", { numeric: true }) || x.sira - y.sira);
  const malzemeler = satirlar.filter((x) => x.malzeme);
  const giderler = satirlar.filter((x) => !x.malzeme);
  const kodSirasi = (x: [string, Satir[]], y: [string, Satir[]]) => x[1][0].kod.localeCompare(y[1][0].kod, "tr", { numeric: true });

  const urunler = grupla(malzemeler, (x) => x.anahtar).sort(kodSirasi);
  const hesaplar = grupla(giderler, (x) => x.anahtar).sort(kodSirasi);
  const tedarikciler = grupla(satirlar, (x) => x.cariId).sort((x, y) => tutarlar(y[1])[2] - tutarlar(x[1])[2]);
  const ortalama = (l: Satir[]) => {
    const alinan = l.filter((x) => !x.iade);
    const miktar = alinan.reduce((t, x) => t + x.miktar, 0);
    return miktar > 0 ? yuvarla(topla(alinan, (x) => x.tutar) / miktar) : null;
  };

  const dokum = (baslik: string, liste: Satir[], malzeme: boolean): RaporBolumu => ({
    baslik,
    sutunlar: [
      { ad: "Tarih", tur: "tarih" },
      { ad: "Fatura no", tur: "metin" },
      { ad: "Tedarikçi", tur: "metin" },
      ...(malzeme
        ? ([{ ad: "Malzeme", tur: "metin" }, { ad: "Miktar", tur: "sayi" }, { ad: "Birim", tur: "metin" }] as Sutun[])
        : ([{ ad: "Gider hesabı", tur: "metin" }, { ad: "Açıklama", tur: "metin" }] as Sutun[])),
      ...TUTAR_SUTUNLARI,
    ],
    satirlar: liste.map((x): Hucre[] => [
      x.tarih,
      x.belge,
      x.cari,
      ...(malzeme ? [x.ad, x.miktar, x.birim] : [`${x.kod} · ${x.ad}`, x.aciklama]),
      ...tutarlar([x]),
    ]),
    baglantilar: liste.map((x) => x.yol),
    toplam: ["", "Alt toplam", "", ...(malzeme ? ["", null, ""] : ["", ""]), ...tutarlar(liste)],
  });

  return {
    baslik: "Alış raporu",
    donemYazisi: `${tarihTR(a.bas)} – ${tarihTR(a.son)}`,
    notlar: [
      "Malzeme, stok kartı seçilerek girilen alışlardır. Gider, alış formunda “+ Gider ekle” ile girilenlerdir; aynı yerden girilen demirbaşlar da (25…, 26… hesapları) bu bölümdedir.",
      "İskonto düşülmüştür. İptal edilen faturalar dahil değildir. Bu tarihler arasında girilen alış iadeleri eksi olarak görünür ve toplamdan düşer.",
      "Ortalama fiyat, iadeler hariç, KDV hariç alış tutarının alınan miktara bölünmesidir.",
      "Yalnız alış faturası olarak girilenler vardır; maaş ve depodan tüketim burada yoktur.",
    ],
    bolumler: [
      {
        baslik: "Özet",
        sutunlar: [{ ad: "Tür", tur: "metin" }, ...TUTAR_SUTUNLARI],
        satirlar: satirlar.length
          ? [
              ["Malzeme", ...tutarlar(malzemeler)],
              ["Gider", ...tutarlar(giderler)],
            ]
          : [],
        toplam: ["Genel toplam", ...tutarlar(satirlar)],
      },
      {
        baslik: "Malzemeler",
        sutunlar: [
          { ad: "Stok kodu", tur: "metin" },
          { ad: "Malzeme", tur: "metin" },
          { ad: "Miktar", tur: "sayi" },
          { ad: "Birim", tur: "metin" },
          { ad: "Ortalama fiyat", tur: "tl" },
          ...TUTAR_SUTUNLARI,
        ],
        satirlar: urunler.map(([, l]) => [
          l[0].kod,
          l[0].ad,
          miktarYuvarla(l.reduce((t, x) => t + x.miktar, 0)),
          l[0].birim,
          ortalama(l),
          ...tutarlar(l),
        ]),
        baglantilar: urunler.map(([id]) => `/stok/${id}`),
        toplam: ["", "Malzeme alt toplamı", null, "", null, ...tutarlar(malzemeler)],
      },
      {
        baslik: "Giderler",
        sutunlar: [{ ad: "Hesap kodu", tur: "metin" }, { ad: "Gider hesabı", tur: "metin" }, { ad: "Kayıt sayısı", tur: "sayi" }, ...TUTAR_SUTUNLARI],
        satirlar: hesaplar.map(([kod, l]) => [kod, l[0].ad, l.length, ...tutarlar(l)]),
        toplam: ["", "Gider alt toplamı", giderler.length, ...tutarlar(giderler)],
      },
      {
        baslik: "Tedarikçi bazında",
        sutunlar: [
          { ad: "Fatura", tur: "sayi" },
          { ad: "Tedarikçi", tur: "metin" },
          { ad: "Malzeme (KDV hariç)", tur: "tl" },
          { ad: "Gider (KDV hariç)", tur: "tl" },
          { ad: "KDV", tur: "tl" },
          { ad: "KDV dahil", tur: "tl" },
        ],
        satirlar: tedarikciler.map(([, l]) => [
          new Set(l.filter((x) => !x.iade).map((x) => x.yol)).size,
          l[0].cari,
          topla(l, (x) => (x.malzeme ? x.tutar : 0)),
          topla(l, (x) => (x.malzeme ? 0 : x.tutar)),
          ...tutarlar(l).slice(1),
        ]),
        baglantilar: tedarikciler.map(([id]) => `/cariler/${id}`),
        toplam: [
          new Set(satirlar.filter((x) => !x.iade).map((x) => x.yol)).size,
          "Genel toplam",
          tutarlar(malzemeler)[0],
          tutarlar(giderler)[0],
          ...tutarlar(satirlar).slice(1),
        ],
      },
      dokum("Malzeme faturaları", malzemeler, true),
      dokum("Gider faturaları", giderler, false),
    ],
  };
}
