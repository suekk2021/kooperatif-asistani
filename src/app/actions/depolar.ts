"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hataMesaji, metin } from "@/lib/imece";
import type { FormSonucu } from "./cariler";

// Ekleme/düzenleme yalnız kooperatif yönetimi (veritabanı: baskan_mi() kuralı + depo_kontrol tetikleyicisi).
function yenile() {
  revalidatePath("/stok", "layout");
  revalidatePath("/satis/yeni");
}

export async function depoEkle(formData: FormData): Promise<FormSonucu> {
  const ad = metin(formData, "ad");
  const gorev = metin(formData, "gorev");
  const aciklama = metin(formData, "aciklama");
  if (!ad) return { hata: "Depo adı zorunlu." };
  if (gorev !== "satis" && gorev !== "gider") return { hata: "Depo türü seçilmedi." };

  const supabase = await createClient();
  const { error } = await supabase.from("depolar").insert({ ad, gorev, aciklama });
  if (error) return { hata: hataMesaji(error, `"${ad}" adında bir depo zaten var.`) };
  yenile();
  return { basarili: `${ad} açıldı.` };
}

export async function depoGuncelle(id: number, formData: FormData): Promise<FormSonucu> {
  const ad = metin(formData, "ad");
  const aciklama = metin(formData, "aciklama");
  const aktif = formData.get("aktif") === "on";
  if (!ad) return { hata: "Depo adı zorunlu." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("depolar").update({ ad, aciklama, aktif }).eq("id", id).select("id");
  if (error) return { hata: hataMesaji(error, `"${ad}" adında bir depo zaten var.`) };
  if (!data?.length) return { hata: "Depo güncellenemedi (yetkiniz olmayabilir)." };
  yenile();
  return { basarili: "Kaydedildi." };
}
