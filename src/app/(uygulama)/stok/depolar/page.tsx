import Link from "next/link";
import { DepoSatiri, YeniDepoFormu } from "@/components/stok/DepoFormlari";
import { DEPO_TURU_ADI } from "@/lib/depo";
import { mevcutRol, yoneticiMi } from "@/lib/rol";
import { createClient } from "@/lib/supabase/server";
import type { Depo, StokDepoDurumu } from "@/types/database";

const SIRA = { hammadde: 0, uretim: 1, mamul: 2, satis: 3, gider: 4 } as const;

export default async function DepolarPage() {
  const supabase = await createClient();
  const [{ data: depoVeri }, { data: durumVeri }, rol] = await Promise.all([
    supabase.from("depolar").select("*"),
    supabase.from("stok_depo_durumu").select("*"),
    mevcutRol(),
  ]);
  // Eski Kuru/Soğuk etiketleri (türsüz) gösterilmez; stok yalnız türlü depolarda tutulur.
  const depolar = ((depoVeri ?? []) as Depo[])
    .filter((d) => d.gorev)
    .sort((a, b) => Number(b.aktif) - Number(a.aktif) || SIRA[a.gorev!] - SIRA[b.gorev!] || a.ad.localeCompare(b.ad, "tr"));
  const kalem = new Map<number, number>();
  for (const s of (durumVeri ?? []) as StokDepoDurumu[]) {
    if (Number(s.miktar) !== 0) kalem.set(s.depo_id, (kalem.get(s.depo_id) ?? 0) + 1);
  }
  const yetkili = yoneticiMi(rol);

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>Depolar</h1>
          <p>
            Hammadde, Üretim ve Mamül ana depolardır, değişmez. Ek olarak <b>satış deposu</b> (ör. Ofis: Mamül&apos;den transferle
            beslenir, satış ekranında seçilir) ya da <b>gider deposu</b> (ör. Yemek: buradan kullanılan ürün tüketim kaydıyla gidere
            yazılır) açabilirsiniz.
          </p>
        </div>
        <div className="ust-araclar">
          <Link href="/stok" className="btn btn-cizgi">
            ← Stok
          </Link>
        </div>
      </div>

      {yetkili ? (
        <YeniDepoFormu />
      ) : (
        <p className="not">Depo açma ve düzenleme kooperatif yönetimindedir (Başkan, Operasyon yöneticisi).</p>
      )}

      <div className="kart">
        <div className="tablo-kutu">
          <table className="kart-tablo">
            <tbody>
              {depolar.map((d) =>
                yetkili ? (
                  <DepoSatiri key={d.id} depo={d} kalem={kalem.get(d.id) ?? 0} />
                ) : (
                  <tr key={d.id} style={d.aktif ? undefined : { opacity: 0.55 }}>
                    <td>
                      <b>{d.ad}</b>
                      {!d.aktif && <span className="etk e-kirmizi" style={{ marginLeft: 6 }}>kapalı</span>}
                      {d.aciklama && <div className="soluk" style={{ fontSize: 12.5 }}>{d.aciklama}</div>}
                    </td>
                    <td className="soluk">{DEPO_TURU_ADI[d.gorev!]}</td>
                    <td className="sag num soluk">{kalem.get(d.id) ?? 0} kalem</td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="not">İçinde mal olan depo kapatılamaz; önce transferle boşaltın. Deponun türü sonradan değişmez.</p>
    </>
  );
}
