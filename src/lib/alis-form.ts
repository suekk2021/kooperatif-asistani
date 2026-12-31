import type { SupabaseClient } from "@supabase/supabase-js";
import { GIDER_HESABI_DESENI } from "@/lib/imece";
import type { Cari, Hesap, KasaBankaHesabi, KdvOrani, StokKarti } from "@/types/database";

/** Yeni alış ve alış düzenleme formunun ortak seçenekleri. */
export async function alisFormVerisi(supabase: SupabaseClient) {
  const [{ data: cariVeri }, { data: stokVeri }, { data: hesapVeri }, { data: kdvVeri }, { data: paraVeri }] = await Promise.all([
    supabase.from("cariler").select("id, unvan, kod, vade_gun").eq("tur", "tedarikci").eq("aktif", true).order("unvan"),
    supabase.from("stok_kartlari").select("id, ad, kod, birim, kdv_orani").eq("aktif", true).is("birlestirildigi_kart", null).order("ad"),
    supabase.from("hesap_plani").select("kod, ad, ust_kod").eq("aktif", true).order("kod"),
    supabase.from("kdv_oranlari").select("*").eq("aktif", true).order("oran"),
    supabase.from("kasa_banka_hesaplari").select("*").eq("aktif", true).neq("tur", "pos").order("kod"),
  ]);
  const hesaplar = (hesapVeri ?? []) as Pick<Hesap, "kod" | "ad" | "ust_kod">[];
  const altiOlan = new Set(hesaplar.map((h) => h.ust_kod).filter(Boolean));
  return {
    tedarikciler: (cariVeri ?? []) as Pick<Cari, "id" | "unvan" | "kod" | "vade_gun">[],
    stokKartlari: (stokVeri ?? []) as Pick<StokKarti, "id" | "ad" | "kod" | "birim" | "kdv_orani">[],
    giderHesaplari: hesaplar.filter((h) => GIDER_HESABI_DESENI.test(h.kod) && !altiOlan.has(h.kod)),
    kdvOranlari: (kdvVeri ?? []) as KdvOrani[],
    odemeHesaplari: (paraVeri ?? []) as KasaBankaHesabi[],
    hesapAdlari: Object.fromEntries(hesaplar.map((h) => [h.kod, h.ad])),
  };
}
