import { hepsiniGetir } from "@/lib/raporlar/sorgu";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Kartındaki fiyat alanı (satis_fiyati sütunu) yalnız bu türlerde kullanılır: "Tahmini alış fiyatı", alış kaydı
 * olmayan malzemenin maliyet tahmini. Ürünlerde satış fiyatı fiyat listesinden gelir; eski değerleri silinmedi ama okunmaz.
 */
export const ALIS_FIYATLI_TURLER = ["hammadde", "ambalaj", "yardimci"];

/** ortalama = stoktaki ortalama maliyet, son_alis = stok yok ama giriş var, kart = hiç giriş yok, stok kartına yazılan fiyat. */
export type MaliyetKaynagi = "ortalama" | "son_alis" | "kart";
export type BirimMaliyet = { fiyat: number; kaynak: MaliyetKaynagi };

/**
 * Malzemenin bugünkü birim maliyeti. İlk iki adım üretimdeki guncel_birim_maliyet() SQL fonksiyonuyla aynı
 * (stokta miktar varsa ortalama maliyet, yoksa son giriş maliyeti). Hiç giriş yoksa yalnız reçete tahmini için
 * hammadde/ambalaj/yardımcı kartına yazılmış fiyat kullanılır (alış girilmeden reçete maliyeti görülebilsin diye).
 */
export async function guncelBirimMaliyetler(supabase: Supabase): Promise<Map<string, BirimMaliyet>> {
  const [{ data: durumVeri }, { data: hareketVeri }, { data: kartVeri }] = await Promise.all([
    supabase.from("stok_durumu").select("stok_karti_id, miktar, ortalama_maliyet"),
    supabase
      .from("stok_hareketleri")
      .select("stok_karti_id, birim_maliyet")
      .gt("miktar", 0)
      .neq("kaynak_tur", "iptal")
      .order("tarih", { ascending: false })
      .order("id", { ascending: false }),
    supabase.from("stok_kartlari").select("id, satis_fiyati").in("tur", ALIS_FIYATLI_TURLER).not("satis_fiyati", "is", null),
  ]);
  const sonuc = new Map<string, BirimMaliyet>();
  for (const k of (kartVeri ?? []) as { id: string; satis_fiyati: number }[]) {
    sonuc.set(k.id, { fiyat: Number(k.satis_fiyati), kaynak: "kart" });
  }
  const sonGirisGoruldu = new Set<string>();
  for (const h of (hareketVeri ?? []) as { stok_karti_id: string; birim_maliyet: number | null }[]) {
    if (sonGirisGoruldu.has(h.stok_karti_id) || h.birim_maliyet === null) continue;
    sonGirisGoruldu.add(h.stok_karti_id);
    sonuc.set(h.stok_karti_id, { fiyat: Number(h.birim_maliyet), kaynak: "son_alis" });
  }
  for (const d of (durumVeri ?? []) as { stok_karti_id: string; miktar: number; ortalama_maliyet: number }[]) {
    if (Number(d.miktar) > 0) sonuc.set(d.stok_karti_id, { fiyat: Number(d.ortalama_maliyet), kaynak: "ortalama" });
  }
  return sonuc;
}

/** Reçetenin ürün birimi (kg/adet) başına malzeme maliyeti; fiyatı bilinmeyen malzeme varsa eksik=true. */
export function receteBirimMaliyeti(
  ciktiMiktari: number,
  kalemler: { stok_karti_id: string; miktar: number }[],
  birimMaliyet: Map<string, BirimMaliyet>
): { birim: number | null; eksik: boolean } {
  if (!(ciktiMiktari > 0) || !kalemler.length) return { birim: null, eksik: false };
  let toplam = 0;
  let bilinen = 0;
  for (const k of kalemler) {
    const bm = birimMaliyet.get(k.stok_karti_id);
    if (!bm) continue;
    toplam += bm.fiyat * Number(k.miktar);
    bilinen += 1;
  }
  return { birim: bilinen ? toplam / ciktiMiktari : null, eksik: bilinen < kalemler.length };
}

/** Kâr oranı (%), maliyet üzerine: (fiyat − maliyet) / maliyet. Fatih Bey, 16 Kas 2026: 300,78 maliyet, 847,60 fiyat → %181,8. */
export function karPayi(fiyat: number | null, maliyet: number | null): number | null {
  return fiyat && maliyet ? ((fiyat - maliyet) / maliyet) * 100 : null;
}

export type SatisFiyati = { fiyat: number; kaynak: "satis" | "liste"; adet: number };

/**
 * Kâr oranında kullanılan ürün fiyatı (Fatih Bey, 3 Ara 2026): dönemdeki satışların ağırlıklı ortalaması (iskontolu,
 * KDV hariç, ana birim; iptaller hariç); dönemde satış yoksa aktif fiyat listelerindeki fiyatların düz ortalaması.
 * Karta yazılmaz, her açılışta hesaplanır (İşlem Geçmişi dolmasın, eski değer kaybolmasın). İadeler düşülmez:
 * önceki ayın satışına ait iade ortalamayı bozardı.
 */
export async function urunSatisFiyatlari(
  supabase: Supabase,
  donem: { bas: string; son: string },
  kartIdleri?: string[]
): Promise<Map<string, SatisFiyati>> {
  type Kalem = { stok_karti_id: string; fatura_id: string; miktar: number; tutar: number };
  type ListeKalemi = { stok_karti_id: string; fiyat: number };
  const [kalemler, listeKalemleri] = await Promise.all([
    hepsiniGetir<Kalem>((bas, son) => {
      let q = supabase
        .from("satis_kalemleri")
        .select("stok_karti_id, fatura_id, miktar, tutar, satis_faturalari!inner(tarih, durum)")
        .eq("satis_faturalari.durum", "kayitli")
        .gte("satis_faturalari.tarih", donem.bas)
        .lte("satis_faturalari.tarih", donem.son);
      if (kartIdleri) q = q.in("stok_karti_id", kartIdleri);
      return q.order("id").range(bas, son) as unknown as PromiseLike<{ data: Kalem[] | null; error: { message: string } | null }>;
    }),
    hepsiniGetir<ListeKalemi>((bas, son) => {
      let q = supabase
        .from("fiyat_listesi_kalemleri")
        .select("stok_karti_id, fiyat, fiyat_listeleri!inner(aktif)")
        .eq("fiyat_listeleri.aktif", true);
      if (kartIdleri) q = q.in("stok_karti_id", kartIdleri);
      return q.order("id").range(bas, son) as unknown as PromiseLike<{ data: ListeKalemi[] | null; error: { message: string } | null }>;
    }),
  ]);

  const satis = new Map<string, { miktar: number; tutar: number; faturalar: Set<string> }>();
  for (const k of kalemler) {
    const t = satis.get(k.stok_karti_id) ?? { miktar: 0, tutar: 0, faturalar: new Set<string>() };
    t.miktar += Number(k.miktar);
    t.tutar += Number(k.tutar);
    t.faturalar.add(k.fatura_id);
    satis.set(k.stok_karti_id, t);
  }
  const liste = new Map<string, { toplam: number; adet: number }>();
  for (const l of listeKalemleri) {
    const t = liste.get(l.stok_karti_id) ?? { toplam: 0, adet: 0 };
    t.toplam += Number(l.fiyat);
    t.adet += 1;
    liste.set(l.stok_karti_id, t);
  }

  const sonuc = new Map<string, SatisFiyati>();
  for (const [id, l] of liste) sonuc.set(id, { fiyat: l.toplam / l.adet, kaynak: "liste", adet: l.adet });
  for (const [id, s] of satis) {
    if (s.miktar > 0) sonuc.set(id, { fiyat: s.tutar / s.miktar, kaynak: "satis", adet: s.faturalar.size });
  }
  return sonuc;
}

/** Fiyatın nereden geldiği, ekranda fiyatın yanında yazılır. */
export function satisFiyatiKaynagi(f: SatisFiyati | null | undefined): string {
  if (!f) return "satış da liste fiyatı da yok";
  return f.kaynak === "satis" ? `${f.adet} satışın ortalaması` : `satış yok · ${f.adet} listenin ortalaması`;
}
