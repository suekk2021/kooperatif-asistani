import type { StokBirimi } from "@/types/database";
import { tarihTR } from "@/lib/imece";
import { kgKoli, koliEksikNotu, topla, type Donusum } from "./kg-koli";
import { hepsiniGetir, tek, type Istemci } from "./sorgu";
import type { Rapor, TarihAraligi } from "./tipler";

type Kart = { kod: string; ad: string; birim: StokBirimi };
type Parti = {
  id: string;
  parti_no: number;
  tarih: string;
  urun_karti_id: string;
  lot_no: string | null;
  skt: string | null;
  uretilen_miktar: number | null;
  bozuk_miktar: number;
  stok_kartlari: Kart | null;
};
type Sonuc<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export async function uretimRaporu(s: Istemci, a: TarihAraligi): Promise<Rapor> {
  const [partiler, donusumler] = await Promise.all([
    hepsiniGetir<Parti>((bas, son) =>
      s
        .from("uretim_partileri")
        .select("id, parti_no, tarih, urun_karti_id, lot_no, skt, uretilen_miktar, bozuk_miktar, stok_kartlari(kod, ad, birim)")
        .eq("durum", "tamamlandi")
        .gte("tarih", a.bas)
        .lte("tarih", a.son)
        .order("tarih")
        .order("parti_no")
        .range(bas, son) as unknown as Sonuc<Parti>
    ),
    hepsiniGetir<Donusum>((bas, son) =>
      s.from("birim_donusumleri").select("stok_karti_id, birim, katsayi").eq("aktif", true).order("id").range(bas, son)
    ),
  ]);

  const cevir = (kartId: string, miktar: number, birim: StokBirimi) =>
    kgKoli(miktar, birim, donusumler.filter((d) => d.stok_karti_id === kartId));

  const urunler = new Map<string, { kart: Kart; parti: number; uretilen: number; bozuk: number }>();
  for (const p of partiler) {
    const kart = tek(p.stok_kartlari) ?? { kod: "", ad: "?", birim: "kg" as const };
    const u = urunler.get(p.urun_karti_id) ?? { kart, parti: 0, uretilen: 0, bozuk: 0 };
    u.parti += 1;
    u.uretilen = Math.round((u.uretilen + Number(p.uretilen_miktar ?? 0)) * 1000) / 1000;
    u.bozuk = Math.round((u.bozuk + Number(p.bozuk_miktar ?? 0)) * 1000) / 1000;
    urunler.set(p.urun_karti_id, u);
  }
  const liste = [...urunler.entries()]
    .map(([id, u]) => ({ id, ...u, ...cevir(id, u.uretilen, u.kart.birim) }))
    .sort((x, y) => x.kart.kod.localeCompare(y.kart.kod, "tr", { numeric: true }));

  return {
    baslik: "Üretim raporu",
    donemYazisi: `${tarihTR(a.bas)} – ${tarihTR(a.son)}`,
    notlar: [
      "Yalnız tamamlanan üretimler; açık ve iptal edilen partiler girmez. Tarih, üretim tarihidir. Üretilen miktara bozuk ürün dahil değildir.",
      ...koliEksikNotu(liste.filter((u) => u.koli === null).map((u) => u.kart.ad)),
    ],
    bolumler: [
      {
        baslik: "Ürün bazında üretim",
        sutunlar: [
          { ad: "Stok kodu", tur: "metin" },
          { ad: "Ürün", tur: "metin" },
          { ad: "Parti sayısı", tur: "sayi" },
          { ad: "Üretilen", tur: "sayi" },
          { ad: "Birim", tur: "metin" },
          { ad: "Kg", tur: "sayi" },
          { ad: "Koli", tur: "sayi" },
          { ad: "Bozuk", tur: "sayi" },
        ],
        satirlar: liste.map((u) => [u.kart.kod, u.kart.ad, u.parti, u.uretilen, u.kart.birim, u.kg, u.koli, u.bozuk]),
        baglantilar: liste.map((u) => `/stok/${u.id}`),
        toplam: ["", "Toplam", partiler.length, null, "", topla(liste.map((u) => u.kg)), topla(liste.map((u) => u.koli)), null],
      },
      {
        baslik: "Parti listesi",
        sutunlar: [
          { ad: "Tarih", tur: "tarih" },
          { ad: "Ürün", tur: "metin" },
          { ad: "Parti", tur: "sayi" },
          { ad: "Lot", tur: "metin" },
          { ad: "Son kullanma", tur: "tarih" },
          { ad: "Üretilen", tur: "sayi" },
          { ad: "Birim", tur: "metin" },
          { ad: "Kg", tur: "sayi" },
          { ad: "Koli", tur: "sayi" },
        ],
        satirlar: partiler.map((p) => {
          const kart = tek(p.stok_kartlari);
          const m = Number(p.uretilen_miktar ?? 0);
          const c = cevir(p.urun_karti_id, m, kart?.birim ?? "kg");
          return [p.tarih, kart?.ad ?? "?", p.parti_no, p.lot_no, p.skt, m, kart?.birim ?? "", c.kg, c.koli];
        }),
        baglantilar: partiler.map((p) => `/uretim/${p.id}`),
      },
    ],
  };
}
