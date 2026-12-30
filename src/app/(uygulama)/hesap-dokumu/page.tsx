import Link from "next/link";
import { DokumFormu } from "@/components/hesap-dokumu/DokumFormu";
import { DOKUM_ADI, dokumGetir, dokumHesabi, dokumSuz, tarihSuz } from "@/lib/hesap-dokumu";
import { tarihTR, tl } from "@/lib/imece";
import { mevcutRol } from "@/lib/rol";
import { maasGorurMu } from "@/lib/roller";
import { createClient } from "@/lib/supabase/server";
import { bugunIstanbul } from "@/lib/tarih";
import type { DokumHesabi } from "@/types/database";

const EN_COK = 300;

export default async function HesapDokumuPage({
  searchParams,
}: {
  searchParams: Promise<{ hesap?: string; bas?: string; son?: string; ara?: string; duzelt?: string }>;
}) {
  if (!maasGorurMu(await mevcutRol())) {
    return (
      <div className="kart kart-ic">
        <p className="not">Bu sayfayı yalnız Başkan, Operasyon yöneticisi, ön muhasebe ve bilgi işlem görür.</p>
      </div>
    );
  }
  const q = await searchParams;
  const hesap = dokumHesabi(q.hesap);
  const suzgec = { bas: tarihSuz(q.bas), son: tarihSuz(q.son), ara: q.ara?.trim() || undefined };
  const suzuldu = Boolean(suzgec.bas || suzgec.son || suzgec.ara);

  const { satirlar, hata } = await dokumGetir(await createClient(), hesap);
  const secilen = dokumSuz(satirlar, suzgec);
  const gorunen = secilen.slice(-EN_COK).reverse();
  const toplam = (alan: "gelen" | "giden") => secilen.reduce((t, s) => t + Math.round(s[alan] * 100), 0) / 100;
  const duzeltilen = satirlar.find((s) => s.id === q.duzelt);

  const parametre = new URLSearchParams({ hesap });
  for (const [k, v] of Object.entries(suzgec)) if (v) parametre.set(k, v);

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>Hesap Dökümü · {DOKUM_ADI[hesap]}</h1>
          <p>Bilgi amaçlı tablodur: muhasebeye, raporlara ve “Kasa ve Banka” sayfasındaki bakiyelere işlenmez.</p>
        </div>
        <div className="ust-araclar">
          <a href={`/api/hesap-dokumu-excel?${parametre}`} className="btn btn-cizgi" download>
            Excel indir
          </a>
        </div>
      </div>

      <div className="sekmeler">
        {(Object.keys(DOKUM_ADI) as DokumHesabi[]).map((h) => (
          <Link key={h} href={`/hesap-dokumu?hesap=${h}`} className={h === hesap ? "aktif" : undefined}>
            {DOKUM_ADI[h]}
          </Link>
        ))}
      </div>

      {hata ? (
        <p className="mesaj hata">Döküm okunamadı: {hata}</p>
      ) : (
        <>
          <div className="kart" style={{ marginBottom: 16 }}>
            <div className="kart-bas">
              <h2>{duzeltilen ? "Satırı düzelt" : "Yeni satır"}</h2>
              <span className="num">
                {DOKUM_ADI[hesap]} bakiyesi: <strong>{tl(satirlar.at(-1)?.bakiye)}</strong>
              </span>
            </div>
            <DokumFormu key={duzeltilen?.id ?? `yeni-${hesap}`} hesap={hesap} bugun={bugunIstanbul()} satir={duzeltilen} donus={`/hesap-dokumu?${parametre}`} />
          </div>

          <div className="kart">
            <form method="get" className="kart-ic">
              <input type="hidden" name="hesap" value={hesap} />
              <div className="form-satir" style={{ alignItems: "flex-end" }} key={parametre.toString()}>
                <div className="alan">
                  <label htmlFor="ara">Açıklamada ara</label>
                  <input id="ara" name="ara" type="search" defaultValue={suzgec.ara ?? ""} />
                </div>
                <div className="alan">
                  <label htmlFor="bas">İlk tarih</label>
                  <input id="bas" name="bas" type="date" defaultValue={suzgec.bas ?? ""} />
                </div>
                <div className="alan">
                  <label htmlFor="son">Son tarih</label>
                  <input id="son" name="son" type="date" defaultValue={suzgec.son ?? ""} />
                </div>
                <button type="submit" className="btn btn-cizgi">
                  Göster
                </button>
                {suzuldu && (
                  <Link href={`/hesap-dokumu?hesap=${hesap}`} className="btn btn-cizgi">
                    Tümü
                  </Link>
                )}
              </div>
            </form>
            {secilen.length === 0 ? (
              <p className="bos">{suzuldu ? "Aramaya uyan satır yok." : "Henüz satır yok. İlk satıra eldeki parayı “Devreden bakiye” olarak Gelen kutusuna yazın."}</p>
            ) : (
              <>
                <p className="kart-ic num" style={{ paddingTop: 0, paddingBottom: 12, margin: 0 }}>
                  {secilen.length} satır · Gelen <strong>{tl(toplam("gelen"))}</strong> · Giden <strong>{tl(toplam("giden"))}</strong>
                  {secilen.length > EN_COK && <span className="soluk"> · en yeni {EN_COK} satır gösteriliyor, eskisi için tarih seçin</span>}
                </p>
                <div className="tablo-kutu">
                  <table className="kart-tablo">
                    <thead>
                      <tr>
                        <th>Tarih</th>
                        <th>Açıklama</th>
                        <th className="sag">Gelen</th>
                        <th className="sag">Giden</th>
                        <th className="sag">Bakiye</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {gorunen.map((s) => (
                        <tr key={s.id}>
                          <td data-label="Tarih">{tarihTR(s.tarih)}</td>
                          <td data-label="Açıklama">{s.aciklama}</td>
                          <td data-label="Gelen" className="sag num">
                            {s.gelen > 0 && tl(s.gelen)}
                          </td>
                          <td data-label="Giden" className="sag num">
                            {s.giden > 0 && tl(s.giden)}
                          </td>
                          <td data-label="Bakiye" className="sag num">
                            {tl(s.bakiye)}
                          </td>
                          <td className="sag">
                            <Link href={`/hesap-dokumu?${parametre}&duzelt=${s.id}`} aria-label={`${tarihTR(s.tarih)} ${s.aciklama}: düzelt`}>
                              Düzelt
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
