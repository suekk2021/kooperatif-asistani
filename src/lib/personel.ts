import type { GunTuru, PerformansBasligi, Personel, PersonelDegerlendirmesi, PersonelDurumu, PersonelUcreti, UcretTipi } from "@/types/database";

export const MAAS_YETKI_NOTU =
  "Bu bölüm yalnız Başkan, Operasyon yöneticisi, ön muhasebe ve bilgi işlem içindir. Personel ücretleri kişisel veridir (KVKK); başkalarıyla paylaşmayın.";

export const OZEL_YETKI_NOTU =
  "Kişisel bilgiler ve performans yalnız Başkan, Operasyon yöneticisi ve ön muhasebe içindir (KVKK); başkalarıyla paylaşmayın.";

export const DURUM_ADI: Record<PersonelDurumu, string> = {
  giris_bekliyor: "Girişi bekliyor",
  calisiyor: "Çalışıyor",
  ayrildi: "Ayrıldı",
};

export const UCRET_TIPI_ADI: Record<UcretTipi, string> = { gunluk: "Günlük", saatlik: "Saatlik", aylik: "Aylık" };

export const GUN_TURU_ADI: Record<GunTuru, string> = {
  calisti: "Çalıştı",
  eksik: "Eksik gün",
  izinli: "İzinli",
  yillik_izin: "Yıllık izin",
  mazeret_izni: "Mazeret izni",
  ucretsiz_izin: "Ücretsiz izin",
  raporlu: "Raporlu",
  resmi_tatil: "Resmi tatil",
  hafta_tatili: "Hafta tatili",
};

export const GUN_TURLERI = Object.keys(GUN_TURU_ADI) as GunTuru[];

/** Aylık ücretlide çalışılmayan saatin kesildiği günler (veritabanındaki maas_ay_ozeti ile aynı). */
export const KESINTILI_GUNLER: GunTuru[] = ["calisti", "eksik", "raporlu", "ucretsiz_izin"];

/** Kişi kartındaki "İzin gir" formunda seçilebilen türler. */
export const IZIN_TURLERI: GunTuru[] = ["yillik_izin", "mazeret_izni", "ucretsiz_izin", "raporlu"];

export const PERFORMANS_BASLIKLARI: { kod: PerformansBasligi; ad: string }[] = [
  { kod: "devam", ad: "İşe devam" },
  { kod: "kalite", ad: "İş kalitesi" },
  { kod: "duzen", ad: "Temizlik ve düzen" },
  { kod: "uyum", ad: "Ekip uyumu" },
  { kod: "uretim", ad: "Üretim miktarı" },
];

/** Puan verilen başlıkların ortalaması; hiç puan yoksa null. */
export function performansOrtalamasi(d: Pick<PersonelDegerlendirmesi, PerformansBasligi>): number | null {
  const p = PERFORMANS_BASLIKLARI.map((b) => d[b.kod]).filter((x): x is number => x !== null);
  return p.length ? p.reduce((a, b) => a + b, 0) / p.length : null;
}

/**
 * Bir puantaj gününün kaç gün izin saydığı: 8 saatten çalışılmayan kısım (4 saat yazıldıysa 0,5 gün).
 * Günlük ücretlide miktar "ödenen gün"dür (ücretli izne 1 yazılır), bu yüzden hep 1 gün sayılır.
 */
export function izinGunu(miktar: number, tip: UcretTipi | undefined): number {
  return tip === "gunluk" ? 1 : Math.max(8 - miktar, 0) / 8;
}

function ayEkle(tarih: string, ay: number): string {
  const [y, a, g] = tarih.split("-").map(Number);
  const sonGun = new Date(Date.UTC(y, a - 1 + ay + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, a - 1 + ay, Math.min(g, sonGun))).toISOString().slice(0, 10);
}

/** Deneme süresinin son günü; süre ya da işe başlama girilmemişse null. */
export function denemeBitisi(p: Pick<Personel, "ise_baslama" | "deneme_suresi_ay">): string | null {
  if (!p.ise_baslama || !p.deneme_suresi_ay) return null;
  const t = new Date(`${ayEkle(p.ise_baslama, p.deneme_suresi_ay)}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}

export function gunFarki(bas: string, bit: string): number {
  return Math.round((Date.parse(`${bit}T00:00:00Z`) - Date.parse(`${bas}T00:00:00Z`)) / 86400000);
}

/** Çalışanlardan denemesi 15 gün içinde bitecekler (son gün dahil). */
export function denemesiBitenler<T extends Pick<Personel, "ise_baslama" | "deneme_suresi_ay" | "durum">>(kisiler: T[], bugun: string) {
  return kisiler.flatMap((p) => {
    const bitis = p.durum === "calisiyor" ? denemeBitisi(p) : null;
    const kalan = bitis ? gunFarki(bugun, bitis) : -1;
    return bitis && kalan >= 0 && kalan <= 15 ? [{ kisi: p, bitis, kalan }] : [];
  });
}

/** Tamamlanan çalışma yılı / yaş. */
export function tamYil(bas: string, bugun: string): number {
  return Number(bugun.slice(0, 4)) - Number(bas.slice(0, 4)) - (bugun.slice(5) < bas.slice(5) ? 1 : 0);
}

/** İş Kanunu m.53 asgari yıllık izin (gün). Yalnız ekranda öneri olarak gösterilir; hak elle girilir. */
export function asgariYillikIzin(yil: number): number {
  if (yil < 1) return 0;
  return yil <= 5 ? 14 : yil < 15 ? 20 : 26;
}

/** Tarihte geçerli ücret: başlangıcı o tarihe kadar olan en son satır (veritabanındaki maas_ay_ozeti ile aynı kural). */
export function gecerliUcret(ucretler: PersonelUcreti[], tarih: string): PersonelUcreti | undefined {
  return ucretler
    .filter((u) => u.baslangic <= tarih)
    .sort((a, b) => (a.baslangic < b.baslangic ? 1 : -1))[0];
}

/** "2026-06" -> ayın günleri ["2026-06-01", …]. */
export function ayinGunleri(ay: string): string[] {
  const [y, a] = ay.split("-").map(Number);
  const son = new Date(Date.UTC(y, a, 0)).getUTCDate();
  return Array.from({ length: son }, (_, i) => `${ay}-${String(i + 1).padStart(2, "0")}`);
}

const GUN_ADLARI = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
export function gunAdi(tarih: string): string {
  return GUN_ADLARI[new Date(`${tarih}T12:00:00Z`).getUTCDay()];
}
export function pazarMi(tarih: string): boolean {
  return new Date(`${tarih}T12:00:00Z`).getUTCDay() === 0;
}

/** Ay seçicinin ‹ › düğmeleri için. */
export function ayKaydir(ay: string, fark: number): string {
  const [y, a] = ay.split("-").map(Number);
  const d = new Date(Date.UTC(y, a - 1 + fark, 1));
  return d.toISOString().slice(0, 7);
}

export type BirikenAy = { ay: string; bas: string; bit: string; /** Tam ay çalıştıysa null. */ gun: number | null };

/** Seçilen aylar (en çok 12); işe başlamadan önceki ve ayrıldıktan sonraki aylar atlanır. Gün kuralı maas_ay_ozeti ile aynı (en çok 30). */
export function birikenAylar(ilk: string, son: string, p: { ise_baslama: string | null; ayrilis: string | null }): BirikenAy[] {
  const bicim = /^\d{4}-(0[1-9]|1[0-2])$/;
  if (!bicim.test(ilk) || !bicim.test(son) || ilk > son || ayKaydir(ilk, 11) < son) return [];
  const aylar: BirikenAy[] = [];
  for (let ay = ilk; ay <= son; ay = ayKaydir(ay, 1)) {
    const gunler = ayinGunleri(ay);
    const [ayBas, aySon] = [gunler[0], gunler[gunler.length - 1]];
    const bas = p.ise_baslama && p.ise_baslama > ayBas ? p.ise_baslama : ayBas;
    const bit = p.ayrilis && p.ayrilis < aySon ? p.ayrilis : aySon;
    if (bas > bit) continue;
    aylar.push({ ay, bas, bit, gun: bas === ayBas && bit === aySon ? null : Math.min(30, Number(bit.slice(8)) - Number(bas.slice(8)) + 1) });
  }
  return aylar;
}
