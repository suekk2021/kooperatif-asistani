import type { SupabaseClient } from "@supabase/supabase-js";
import type { PersonelUretim, UretimBirimi, UretimHedefi, UretimYeri } from "@/types/database";

export const YER_ADI: Record<UretimYeri, string> = { merkez: "Merkez", sube: "Şube" };
export const YERLER = Object.keys(YER_ADI) as UretimYeri[];
export const URETIM_BIRIMLERI: UretimBirimi[] = ["kg", "adet", "tepsi"];

export type Aralik = "gun" | "hafta" | "ay";

export function gunEkle(tarih: string, gun: number): string {
  const d = new Date(`${tarih}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + gun);
  return d.toISOString().slice(0, 10);
}

/** Tarihin içinde olduğu gün, hafta (pazartesi–pazar) ya da ay. */
export function aralikSinirlari(tarih: string, aralik: Aralik): { bas: string; son: string } {
  if (aralik === "gun") return { bas: tarih, son: tarih };
  if (aralik === "hafta") {
    const bas = gunEkle(tarih, -((new Date(`${tarih}T12:00:00Z`).getUTCDay() + 6) % 7));
    return { bas, son: gunEkle(bas, 6) };
  }
  const [y, a] = tarih.split("-").map(Number);
  return { bas: `${tarih.slice(0, 7)}-01`, son: new Date(Date.UTC(y, a, 0)).toISOString().slice(0, 10) };
}

/** ‹ › düğmeleri: bir önceki / sonraki gün, hafta ya da ay. */
export function aralikKaydir(tarih: string, aralik: Aralik, yon: 1 | -1): string {
  if (aralik === "gun") return gunEkle(tarih, yon);
  const { bas, son } = aralikSinirlari(tarih, aralik);
  return yon === 1 ? gunEkle(son, 1) : aralikSinirlari(gunEkle(bas, -1), aralik).bas;
}

type Kayit = Pick<PersonelUretim, "personel_id" | "tarih" | "yer" | "urun_karti_id" | "birim" | "miktar" | "saat">;

export type Toplam = {
  urun: string;
  birim: UretimBirimi;
  miktar: number;
  saat: number;
  /** Yalnız saati yazılmış satırların miktarı; saati boş iş hızı şişirmesin. */
  saatliMiktar: number;
};
export type KisiToplami = Toplam & { personel: string; gunler: Map<string, number> };

/** Saat başına miktar; hiç saat yazılmadıysa null. */
export const hiz = (t: Pick<Toplam, "saat" | "saatliMiktar"> | undefined): number | null => (t && t.saat > 0 ? t.saatliMiktar / t.saat : null);

function ekle(t: Toplam, k: Kayit) {
  t.miktar += Number(k.miktar);
  if (k.saat) {
    t.saat += Number(k.saat);
    t.saatliMiktar += Number(k.miktar);
  }
}

export const urunAnahtari = (k: { urun_karti_id: string; birim: string }) => `${k.urun_karti_id}|${k.birim}`;

/** Kg ile adet toplanamaz; toplam her zaman ürün + birim bazındadır. */
export function urunToplamlari(kayitlar: Kayit[]): Map<string, Toplam> {
  const m = new Map<string, Toplam>();
  for (const k of kayitlar) {
    const a = urunAnahtari(k);
    if (!m.has(a)) m.set(a, { urun: k.urun_karti_id, birim: k.birim, miktar: 0, saat: 0, saatliMiktar: 0 });
    ekle(m.get(a)!, k);
  }
  return m;
}

export function kisiToplamlari(kayitlar: Kayit[]): KisiToplami[] {
  const m = new Map<string, KisiToplami>();
  for (const k of kayitlar) {
    const a = `${k.personel_id}|${urunAnahtari(k)}`;
    if (!m.has(a)) {
      m.set(a, { personel: k.personel_id, urun: k.urun_karti_id, birim: k.birim, miktar: 0, saat: 0, saatliMiktar: 0, gunler: new Map() });
    }
    const t = m.get(a)!;
    ekle(t, k);
    t.gunler.set(k.tarih, (t.gunler.get(k.tarih) ?? 0) + Number(k.miktar));
  }
  return [...m.values()];
}

export type HedefSatiri = { anahtar: string; urun: string; birim: UretimBirimi; hedef: number | null; yapilan: number; hiz: number | null; oncekiHiz: number | null };

/** İstenen – yapılan karşılaştırması; hedefi olup hiç yapılmayan ürün de, hedefsiz yapılan ürün de listelenir. */
export function hedefKarsilastir(
  kayitlar: Kayit[],
  hedefler: Pick<UretimHedefi, "urun_karti_id" | "birim" | "miktar">[],
  onceki: Kayit[]
): HedefSatiri[] {
  const yapilan = urunToplamlari(kayitlar);
  const eski = urunToplamlari(onceki);
  const hedef = new Map<string, number>();
  for (const h of hedefler) hedef.set(urunAnahtari(h), (hedef.get(urunAnahtari(h)) ?? 0) + Number(h.miktar));
  return [...new Set([...hedef.keys(), ...yapilan.keys()])].map((a) => {
    const [urun, birim] = a.split("|");
    const y = yapilan.get(a);
    return {
      anahtar: a,
      urun,
      birim: birim as UretimBirimi,
      hedef: hedef.get(a) ?? null,
      yapilan: y?.miktar ?? 0,
      hiz: hiz(y),
      oncekiHiz: hiz(eski.get(a)),
    };
  });
}

const SAYFA_BOYU = 1000; // Supabase tek istekte en çok 1000 satır döndürür; ay raporu bunu aşabilir.

type Sayfa = PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
async function tumSatirlar<T>(sayfaGetir: (ilk: number, son: number) => Sayfa): Promise<{ kayitlar: T[]; hata: string | null }> {
  const kayitlar: T[] = [];
  for (let i = 0; ; i += SAYFA_BOYU) {
    const { data, error } = await sayfaGetir(i, i + SAYFA_BOYU - 1);
    if (error) return { kayitlar, hata: error.message };
    kayitlar.push(...((data ?? []) as T[]));
    if ((data ?? []).length < SAYFA_BOYU) return { kayitlar, hata: null };
  }
}

export function uretimKayitlari(supabase: SupabaseClient, suzgec: { bas: string; son: string; yer?: UretimYeri; kisi?: string }) {
  return tumSatirlar<PersonelUretim>((ilk, sonuncu) => {
    let sorgu = supabase
      .from("personel_uretim")
      .select("id, personel_id, tarih, yer, urun_karti_id, birim, miktar, saat")
      .gte("tarih", suzgec.bas)
      .lte("tarih", suzgec.son);
    if (suzgec.yer) sorgu = sorgu.eq("yer", suzgec.yer);
    if (suzgec.kisi) sorgu = sorgu.eq("personel_id", suzgec.kisi);
    return sorgu.order("tarih").order("id").range(ilk, sonuncu);
  });
}

export function hedefKayitlari(supabase: SupabaseClient, suzgec: { bas: string; son: string; yer: UretimYeri }) {
  return tumSatirlar<UretimHedefi>((ilk, sonuncu) =>
    supabase
      .from("uretim_hedefleri")
      .select("id, tarih, yer, urun_karti_id, birim, miktar")
      .gte("tarih", suzgec.bas)
      .lte("tarih", suzgec.son)
      .eq("yer", suzgec.yer)
      .order("tarih")
      .order("id")
      .range(ilk, sonuncu)
  );
}

/** Pazar hariç gün sayısı (kooperatif pazar çalışmıyor). */
export function isGunuSayisi(bas: string, son: string): number {
  let n = 0;
  for (let g = bas; g <= son; g = gunEkle(g, 1)) if (new Date(`${g}T12:00:00Z`).getUTCDay() !== 0) n++;
  return n;
}
