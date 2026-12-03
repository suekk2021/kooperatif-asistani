"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { STOK_BIRIMLERI, hataMesaji, kodGoster, metin, ondalik } from "@/lib/imece";
import type { StokBirimi } from "@/types/database";
import type { FormSonucu } from "./cariler";

// Boş = raf ömrü yok. Tam gün, 1-3650 (veritabanı da aynı sınırı uygular).
function rafOmru(formData: FormData): { gun: number | null } | { hata: string } {
  const ham = metin(formData, "raf_omru_gun");
  if (!ham) return { gun: null };
  if (!/^[0-9]{1,4}$/.test(ham) || Number(ham) < 1 || Number(ham) > 3650) {
    return { hata: "Raf ömrü gün olarak tam sayı olmalı (1 ile 3650 arası), örn. 180." };
  }
  return { gun: Number(ham) };
}

export async function stokKartiEkle(formData: FormData): Promise<FormSonucu> {
  const grupId = metin(formData, "grup_id");
  const ad = metin(formData, "ad");
  const birim = metin(formData, "birim") as StokBirimi | null;
  const kodSon = metin(formData, "kod_son");
  if (!grupId) return { hata: "Stok grubu seçilmedi." };
  if (!ad) return { hata: "Kart adı zorunlu." };
  if (!birim || !STOK_BIRIMLERI.includes(birim)) return { hata: "Birim seçilmedi." };
  if (kodSon && !/^[0-9]{1,3}$/.test(kodSon)) {
    return { hata: "Kodun son kısmı 1-3 haneli rakam olmalı (örn. 3 ya da 003); harf ve nokta olamaz." };
  }

  const kdv = ondalik(formData, "kdv_orani");
  const minStok = ondalik(formData, "min_stok");
  const raf = rafOmru(formData);
  if ("hata" in raf) return raf;

  const supabase = await createClient();
  const { data: grup } = await supabase.from("stok_gruplari").select("*").eq("id", grupId).maybeSingle();
  if (!grup) return { hata: "Seçilen stok grubu bulunamadı." };
  if (!grup.aktif) return { hata: "Bu stok grubu kapalı; başka bir grup seçin." };

  let kod: string | undefined;
  if (kodSon) {
    kod = `${grup.ana_kod}.${grup.grup_kodu}.${kodSon.padStart(3, "0")}`;
    const { data: var_ } = await supabase.from("stok_kartlari").select("ad").eq("kod", kod).maybeSingle();
    if (var_) return { hata: `${kodGoster(kod)} kodu zaten "${var_.ad}" kartında kullanılıyor; başka bir son kısım yazın ya da boş bırakın.` };
  }

  const { data, error } = await supabase
    .from("stok_kartlari")
    .insert({
      grup_id: grup.id,
      tur: grup.tur,
      ...(kod ? { kod } : {}),
      ad,
      birim,
      kdv_orani: kdv ?? 1,
      min_stok: minStok !== null && minStok >= 0 ? minStok : null,
      satis_fiyati: ondalik(formData, "satis_fiyati"),
      raf_omru_gun: raf.gun,
      notlar: metin(formData, "notlar"),
    })
    .select("kod")
    .single();

  if (error) {
    return { hata: hataMesaji(error, `"${ad}" adında bir stok kartı zaten var. Yeni kart açmak yerine onu kullanın.`) };
  }

  revalidatePath("/stok");
  revalidatePath("/panel");
  return { basarili: `${ad} kartı açıldı (kod ${kodGoster(data.kod)}).` };
}

// Kod ve tür değiştirilemez (veritabanı da engeller). Hareket görmüş kartın birimi
// değiştirilemez (500 kg un birdenbire 500 adet olmasın). Stoğu sıfır olmayan kart pasife alınamaz.
export async function stokKartiGuncelle(id: string, formData: FormData): Promise<FormSonucu> {
  const ad = metin(formData, "ad");
  const birim = metin(formData, "birim") as StokBirimi | null;
  if (!ad) return { hata: "Kart adı zorunlu." };
  if (!birim || !STOK_BIRIMLERI.includes(birim)) return { hata: "Birim seçilmedi." };
  const aktif = formData.get("aktif") === "on";
  const minStok = ondalik(formData, "min_stok");
  const raf = rafOmru(formData);
  if ("hata" in raf) return raf;

  const supabase = await createClient();
  const [{ data: kart }, { data: durum }, { count: hareketSayisi }] = await Promise.all([
    supabase.from("stok_kartlari").select("birim").eq("id", id).single(),
    supabase.from("stok_durumu").select("miktar").eq("stok_karti_id", id).single(),
    supabase.from("stok_hareketleri").select("id", { count: "exact", head: true }).eq("stok_karti_id", id),
  ]);
  if (!kart) return { hata: "Kart bulunamadı." };
  if (birim !== kart.birim && (hareketSayisi ?? 0) > 0) {
    return { hata: "Bu kartın hareketi var; birimi değiştirilemez. Yanlışsa yeni kart açıp eskisini sıfırlayın." };
  }
  if (!aktif && Math.abs(Number(durum?.miktar ?? 0)) >= 0.001) {
    return { hata: `Stoğu sıfır olmayan kart pasife alınamaz (stok ${Number(durum?.miktar).toLocaleString("tr-TR")} ${kart.birim}).` };
  }

  const { error } = await supabase
    .from("stok_kartlari")
    .update({
      ad,
      birim,
      kdv_orani: ondalik(formData, "kdv_orani") ?? 1,
      min_stok: minStok !== null && minStok >= 0 ? minStok : null,
      // Fiyat alanı yalnız malzeme kartlarında var; ürün kartında eski değer silinmeden kalır.
      ...(formData.has("satis_fiyati") ? { satis_fiyati: ondalik(formData, "satis_fiyati") } : {}),
      raf_omru_gun: raf.gun,
      notlar: metin(formData, "notlar"),
      aktif,
    })
    .eq("id", id);

  if (error) return { hata: hataMesaji(error, `"${ad}" adında başka bir stok kartı var.`) };
  revalidatePath("/stok", "layout");
  revalidatePath("/panel");
  return { basarili: aktif ? "Kaydedildi." : "Kaydedildi; kart pasife alındı (listelerde görünmez)." };
}
