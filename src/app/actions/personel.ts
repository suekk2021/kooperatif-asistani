"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hataMesaji, metin, ondalik } from "@/lib/imece";
import { GUN_TURLERI, GUN_TURU_ADI, IZIN_TURLERI, PERFORMANS_BASLIKLARI, gunFarki, pazarMi } from "@/lib/personel";
import type { GunTuru, PerformansBasligi, PersonelDurumu, UcretTipi, UretimYeri } from "@/types/database";
import type { FormSonucu } from "./cariler";

// Yetkiyi veritabanı uygular (maas_gorur); buradaki kontroller yalnız anlaşılır hata mesajı içindir.

const DURUMLAR: PersonelDurumu[] = ["giris_bekliyor", "calisiyor", "ayrildi"];
const TARIH = /^\d{4}-\d{2}-\d{2}$/;

function tarih(formData: FormData, ad: string): string | null {
  const t = metin(formData, ad);
  return t && TARIH.test(t) ? t : null;
}

/** Boşsa null; 0-12 dışında ya da tam sayı değilse undefined. */
function denemeSuresi(formData: FormData): number | null | undefined {
  const ham = metin(formData, "deneme_suresi_ay");
  if (ham === null) return null;
  const n = Number(ham);
  return Number.isInteger(n) && n >= 0 && n <= 12 ? n : undefined;
}
/** Merkez/şube; seçilmediyse null. */
function yer(formData: FormData): UretimYeri | null {
  const y = metin(formData, "yer");
  return y === "merkez" || y === "sube" ? y : null;
}
const DENEME_HATASI = "Deneme süresi 0 ile 12 ay arasında tam sayı olmalı.";

export async function personelEkle(formData: FormData): Promise<FormSonucu & { id?: string }> {
  const ad = metin(formData, "ad_soyad");
  const durum = (metin(formData, "durum") ?? "calisiyor") as PersonelDurumu;
  const baslama = tarih(formData, "ise_baslama");
  const ucretTipi = metin(formData, "ucret_tipi") as UcretTipi | null;
  const ucret = ondalik(formData, "ucret");
  const yol = ondalik(formData, "yol");
  if (!ad) return { hata: "Ad soyad zorunlu." };
  if (!DURUMLAR.includes(durum)) return { hata: "Durum seçilmedi." };
  const deneme = denemeSuresi(formData);
  if (deneme === undefined) return { hata: DENEME_HATASI };
  if (ucret !== null && (ucret < 0 || (ucretTipi !== "gunluk" && ucretTipi !== "saatlik" && ucretTipi !== "aylik"))) {
    return { hata: "Ücret tipi (aylık/günlük/saatlik) seçilmeli ve ücret 0'dan küçük olmamalı." };
  }
  if (ucret !== null && !baslama) return { hata: "Ücret girildiyse işe başlama tarihi de girilmeli (ücret o tarihten geçerli olur)." };
  if (yol !== null && (yol < 0 || !baslama)) return { hata: "Yol parası için işe başlama tarihi girilmeli." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("personeller")
    .insert({ ad_soyad: ad, durum, ise_baslama: baslama, deneme_suresi_ay: deneme, yer: yer(formData), unvan: metin(formData, "unvan") })
    .select("id")
    .single();
  if (error || !data) return { hata: hataMesaji(error ?? { message: "Kaydedilemedi." }, "Bu personel zaten var.") };

  if (ucret !== null && baslama) {
    const { error: e } = await supabase
      .from("personel_ucretleri")
      .insert({ personel_id: data.id, baslangic: baslama, ucret_tipi: ucretTipi, tutar: ucret });
    if (e) return { hata: `Personel eklendi ama ücret kaydedilemedi: ${hataMesaji(e, "")}. Kartından ekleyin.`, id: data.id };
  }
  if (yol !== null && yol > 0 && baslama) {
    const { error: e } = await supabase
      .from("personel_ek_odemeleri")
      .insert({ personel_id: data.id, ad: "Yol parası", birim: "gunluk", tutar: yol, baslangic: baslama });
    if (e) return { hata: `Personel eklendi ama yol parası kaydedilemedi: ${hataMesaji(e, "")}. Kartından ekleyin.`, id: data.id };
  }

  revalidatePath("/personel", "layout");
  return { basarili: `${ad} eklendi.`, id: data.id };
}

export async function personelGuncelle(id: string, formData: FormData): Promise<FormSonucu> {
  const ad = metin(formData, "ad_soyad");
  const durum = metin(formData, "durum") as PersonelDurumu | null;
  const baslama = tarih(formData, "ise_baslama");
  const ayrilis = tarih(formData, "ayrilis");
  if (!ad) return { hata: "Ad soyad zorunlu." };
  if (!durum || !DURUMLAR.includes(durum)) return { hata: "Durum seçilmedi." };
  if (durum === "ayrildi" && !ayrilis) return { hata: "Ayrıldı seçildiyse ayrılış tarihi girilmeli." };
  const deneme = denemeSuresi(formData);
  if (deneme === undefined) return { hata: DENEME_HATASI };

  const supabase = await createClient();
  const { error } = await supabase
    .from("personeller")
    .update({
      ad_soyad: ad,
      durum,
      ise_baslama: baslama,
      ayrilis: durum === "ayrildi" ? ayrilis : null,
      deneme_suresi_ay: deneme,
      yer: yer(formData),
      unvan: metin(formData, "unvan"),
      notlar: metin(formData, "notlar"),
    })
    .eq("id", id);
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  return { basarili: "Kaydedildi." };
}

export async function ucretEkle(personelId: string, formData: FormData): Promise<FormSonucu> {
  const baslangic = tarih(formData, "baslangic");
  const tip = metin(formData, "ucret_tipi") as UcretTipi | null;
  const tutar = ondalik(formData, "tutar");
  if (!baslangic) return { hata: "Geçerlilik tarihi zorunlu." };
  if (tip !== "gunluk" && tip !== "saatlik" && tip !== "aylik") return { hata: "Ücret tipi seçilmedi." };
  if (tutar === null || tutar < 0) return { hata: "Ücret tutarı girilmeli." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("personel_ucretleri")
    .insert({ personel_id: personelId, baslangic, ucret_tipi: tip, tutar, aciklama: metin(formData, "aciklama") });
  if (error) return { hata: hataMesaji(error, "Bu tarihten geçerli bir ücret zaten var; tarihi değiştirin.") };
  revalidatePath("/personel", "layout");
  return { basarili: "Ücret eklendi." };
}

export async function ekOdemeEkle(personelId: string, formData: FormData): Promise<FormSonucu> {
  const ad = metin(formData, "ad");
  const birim = metin(formData, "birim");
  const tutar = ondalik(formData, "tutar");
  const baslangic = tarih(formData, "baslangic");
  if (!ad) return { hata: "Ödemenin adı zorunlu (örn. Yol parası)." };
  if (birim !== "gunluk" && birim !== "aylik") return { hata: "Günlük mü aylık mı seçilmeli." };
  if (tutar === null || tutar < 0) return { hata: "Tutar girilmeli." };
  if (!baslangic) return { hata: "Başlangıç tarihi zorunlu." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("personel_ek_odemeleri")
    .insert({ personel_id: personelId, ad, birim, tutar, baslangic, bitis: tarih(formData, "bitis") });
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  return { basarili: `${ad} eklendi.` };
}

/** Ek ödeme silinmez; bitiş tarihi verilir (geçmiş aylar etkilenmesin). */
export async function ekOdemeBitir(id: string, formData: FormData): Promise<FormSonucu> {
  const bitis = tarih(formData, "bitis");
  if (!bitis) return { hata: "Bitiş tarihi seçin." };
  const supabase = await createClient();
  const { error } = await supabase.from("personel_ek_odemeleri").update({ bitis }).eq("id", id);
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  return { basarili: "Bitiş tarihi kaydedildi." };
}

export type PuantajSatiri = { tarih: string; gun_turu: GunTuru; miktar: number; elle_tutar: number | null; aciklama: string | null };

/** Yalnız değişen günler gelir. Gün silinmez: boşaltılan gün 0 olarak kalır (değişiklik kaydında görünsün diye). */
export async function puantajKaydet(personelId: string, ay: string, satirlar: PuantajSatiri[]): Promise<FormSonucu> {
  if (!/^\d{4}-\d{2}$/.test(ay)) return { hata: "Ay geçersiz." };
  for (const s of satirlar) {
    if (!s.tarih.startsWith(ay + "-") || !TARIH.test(s.tarih)) return { hata: "Ay dışında bir gün gönderildi." };
    if (!GUN_TURLERI.includes(s.gun_turu)) return { hata: `${s.tarih}: gün türü geçersiz.` };
    if (!Number.isFinite(s.miktar) || s.miktar < 0 || s.miktar > 24) return { hata: `${s.tarih}: gün/saat 0 ile 24 arasında olmalı.` };
    if (s.elle_tutar !== null && (!Number.isFinite(s.elle_tutar) || s.elle_tutar < 0)) return { hata: `${s.tarih}: elle tutar geçersiz.` };
  }
  if (satirlar.length === 0) return { basarili: "Değişiklik yok." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("puantaj")
    .upsert(satirlar.map((s) => ({ ...s, personel_id: personelId })), { onConflict: "personel_id,tarih" });
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  return { basarili: `${satirlar.length} gün kaydedildi.` };
}

export async function aySonuKaydet(personelId: string, ay: string, formData: FormData): Promise<FormSonucu> {
  if (!/^\d{4}-\d{2}$/.test(ay)) return { hata: "Ay geçersiz." };
  const duzeltme = ondalik(formData, "duzeltme") ?? 0;
  const aciklama = metin(formData, "duzeltme_aciklama");
  if (duzeltme !== 0 && !aciklama) return { hata: "Düzeltme tutarı varsa açıklaması da yazılmalı (örn. Avans)." };

  const supabase = await createClient();
  const { error } = await supabase.from("maas_aylik").upsert(
    {
      personel_id: personelId,
      donem: `${ay}-01`,
      duzeltme,
      duzeltme_aciklama: aciklama,
      odendi_tarihi: tarih(formData, "odendi_tarihi"),
    },
    { onConflict: "personel_id,donem" }
  );
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  return { basarili: "Kaydedildi." };
}

/** Yıllık izin hakkı satırı (devreden izin, yeni yılın hakkı, eksi düzeltme). Silinmez. */
export async function izinHakkiEkle(personelId: string, formData: FormData): Promise<FormSonucu> {
  const t = tarih(formData, "tarih");
  const gun = ondalik(formData, "gun");
  const aciklama = metin(formData, "aciklama");
  if (!t) return { hata: "Tarih zorunlu." };
  if (gun === null || gun === 0 || Math.abs(gun) > 365) return { hata: "Gün sayısı girilmeli (düzeltme için eksi yazılabilir)." };
  if (!aciklama) return { hata: "Açıklama zorunlu (örn. Devreden izin)." };

  const supabase = await createClient();
  const { error } = await supabase.from("personel_izin_haklari").insert({ personel_id: personelId, tarih: t, gun, aciklama });
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  return { basarili: `${gun.toLocaleString("tr-TR")} gün izin hakkı eklendi.` };
}

/** Birkaç günlük izni puantaja tek seferde yazar. Pazarlar ve puantajda tatil yazılı günler izinden sayılmaz. */
export async function izinGir(personelId: string, formData: FormData): Promise<FormSonucu> {
  const tur = metin(formData, "gun_turu") as GunTuru | null;
  const bas = tarih(formData, "bas");
  const bit = tarih(formData, "bit") ?? bas;
  if (!tur || !IZIN_TURLERI.includes(tur)) return { hata: "İzin türü seçilmedi." };
  if (!bas || !bit) return { hata: "İznin ilk günü zorunlu." };
  if (bit < bas) return { hata: "Son gün ilk günden önce olamaz." };
  const uzunluk = gunFarki(bas, bit) + 1;
  if (uzunluk > 92) return { hata: "Tek seferde en çok 92 gün girilebilir; tarihleri kontrol edin." };

  const supabase = await createClient();
  const [{ data: p, error: pHata }, { data: mevcutVeri, error: mHata }] = await Promise.all([
    supabase.from("personeller").select("ise_baslama, ayrilis").eq("id", personelId).maybeSingle(),
    supabase.from("puantaj").select("tarih, gun_turu, aciklama").eq("personel_id", personelId).gte("tarih", bas).lte("tarih", bit),
  ]);
  if (pHata || mHata) return { hata: hataMesaji((pHata ?? mHata)!, "") };
  if (!p) return { hata: "Personel bulunamadı ya da yetkiniz yok." };
  if (p.ise_baslama && bas < p.ise_baslama) return { hata: "İzin, işe başlama tarihinden önce olamaz." };
  if (p.ayrilis && bit > p.ayrilis) return { hata: "İzin, ayrılış tarihinden sonra olamaz." };

  const mevcut = new Map((mevcutVeri ?? []).map((g) => [g.tarih as string, g as { gun_turu: GunTuru; aciklama: string | null }]));
  const aciklama = metin(formData, "aciklama");
  const gunler = Array.from({ length: uzunluk }, (_, i) =>
    new Date(Date.parse(`${bas}T00:00:00Z`) + i * 86400000).toISOString().slice(0, 10)
  ).filter((t) => !pazarMi(t) && !["resmi_tatil", "hafta_tatili"].includes(mevcut.get(t)?.gun_turu ?? ""));
  if (gunler.length === 0) return { hata: "Seçilen günlerin hepsi pazar ya da tatil; yazılacak gün yok." };

  const { error } = await supabase.from("puantaj").upsert(
    gunler.map((t) => ({
      personel_id: personelId,
      tarih: t,
      gun_turu: tur,
      miktar: 0,
      elle_tutar: null,
      aciklama: aciklama ?? mevcut.get(t)?.aciklama ?? null,
    })),
    { onConflict: "personel_id,tarih" }
  );
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  const atlanan = uzunluk - gunler.length;
  return {
    basarili: `${gunler.length} gün ${GUN_TURU_ADI[tur].toLocaleLowerCase("tr")} puantaja yazıldı${atlanan ? ` (${atlanan} pazar/tatil günü sayılmadı)` : ""}.`,
  };
}

export async function kisiselBilgiKaydet(personelId: string, formData: FormData): Promise<FormSonucu> {
  const supabase = await createClient();
  const { error } = await supabase.from("personel_bilgileri").upsert(
    {
      personel_id: personelId,
      dogum_tarihi: tarih(formData, "dogum_tarihi"),
      telefon: metin(formData, "telefon"),
      adres: metin(formData, "adres"),
      acil_kisi: metin(formData, "acil_kisi"),
      acil_telefon: metin(formData, "acil_telefon"),
    },
    { onConflict: "personel_id" }
  );
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  return { basarili: "Kaydedildi." };
}

export type DegerlendirmeSatiri = { personel_id: string; notu: string | null } & Record<PerformansBasligi, number | null>;

export async function degerlendirmeKaydet(ay: string, satirlar: DegerlendirmeSatiri[]): Promise<FormSonucu> {
  if (!/^\d{4}-\d{2}$/.test(ay)) return { hata: "Ay geçersiz." };
  const gecerli = (n: number | null) => n === null || (Number.isInteger(n) && n >= 1 && n <= 5);
  if (satirlar.some((s) => PERFORMANS_BASLIKLARI.some((b) => !gecerli(s[b.kod])))) return { hata: "Puanlar 1 ile 5 arasında olmalı." };
  if (satirlar.length === 0) return { basarili: "Değişiklik yok." };

  const supabase = await createClient();
  const { error } = await supabase.from("personel_degerlendirmeleri").upsert(
    satirlar.map((s) => ({
      personel_id: s.personel_id,
      donem: `${ay}-01`,
      devam: s.devam,
      kalite: s.kalite,
      duzen: s.duzen,
      uyum: s.uyum,
      uretim: s.uretim,
      notu: s.notu?.trim() || null,
    })),
    { onConflict: "personel_id,donem" }
  );
  if (error) return { hata: hataMesaji(error, "") };
  revalidatePath("/personel", "layout");
  return { basarili: `${satirlar.length} kişinin değerlendirmesi kaydedildi.` };
}
