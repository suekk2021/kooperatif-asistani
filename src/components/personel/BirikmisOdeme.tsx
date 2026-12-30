import { tarihTR, tl } from "@/lib/imece";
import { ayKaydir, birikenAylar } from "@/lib/personel";
import { ayAdi } from "@/lib/raporlar/tipler";
import { createClient } from "@/lib/supabase/server";
import type { MaasAyOzeti, Personel } from "@/types/database";

/** Birkaç ayın ödenmemiş ücretini tek toplamda gösterir (Nagihan Hanım, 30 Ara 2026: kasım + aralık birlikte ödenecek). Yalnız okur. */
export async function BirikmisOdeme({ personel, ilk, son, buAy }: { personel: Personel; ilk?: string; son?: string; buAy: string }) {
  const istendi = Boolean(ilk && son);
  const aylar = istendi ? birikenAylar(ilk!, son!, personel) : [];
  const supabase = await createClient();
  const sonuclar = await Promise.all(
    aylar.map(async (a) => {
      const { data, error } = await supabase.rpc("maas_ay_ozeti", { p_donem: `${a.ay}-01` });
      const ozet = ((data ?? []) as MaasAyOzeti[]).find((o) => o.personel_id === personel.id);
      return { ...a, ozet, hata: error?.message };
    })
  );
  const hata = sonuclar.find((s) => s.hata)?.hata;
  const toplam = sonuclar.reduce((t, s) => t + (s.ozet && !s.ozet.odendi_tarihi ? Number(s.ozet.toplam) : 0), 0);

  return (
    <div className="kart" id="birikmis" style={{ marginBottom: 16 }}>
      <div className="kart-bas">
        <h2>Birkaç ayı birlikte öde</h2>
        {aylar.length > 0 && !hata && (
          <span className="num">
            Ödenecek: <strong>{tl(toplam)}</strong>
          </span>
        )}
      </div>
      <p className="soluk kart-ic" style={{ fontSize: 13, paddingBottom: 0 }}>
        Önceki ayın ücreti ödenmediyse ayları seçin, program toplasın. “Ödendi” işaretli aylar toplama girmez. İşe başlama ve ücretin geçerlilik tarihi gerçek
        başlangıç günü olmalı.
      </p>
      <form method="get" action="#birikmis" className="kart-ic">
        <div className="form-satir" style={{ alignItems: "flex-end" }}>
          <div className="alan">
            <label htmlFor="ilk">İlk ay</label>
            <input
              id="ilk"
              name="ilk"
              type="month"
              required
              max={buAy}
              defaultValue={ilk ?? (personel.ise_baslama && personel.ise_baslama.slice(0, 7) > ayKaydir(buAy, -6) ? personel.ise_baslama.slice(0, 7) : buAy)}
            />
          </div>
          <div className="alan">
            <label htmlFor="son">Son ay</label>
            <input id="son" name="son" type="month" required max={buAy} defaultValue={son ?? buAy} />
          </div>
          <button type="submit" className="btn btn-cizgi">
            Hesapla
          </button>
        </div>
      </form>
      {hata && <p className="mesaj hata">Hesaplanamadı: {hata}</p>}
      {istendi && aylar.length === 0 && <p className="mesaj hata">Bu aralıkta çalıştığı ay yok ya da aralık 12 aydan uzun.</p>}
      {aylar.length > 0 && !hata && (
        <div className="tablo-kutu">
          <table className="kart-tablo">
            <thead>
              <tr>
                <th>Ay</th>
                <th>Çalıştığı tarihler</th>
                <th className="sag">Hak ediş</th>
                <th className="sag">Ek ödeme</th>
                <th className="sag">Düzeltme</th>
                <th className="sag">Ödenecek</th>
              </tr>
            </thead>
            <tbody>
              {sonuclar.map(({ ay, bas, bit, gun, ozet }) => (
                <tr key={ay}>
                  <td data-label="Ay">{ayAdi(ay)}</td>
                  <td data-label="Çalıştığı tarihler">
                    {gun === null ? "tam ay" : `${tarihTR(bas)} – ${tarihTR(bit)} (${gun} gün)`}
                    {!ozet?.ucret_tipi && <div className="mesaj hata">Bu ay için ücret tanımlı değil</div>}
                  </td>
                  <td data-label="Hak ediş" className="sag num">
                    {tl(ozet?.hak_edis)}
                  </td>
                  <td data-label="Ek ödeme" className="sag num">
                    {tl(ozet?.ek_odeme)}
                  </td>
                  <td data-label="Düzeltme" className="sag num">
                    {tl(ozet?.duzeltme)}
                  </td>
                  <td data-label="Ödenecek" className="sag num">
                    {ozet?.odendi_tarihi ? <span className="soluk">✓ {tarihTR(ozet.odendi_tarihi)} ödendi</span> : <strong>{tl(ozet?.toplam)}</strong>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
