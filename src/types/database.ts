export type KullaniciRolu = "baskan" | "operasyon" | "on_muhasebe" | "depo" | "muhasebeci" | "izleyici" | "destek" | "bilgi_islem";
// Eski fiş okuma (src/lib/fis.ts) hâlâ kullanıyor; Alış ekranında kalem bazlı okumaya geçince kalkacak.
export type IslemTuru = "gelir" | "gider";
export type OcrSaglayici = "gemini" | "openai";

export type Ayarlar = {
  id: true;
  ocr_saglayici: OcrSaglayici;
  gemini_api_key: string | null;
  openai_api_key: string | null;
  telegram_bot_token: string | null;
  telegram_chat_id: string | null;
  muhasebeci_email: string | null;
  kurum_adi: string;
  logo_url: string | null;
  asistan_promptu: string | null;
  updated_at: string;
};

export type KurumKimligi = {
  kurum_adi: string;
  logo_url: string | null;
};

export type Profil = {
  id: string;
  ad_soyad: string;
  rol: KullaniciRolu;
  telegram_chat_id?: string | null;
  gorev?: string | null;
  created_at: string;
};

// ===== İMECE çekirdeği (supabase/migrations/20261109120000_imece_cekirdek.sql) =====

export type Hesap = {
  kod: string;
  ad: string;
  ust_kod: string | null;
  aciklama: string | null;
  aktif: boolean;
  sistem: boolean;
  created_at: string;
};

export type HesapBakiyesi = {
  kod: string;
  borc: number;
  alacak: number;
  bakiye: number;
};

export type CariTuru = "musteri" | "tedarikci";

export type Cari = {
  id: string;
  tur: CariTuru;
  kod: string;
  unvan: string;
  vergi_no: string | null;
  vergi_dairesi: string | null;
  telefon: string | null;
  eposta: string | null;
  adres: string | null;
  iban: string | null;
  vade_gun: number;
  notlar: string | null;
  aktif: boolean;
  /** Yalnız müşteride; satış için zorunlu (20261128100000_fiyat_listesi_birim_donusumu.sql). */
  fiyat_listesi_id: string | null;
  olusturan: string | null;
  created_at: string;
  updated_at: string;
};

// ===== Müşteri şubeleri / teslim yerleri (20261204100000_cari_subeleri.sql) =====

/** kod = plaka kodu */
export type Il = { kod: number; ad: string };

export type CariSubesi = {
  id: string;
  cari_id: string;
  /** Kısa tanım */
  kod: string;
  /** Açık tanım */
  adres: string;
  il_kodu: number;
  aktif: boolean;
  created_at: string;
  updated_at: string;
};

// ===== Fiyat listesi + birim dönüşümü (20261128100000_fiyat_listesi_birim_donusumu.sql) =====

export type FiyatListesi = {
  id: string;
  ad: string;
  aciklama: string | null;
  aktif: boolean;
  olusturan: string | null;
  created_at: string;
  updated_at: string;
};

/** Fiyat her zaman ana birimin KDV hariç fiyatıdır. */
export type FiyatListesiKalemi = { id: string; liste_id: string; stok_karti_id: string; fiyat: number };

/** 1 `birim` = `katsayi` ana birim (ör. Mantı: 1 paket = 0,410 kg). */
export type BirimDonusumu = {
  id: string;
  stok_karti_id: string;
  birim: StokBirimi;
  katsayi: number;
  aktif: boolean;
};

export type StokTuru = "hammadde" | "ambalaj" | "yari_mamul" | "mamul" | "ticari_mal" | "yardimci";
export type StokBirimi = "kg" | "g" | "lt" | "m" | "adet" | "paket" | "koli";

export type StokGrubu = {
  id: string;
  ana_kod: "150" | "151" | "152" | "153";
  grup_kodu: string;
  ad: string;
  tur: StokTuru;
  aktif: boolean;
  olusturan: string | null;
  created_at: string;
};

export type StokKarti = {
  id: string;
  tur: StokTuru;
  grup_id: string;
  kod: string;
  ad: string;
  birim: StokBirimi;
  depo_id: number | null;
  kdv_orani: number;
  min_stok: number | null;
  satis_fiyati: number | null;
  raf_omru_gun: number | null;
  notlar: string | null;
  aktif: boolean;
  birlestirildigi_kart: string | null;
  olusturan: string | null;
  created_at: string;
  updated_at: string;
};

/** satis: ek satış deposu (Ofis gibi); gider: içinden tüketim gidere yazılan depo (Yemek gibi). */
export type DepoGorevi = "hammadde" | "uretim" | "mamul" | "satis" | "gider";
/** gorev boş olanlar eski etiket depolarıdır (Kuru/Soğuk); stok yalnız görevli depolarda tutulur. */
export type Depo = { id: number; ad: string; aciklama: string | null; aktif: boolean; gorev: DepoGorevi | null };
export type StokDepoDurumu = { stok_karti_id: string; depo_id: number; miktar: number; deger: number };
export type KdvOrani = { oran: number; indirilecek_kod: string | null; hesaplanan_kod: string | null; aktif: boolean };

export type Hatirlatici = {
  id: string;
  baslik: string;
  hatirlatma_tarihi: string;
  tamamlandi: boolean;
  telegram_gonderildi: boolean;
  olusturan: string | null;
  telegram_gonderen?: string | null;
  hedef_kullanici_id?: string | null;
  hedef_kullanici_idler?: string[];
  kaynak_chat_id?: string | null;
  created_at: string;
};

export type Not = {
  id: string;
  icerik: string;
  kaynak: "telegram" | "web";
  olusturan: string | null;
  telegram_gonderen?: string | null;
  hedef_kullanici_id?: string | null;
  hedef_kullanici_idler?: string[];
  medya_tur?: "foto" | "video" | "video_notu" | "animasyon" | "belge" | null;
  medya_yol?: string | null;
  medya_dosya_id?: string | null;
  medya_adi?: string | null;
  medya_boyut?: number | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiller: { Row: Profil; Insert: Partial<Profil>; Update: Partial<Profil> };
      hatirlaticilar: {
        Row: Hatirlatici;
        Insert: Omit<Hatirlatici, "id" | "created_at" | "telegram_gonderildi">;
        Update: Partial<Omit<Hatirlatici, "id" | "created_at">>;
      };
    };
  };
};

// ===== Adım 2 (supabase/migrations/20261110100000_kasa_alis_stok.sql) =====

export type ParaHesabiTuru = "kasa" | "banka" | "pos" | "kredi_karti";

export type KasaBankaHesabi = {
  id: string;
  tur: ParaHesabiTuru;
  kod: string;
  ad: string;
  banka_adi: string | null;
  iban: string | null;
  bagli_banka_id: string | null;
  komisyon_orani: number | null;
  aktif: boolean;
  created_at: string;
};

export type StokDurumu = {
  stok_karti_id: string;
  miktar: number;
  deger: number;
  ortalama_maliyet: number;
};

export type BelgeDurumu = "kayitli" | "iptal";

export type AlisFaturasi = {
  id: string;
  cari_id: string;
  belge_no: string;
  tarih: string;
  vade_tarihi: string | null;
  aciklama: string | null;
  ara_toplam: number;
  kdv_toplam: number;
  genel_toplam: number;
  odeme_hesap_id: string | null;
  durum: BelgeDurumu;
  iptal_nedeni: string | null;
  fis_id: string | null;
  iptal_fis_id: string | null;
  olusturan: string | null;
  created_at: string;
  genel_iskonto_orani: number;
  iskonto_toplam: number;
  /** Düzenlendiyse yeni halinin kimliği (bu satır iptal durumundadır). */
  yerine_gecen: string | null;
};

export type AlisKalemi = {
  id: number;
  fatura_id: string;
  sira: number;
  stok_karti_id: string | null;
  hesap_kodu: string | null;
  aciklama: string | null;
  miktar: number;
  birim_fiyat: number;
  kdv_orani: number;
  tutar: number;
  kdv_tutari: number;
  iskonto_orani: number;
  iskonto_tutari: number;
};

export type ParaHareketiTuru = "tahsilat" | "odeme" | "virman";

export type ParaHareketi = {
  id: string;
  tarih: string;
  tur: ParaHareketiTuru;
  hesap_id: string;
  karsi_hesap_id: string | null;
  cari_id: string | null;
  tutar: number;
  komisyon: number;
  aciklama: string | null;
  belge_no: string | null;
  alis_fatura_id: string | null;
  satis_fatura_id: string | null;
  durum: BelgeDurumu;
  iptal_nedeni: string | null;
  fis_id: string | null;
  iptal_fis_id: string | null;
  olusturan: string | null;
  created_at: string;
};

export type YevmiyeSatiri = {
  id: number;
  fis_id: string;
  sira: number;
  hesap_kodu: string;
  borc: number;
  alacak: number;
  aciklama: string | null;
};

// ===== Adım 3 (supabase/migrations/20261110120000_satis.sql) =====

export type SatisFaturasi = {
  id: string;
  satis_no: number;
  cari_id: string;
  belge_no: string | null;
  tarih: string;
  vade_tarihi: string | null;
  aciklama: string | null;
  ara_toplam: number;
  kdv_toplam: number;
  genel_toplam: number;
  maliyet_toplam: number;
  odeme_hesap_id: string | null;
  /** Boşsa Mamül depo (2 Ara 2026 öncesi satışlar). */
  depo_id: number | null;
  /** Teslim şubesi; boşsa 4 Ara 2026 öncesi satış (20261204100000_cari_subeleri.sql). */
  sube_id: string | null;
  durum: BelgeDurumu;
  iptal_nedeni: string | null;
  fis_id: string | null;
  iptal_fis_id: string | null;
  olusturan: string | null;
  created_at: string;
  genel_iskonto_orani: number;
  iskonto_toplam: number;
};

export type SatisKalemi = {
  id: number;
  fatura_id: string;
  sira: number;
  stok_karti_id: string;
  lot_no: string | null;
  miktar: number;
  birim_fiyat: number;
  kdv_orani: number;
  tutar: number;
  kdv_tutari: number;
  birim_maliyet: number;
  maliyet_tutari: number;
  maliyet_tahmini: boolean;
  iskonto_orani: number;
  iskonto_tutari: number;
  /** Satışta seçilen birim ve miktar (bilgi); hesap hep `miktar` (ana birim) ile. Eski satışlarda boş. */
  girilen_birim: string | null;
  girilen_miktar: number | null;
};

// ===== Adım 4 (supabase/migrations/20261110140000_uretim.sql) =====

export type Recete = {
  id: string;
  urun_karti_id: string;
  cikti_miktari: number;
  aciklama: string | null;
  updated_at: string;
};

export type ReceteKalemi = {
  id: number;
  recete_id: string;
  stok_karti_id: string;
  miktar: number;
};

export type PartiDurumu = "acik" | "tamamlandi" | "iptal";

export type UretimPartisi = {
  id: string;
  parti_no: number;
  urun_karti_id: string;
  tarih: string;
  sorumlu: string | null;
  baslangic: string;
  bitis: string | null;
  lot_no: string | null;
  skt: string | null;
  durum: PartiDurumu;
  uretilen_miktar: number | null;
  bozuk_miktar: number;
  bozuk_neden: string | null;
  malzeme_maliyeti: number | null;
  birim_maliyet: number | null;
  aciklama: string | null;
  iptal_nedeni: string | null;
  fis_id: string | null;
  iptal_fis_id: string | null;
  olusturan: string | null;
  created_at: string;
};

export type PartiGirdisi = {
  id: number;
  parti_id: string;
  stok_karti_id: string;
  miktar: number;
  birim_maliyet: number | null;
  maliyet: number | null;
  maliyet_tahmini: boolean;
  receteden: boolean;
  created_at: string;
};

// ===== İade (supabase/migrations/20261111120000_iade_iskonto.sql) =====

export type Iade = {
  id: string;
  iade_no: number;
  tur: "satis" | "alis";
  satis_fatura_id: string | null;
  alis_fatura_id: string | null;
  cari_id: string;
  tarih: string;
  belge_no: string | null;
  aciklama: string | null;
  ara_toplam: number;
  kdv_toplam: number;
  genel_toplam: number;
  maliyet_toplam: number;
  odeme_hesap_id: string | null;
  durum: BelgeDurumu;
  iptal_nedeni: string | null;
  fis_id: string | null;
  iptal_fis_id: string | null;
  olusturan: string | null;
  created_at: string;
};

export type IadeKalemi = {
  id: number;
  iade_id: string;
  sira: number;
  satis_kalem_id: number | null;
  alis_kalem_id: number | null;
  stok_karti_id: string;
  lot_no: string | null;
  miktar: number;
  birim_fiyat: number;
  kdv_orani: number;
  tutar: number;
  kdv_tutari: number;
  stoga_alindi: boolean;
  birim_maliyet: number;
  maliyet_tutari: number;
};

// Personel + puantaj (migration 20261114100000). Yalnız maas_gorur() rolleri okur.
export type PersonelDurumu = "giris_bekliyor" | "calisiyor" | "ayrildi";
export type UcretTipi = "gunluk" | "saatlik" | "aylik";
export type GunTuru =
  | "calisti"
  | "eksik"
  | "izinli"
  | "yillik_izin"
  | "mazeret_izni"
  | "ucretsiz_izin"
  | "raporlu"
  | "resmi_tatil"
  | "hafta_tatili";

export type Personel = {
  id: string;
  ad_soyad: string;
  durum: PersonelDurumu;
  ise_baslama: string | null;
  ayrilis: string | null;
  deneme_suresi_ay: number | null;
  /** Asıl yeri; desteğe gidince değişmez (günün yeri personel_uretim'de). */
  yer: UretimYeri | null;
  unvan: string | null;
  notlar: string | null;
  olusturan: string | null;
  created_at: string;
};

/** Bilgi amaçlı banka/kasa tablosu (20261230120000_hesap_dokumu.sql); muhasebeye bağlı değil. */
export type DokumHesabi = "banka" | "kasa";
export type DokumSatiri = { id: string; hesap: DokumHesabi; tarih: string; aciklama: string; gelen: number; giden: number };

export type UretimYeri = "merkez" | "sube";
export type UretimBirimi = "kg" | "adet" | "tepsi";

/** Kişi bazlı üretim (20261230100000_kisi_uretimi.sql). Maaşı, stoğu ve muhasebeyi etkilemez. */
export type PersonelUretim = {
  id: string;
  personel_id: string;
  tarih: string;
  yer: UretimYeri;
  urun_karti_id: string;
  birim: UretimBirimi;
  miktar: number;
  saat: number | null;
};
export type UretimHedefi = { id: string; tarih: string; yer: UretimYeri; urun_karti_id: string; birim: UretimBirimi; miktar: number };

export type PersonelIzinHakki = { id: string; personel_id: string; tarih: string; gun: number; aciklama: string };

export type PersonelBilgisi = {
  personel_id: string;
  dogum_tarihi: string | null;
  telefon: string | null;
  adres: string | null;
  acil_kisi: string | null;
  acil_telefon: string | null;
};

export type PerformansBasligi = "devam" | "kalite" | "duzen" | "uyum" | "uretim";
export type PersonelDegerlendirmesi = { id: string; personel_id: string; donem: string; notu: string | null } & Record<
  PerformansBasligi,
  number | null
>;

export type PersonelUcreti = {
  id: string;
  personel_id: string;
  baslangic: string;
  ucret_tipi: UcretTipi;
  tutar: number;
  aciklama: string | null;
  created_at: string;
};

export type PersonelEkOdemesi = {
  id: string;
  personel_id: string;
  ad: string;
  birim: "gunluk" | "aylik";
  tutar: number;
  baslangic: string;
  bitis: string | null;
};

export type PuantajGunu = {
  id: string;
  personel_id: string;
  tarih: string;
  gun_turu: GunTuru;
  miktar: number;
  elle_tutar: number | null;
  aciklama: string | null;
};

export type MaasAyOzeti = {
  personel_id: string;
  ad_soyad: string;
  durum: PersonelDurumu;
  ucret_tipi: UcretTipi | null;
  calisilan_gun: number;
  fazla_gun: number;
  toplam_miktar: number;
  eksik_gun: number;
  izinli_gun: number;
  raporlu_gun: number;
  resmi_tatil: number;
  hafta_tatili: number;
  ucretsiz_gun: number;
  hak_edis: number;
  ek_odeme: number;
  duzeltme: number;
  duzeltme_aciklama: string | null;
  toplam: number;
  odendi_tarihi: string | null;
};
