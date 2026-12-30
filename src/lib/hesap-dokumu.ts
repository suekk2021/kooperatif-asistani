import type { SupabaseClient } from "@supabase/supabase-js";
import { sade } from "@/lib/kilavuz-arama";
import { tumSatirlar } from "@/lib/supabase/tum-satirlar";
import type { DokumHesabi, DokumSatiri } from "@/types/database";

export const DOKUM_ADI: Record<DokumHesabi, string> = { banka: "Banka", kasa: "Kasa" };
export const dokumHesabi = (h: string | null | undefined): DokumHesabi => (h === "kasa" ? "kasa" : "banka");

export type BakiyeliSatir = DokumSatiri & { bakiye: number };
export type DokumSuzgeci = { bas?: string; son?: string; ara?: string };

/** Bakiye her zaman ilk satırdan yürütülür; süzgeç yalnız hangi satırların görüneceğini belirler. */
export function bakiyeYurut(satirlar: DokumSatiri[]): BakiyeliSatir[] {
  let kurus = 0;
  return satirlar.map((s) => {
    kurus += Math.round(Number(s.gelen) * 100) - Math.round(Number(s.giden) * 100);
    return { ...s, gelen: Number(s.gelen), giden: Number(s.giden), bakiye: kurus / 100 };
  });
}

export function dokumSuz(satirlar: BakiyeliSatir[], { bas, son, ara }: DokumSuzgeci): BakiyeliSatir[] {
  const kelimeler = sade(ara ?? "").split(/\s+/).filter(Boolean);
  return satirlar.filter(
    (s) => (!bas || s.tarih >= bas) && (!son || s.tarih <= son) && kelimeler.every((k) => sade(s.aciklama).includes(k))
  );
}

export async function dokumGetir(supabase: SupabaseClient, hesap: DokumHesabi): Promise<{ satirlar: BakiyeliSatir[]; hata: string | null }> {
  const { kayitlar, hata } = await tumSatirlar<DokumSatiri>((ilk, son) =>
    supabase
      .from("hesap_dokumu")
      .select("id, hesap, tarih, aciklama, gelen, giden")
      .eq("hesap", hesap)
      .eq("silindi", false)
      .order("tarih")
      .order("sira")
      .range(ilk, son)
  );
  return { satirlar: bakiyeYurut(kayitlar), hata };
}

export const tarihSuz = (t: string | null | undefined) => (t && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) ? t : undefined);
