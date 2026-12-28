import Link from "next/link";
import { PerformansTablosu } from "@/components/personel/PerformansTablosu";
import { OZEL_YETKI_NOTU, ayKaydir, ayinGunleri } from "@/lib/personel";
import { ayAdi } from "@/lib/raporlar/tipler";
import { mevcutRol } from "@/lib/rol";
import { personelOzelGorurMu } from "@/lib/roller";
import { createClient } from "@/lib/supabase/server";
import { bugunIstanbul } from "@/lib/tarih";
import type { Personel, PersonelDegerlendirmesi } from "@/types/database";

export default async function PerformansPage({ searchParams }: { searchParams: Promise<{ ay?: string }> }) {
  if (!personelOzelGorurMu(await mevcutRol())) {
    return (
      <div className="kart kart-ic">
        <p className="not">{OZEL_YETKI_NOTU}</p>
      </div>
    );
  }
  const q = await searchParams;
  const ay = q.ay && /^\d{4}-\d{2}$/.test(q.ay) ? q.ay : bugunIstanbul().slice(0, 7);
  const sonGun = ayinGunleri(ay).at(-1)!;

  const supabase = await createClient();
  const [{ data: pv, error: pHata }, { data: dv, error: dHata }] = await Promise.all([
    supabase.from("personeller").select("*").order("ad_soyad"),
    supabase.from("personel_degerlendirmeleri").select("*").eq("donem", `${ay}-01`),
  ]);
  const hata = pHata ?? dHata;
  const kayit = new Map(((dv ?? []) as PersonelDegerlendirmesi[]).map((d) => [d.personel_id, d]));
  const kisiler = ((pv ?? []) as Personel[])
    .filter(
      (p) =>
        kayit.has(p.id) ||
        (p.durum !== "giris_bekliyor" &&
          (!p.ise_baslama || p.ise_baslama <= sonGun) &&
          (p.durum !== "ayrildi" || (p.ayrilis ?? "") >= `${ay}-01`))
    )
    .map((p) => {
      const d = kayit.get(p.id);
      return {
        ad: p.ad_soyad,
        satir: {
          personel_id: p.id,
          devam: d?.devam ?? null,
          kalite: d?.kalite ?? null,
          duzen: d?.duzen ?? null,
          uyum: d?.uyum ?? null,
          uretim: d?.uretim ?? null,
          notu: d?.notu ?? null,
        },
      };
    });

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>Performans · {ayAdi(ay)}</h1>
          <p>Ayda bir, 1 (zayıf) ile 5 (çok iyi) arası puan verin. Kişinin işine uymayan başlığı boş bırakın; ortalamaya girmez.</p>
        </div>
        <div className="ust-araclar">
          <Link href={`/personel/performans?ay=${ayKaydir(ay, -1)}`} className="btn btn-cizgi" aria-label="Önceki ay">
            ‹
          </Link>
          <Link href={`/personel/performans?ay=${ayKaydir(ay, 1)}`} className="btn btn-cizgi" aria-label="Sonraki ay">
            ›
          </Link>
          <Link href="/personel" className="btn btn-cizgi">
            ← Personel
          </Link>
        </div>
      </div>
      <p className="not" style={{ marginBottom: 16 }}>
        {OZEL_YETKI_NOTU}
      </p>
      <div className="kart">
        {hata ? (
          <p className="mesaj hata">Değerlendirmeler okunamadı: {hata.message}</p>
        ) : kisiler.length === 0 ? (
          <p className="bos">Bu ay için çalışan personel yok.</p>
        ) : (
          <PerformansTablosu key={ay} ay={ay} kisiler={kisiler} />
        )}
      </div>
    </>
  );
}
