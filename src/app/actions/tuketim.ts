"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hataMesaji } from "@/lib/imece";
import type { FormSonucu } from "./cariler";

export type TuketimGirdisi = {
  tarih?: string;
  depo_id: number;
  gider_hesabi: string;
  aciklama?: string;
  kalemler: { stok_karti_id: string; miktar: number }[];
};

function yenile() {
  revalidatePath("/stok", "layout");
  revalidatePath("/hesap-plani");
  revalidatePath("/panel");
}

export async function tuketimKaydet(girdi: TuketimGirdisi): Promise<FormSonucu & { id?: string }> {
  if (!girdi.depo_id) return { hata: "Depo seçilmedi." };
  if (!girdi.gider_hesabi) return { hata: "Gider hesabı seçilmedi." };
  if (!girdi.kalemler.length) return { hata: "Hiçbir ürün girilmedi." };
  if (girdi.kalemler.some((k) => !(k.miktar > 0))) return { hata: "Miktar sıfırdan büyük olmalı." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("tuketim_kaydet", { p: girdi });
  if (error) return { hata: hataMesaji(error, "") };
  yenile();
  return { basarili: "Tüketim kaydedildi.", id: data as string };
}

export async function tuketimIptal(id: string, neden: string): Promise<FormSonucu> {
  if (!neden.trim()) return { hata: "İptal nedeni yazılmalı." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("tuketim_iptal", { p_id: id, p_neden: neden.trim() });
  if (error) return { hata: hataMesaji(error, "") };
  yenile();
  revalidatePath(`/stok/tuketim/${id}`);
  return { basarili: "Tüketim iptal edildi; mallar depoya döndü, gider kaydı geri alındı." };
}
