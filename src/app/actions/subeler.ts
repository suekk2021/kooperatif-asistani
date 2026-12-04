"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hataMesaji, metin } from "@/lib/imece";
import type { CariSubesi } from "@/types/database";
import type { FormSonucu } from "./cariler";

// Kısa tanım, açık tanım ve il zorunlu; il 81 il listesinden seçilir (veritabanı da kontrol eder).
function alanlar(formData: FormData): { hata: string } | { kod: string; adres: string; il_kodu: number } {
  const kod = metin(formData, "kod");
  const adres = metin(formData, "adres");
  const il = Number(metin(formData, "il_kodu"));
  if (!kod) return { hata: "Kısa tanım (kod) zorunlu." };
  if (!adres) return { hata: "Açık tanım (adres) zorunlu." };
  if (!Number.isInteger(il) || il < 1 || il > 81) return { hata: "İl seçilmedi." };
  return { kod, adres, il_kodu: il };
}

function yenile(cariId: string) {
  revalidatePath(`/cariler/${cariId}`);
  revalidatePath("/satis/yeni");
}

export async function subeEkle(cariId: string, formData: FormData): Promise<FormSonucu & { sube?: CariSubesi }> {
  const a = alanlar(formData);
  if ("hata" in a) return a;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cari_subeleri")
    .insert({ cari_id: cariId, ...a })
    .select("*")
    .single();
  if (error) return { hata: hataMesaji(error, `Bu müşteride "${a.kod}" kısa tanımlı bir şube zaten var.`) };
  yenile(cariId);
  return { basarili: `${a.kod} şubesi eklendi.`, sube: data as CariSubesi };
}

export async function subeGuncelle(id: string, cariId: string, formData: FormData): Promise<FormSonucu> {
  const a = alanlar(formData);
  if ("hata" in a) return a;
  const aktif = formData.get("aktif") === "on";
  const supabase = await createClient();
  const { data, error } = await supabase.from("cari_subeleri").update({ ...a, aktif }).eq("id", id).select("id");
  if (error) return { hata: hataMesaji(error, `Bu müşteride "${a.kod}" kısa tanımlı başka bir şube var.`) };
  if (!data?.length) return { hata: "Şube güncellenemedi (yetkiniz olmayabilir)." };
  yenile(cariId);
  return { basarili: aktif ? "Kaydedildi." : "Kaydedildi; şube kapatıldı (satışta seçilmez)." };
}
