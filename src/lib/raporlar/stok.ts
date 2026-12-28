import type { Depo, StokBirimi, StokDepoDurumu, StokTuru } from "@/types/database";
import { STOK_TURU_ADI, tarihTR } from "@/lib/imece";
import { kgKoli, koliEksikNotu, topla, type Donusum } from "./kg-koli";
import { hepsiniGetir, type Istemci } from "./sorgu";
import type { Hucre, Rapor, RaporBolumu, Sutun } from "./tipler";

type Kart = { id: string; kod: string; ad: string; tur: StokTuru; birim: StokBirimi };

const SON_URUN: StokTuru[] = ["mamul", "ticari_mal"];

/** Seçilen depolardaki bugünkü stok. depoIdler boşsa stok tutulan bütün depolar. */
export async function stokRaporu(s: Istemci, bugun: string, depolar: Depo[], depoIdler: number[]): Promise<Rapor> {
  const secili = depoIdler.length ? depolar.filter((d) => depoIdler.includes(d.id)) : depolar;
  const [kartlar, durum, donusumler] = await Promise.all([
    hepsiniGetir<Kart>((bas, son) => s.from("stok_kartlari").select("id, kod, ad, tur, birim").order("id").range(bas, son)),
    hepsiniGetir<StokDepoDurumu>((bas, son) =>
      s
        .from("stok_depo_durumu")
        .select("*")
        .in("depo_id", secili.map((d) => d.id))
        .order("stok_karti_id")
        .order("depo_id")
        .range(bas, son)
    ),
    hepsiniGetir<Donusum>((bas, son) =>
      s.from("birim_donusumleri").select("stok_karti_id, birim, katsayi").eq("aktif", true).order("id").range(bas, son)
    ),
  ]);

  const satirlar = kartlar
    .map((k) => {
      const depoda = secili.map((d) => Number(durum.find((x) => x.stok_karti_id === k.id && x.depo_id === d.id)?.miktar ?? 0));
      const miktar = Math.round(depoda.reduce((a, b) => a + b, 0) * 1000) / 1000;
      return { ...k, depoda, miktar, ...kgKoli(miktar, k.birim, donusumler.filter((d) => d.stok_karti_id === k.id)) };
    })
    .filter((k) => k.depoda.some((m) => m !== 0))
    .sort((a, b) => a.kod.localeCompare(b.kod, "tr", { numeric: true }));
  const urunler = satirlar.filter((k) => SON_URUN.includes(k.tur));
  const malzemeler = satirlar.filter((k) => !SON_URUN.includes(k.tur));

  // Tek depo seçiliyse depo sütunu toplamın aynısı olur; yalnız birden çok depoda gösterilir.
  const coklu = secili.length > 1;
  const depoSutunlari: Sutun[] = coklu ? secili.map((d) => ({ ad: d.ad, tur: "sayi" })) : [];
  const depoHucreleri = (k: { depoda: number[] }): Hucre[] => (coklu ? k.depoda : []);
  const miktarAdi = coklu ? "Toplam" : "Miktar";

  const urunBolumu: RaporBolumu = {
    baslik: "Son ürünler",
    sutunlar: [
      { ad: "Stok kodu", tur: "metin" },
      { ad: "Ürün", tur: "metin" },
      ...depoSutunlari,
      { ad: miktarAdi, tur: "sayi" },
      { ad: "Birim", tur: "metin" },
      { ad: "Kg", tur: "sayi" },
      { ad: "Koli", tur: "sayi" },
    ],
    satirlar: urunler.map((k) => [k.kod, k.ad, ...depoHucreleri(k), k.miktar, k.birim, k.kg, k.koli]),
    baglantilar: urunler.map((k) => `/stok/${k.id}`),
    toplam: ["", "Toplam", ...depoSutunlari.map(() => null), null, "", topla(urunler.map((k) => k.kg)), topla(urunler.map((k) => k.koli))],
  };
  const malzemeBolumu: RaporBolumu = {
    baslik: "Hammadde, ambalaj ve diğer malzemeler",
    sutunlar: [
      { ad: "Stok kodu", tur: "metin" },
      { ad: "Kart", tur: "metin" },
      { ad: "Tür", tur: "metin" },
      ...depoSutunlari,
      { ad: miktarAdi, tur: "sayi" },
      { ad: "Birim", tur: "metin" },
    ],
    satirlar: malzemeler.map((k) => [k.kod, k.ad, STOK_TURU_ADI[k.tur], ...depoHucreleri(k), k.miktar, k.birim]),
    baglantilar: malzemeler.map((k) => `/stok/${k.id}`),
  };

  const eksiVar = satirlar.some((k) => k.depoda.some((m) => m < 0));
  return {
    baslik: "Stok raporu",
    donemYazisi: `${tarihTR(bugun)} itibarıyla · ${secili.map((d) => d.ad).join(", ")}`,
    notlar: [
      "Şu anki stoktur; seçilen depolarda miktarı sıfır olan kartlar listelenmez.",
      ...(eksiVar ? ["Eksi miktar, girilmemiş alış, üretim ya da transfer işaretidir."] : []),
      ...koliEksikNotu(urunler.filter((k) => k.koli === null).map((k) => k.ad)),
    ],
    bolumler: [urunBolumu, malzemeBolumu],
  };
}

/** Stok tutulan depolar (görevi olanlar); eski Kuru/Soğuk etiketleri girmez. */
export async function stokDepolari(s: Istemci): Promise<Depo[]> {
  const { data, error } = await s.from("depolar").select("*").not("gorev", "is", null).eq("aktif", true).order("id");
  if (error) throw new Error(`Depolar okunamadı: ${error.message}`);
  return (data ?? []) as Depo[];
}
