"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hataMesaji } from "@/lib/imece";
import { URETIM_BIRIMLERI } from "@/lib/kisi-uretim";
import type { UretimBirimi, UretimYeri } from "@/types/database";
import type { FormSonucu } from "./cariler";

// Yetkiyi veritabanı uygular (kisi_uretim_yetki); buradaki kontroller yalnız anlaşılır hata mesajı içindir.

export type UretimSatiri = { urun_karti_id: string; birim: UretimBirimi; miktar: number; saat: number | null };
export type HedefGirdisi = Omit<UretimSatiri, "saat">;

function satirHatasi(satirlar: HedefGirdisi[]): string | null {
  if (satirlar.some((s) => !s.urun_karti_id)) return "Ürün seçilmemiş satır var.";
  if (satirlar.some((s) => !(s.miktar > 0) || !URETIM_BIRIMLERI.includes(s.birim))) return "Miktarı girilmemiş satır var.";
  return null;
}

export async function kisiUretimKaydet(personelId: string, tarih: string, yer: UretimYeri, satirlar: UretimSatiri[]): Promise<FormSonucu> {
  const hata = satirHatasi(satirlar);
  if (hata) return { hata };
  if (satirlar.some((s) => s.saat !== null && !(s.saat > 0 && s.saat <= 24))) return { hata: "Saat 0 ile 24 arasında olmalı; bilmiyorsanız boş bırakın." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("kisi_uretim_kaydet", { p_personel: personelId, p_tarih: tarih, p_yer: yer, p_satirlar: satirlar });
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/uretim/kisiler");
  return { basarili: satirlar.length ? "Kaydedildi." : "Bu günün kaydı silindi." };
}

export async function hedefKaydet(tarih: string, son: string, yer: UretimYeri, satirlar: HedefGirdisi[]): Promise<FormSonucu> {
  const hata = satirHatasi(satirlar);
  if (hata) return { hata };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("uretim_hedefi_kaydet", { p_tarih: tarih, p_son: son, p_yer: yer, p_satirlar: satirlar });
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/uretim/kisiler");
  return { basarili: data > 1 ? `Hedef ${data} güne yazıldı.` : "Hedef kaydedildi." };
}

export async function sorumluAta(profilId: string, yer: UretimYeri | null): Promise<FormSonucu> {
  const supabase = await createClient();
  const { data, error } = yer
    ? await supabase.from("uretim_sorumlulari").upsert({ profil_id: profilId, yer }, { onConflict: "profil_id" }).select("profil_id")
    : await supabase.from("uretim_sorumlulari").delete().eq("profil_id", profilId).select("profil_id");
  if (error) return { hata: hataMesaji(error, "") };
  if (yer && !data?.length) return { hata: "Kaydedilemedi." };
  revalidatePath("/uretim/kisiler");
  return { basarili: "Kaydedildi." };
}
