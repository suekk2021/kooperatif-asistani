"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hataMesaji, metin, ondalik } from "@/lib/imece";
import { tarihSuz } from "@/lib/hesap-dokumu";
import { bugunIstanbul } from "@/lib/tarih";
import type { DokumHesabi } from "@/types/database";
import type { FormSonucu } from "./cariler";

const YETKISIZ = "Kaydedilemedi: satır bulunamadı ya da yetkiniz yok.";

/** id verilirse o satırı düzeltir, verilmezse yeni satır ekler. */
export async function dokumKaydet(hesap: DokumHesabi, id: string | null, formData: FormData): Promise<FormSonucu> {
  const tarih = tarihSuz(metin(formData, "tarih"));
  const aciklama = metin(formData, "aciklama");
  const gelen = ondalik(formData, "gelen");
  const giden = ondalik(formData, "giden");
  if (!tarih) return { hata: "Tarih zorunlu." };
  if (tarih > bugunIstanbul()) return { hata: "İleri tarihli satır girilemez." };
  if (!aciklama) return { hata: "Açıklama zorunlu." };
  if ((metin(formData, "gelen") && gelen === null) || (metin(formData, "giden") && giden === null)) return { hata: "Tutar okunamadı; örnek: 1250,50" };
  if ((gelen ?? 0) < 0 || (giden ?? 0) < 0) return { hata: "Tutar eksi olamaz; çıkan parayı Giden kutusuna yazın." };
  if (!gelen && !giden) return { hata: "Gelen ya da Giden tutarını yazın." };

  const satir = { tarih, aciklama, gelen: gelen ?? 0, giden: giden ?? 0 };
  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("hesap_dokumu").update(satir).eq("id", id).eq("silindi", false).select("id")
    : await supabase.from("hesap_dokumu").insert({ hesap, ...satir }).select("id");
  if (error) return { hata: hataMesaji(error, "") };
  if (!data?.length) return { hata: YETKISIZ };
  revalidatePath("/hesap-dokumu");
  return { basarili: id ? "Satır düzeltildi." : "Satır eklendi." };
}

export async function dokumSil(id: string): Promise<FormSonucu> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("hesap_dokumu").update({ silindi: true }).eq("id", id).select("id");
  if (error) return { hata: hataMesaji(error, "") };
  if (!data?.length) return { hata: YETKISIZ };
  revalidatePath("/hesap-dokumu");
  return { basarili: "Satır silindi." };
}
