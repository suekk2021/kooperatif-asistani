import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { mevcutRol } from "@/lib/rol";
import { bugunIstanbul } from "@/lib/tarih";
import { tl, sayi, tarihTR } from "@/lib/imece";
import { yuzde } from "@/lib/uretim";
import { ARALIKLI, RAPORLAR, raporKodu, raporUret } from "@/lib/raporlar";
import { stokDepolari } from "@/lib/raporlar/stok";
import { aralikCoz, donemCoz, type Hucre, type SutunTuru } from "@/lib/raporlar/tipler";

function hucreYazisi(v: Hucre, tur: SutunTuru): string {
  if (v === null || v === "") return "";
  if (typeof v === "string") return tur === "tarih" ? tarihTR(v) : v;
  if (tur === "tl") return tl(v);
  if (tur === "yuzde") return yuzde(v);
  return sayi(v);
}

const SAYISAL: SutunTuru[] = ["tl", "sayi", "yuzde"];

export default async function RaporlarPage({
  searchParams,
}: {
  searchParams: Promise<{ r?: string; ay?: string; il?: string; bas?: string; son?: string; depo?: string | string[] }>;
}) {
  const rol = await mevcutRol();
  if (rol === "depo") redirect("/panel");

  const { r, ay, il: ilParam, bas, son, depo } = await searchParams;
  const kod = raporKodu(r);
  const bugun = bugunIstanbul();
  const donem = donemCoz(ay, bugun);
  const tanim = RAPORLAR.find((x) => x.kod === kod)!;
  const supabase = await createClient();
  // İl filtresi yalnız satış raporunda; listede yalnız şubesi olan iller çıkar.
  let filtreIller: { kod: number; ad: string }[] = [];
  if (kod === "satis") {
    const [{ data: subeVeri }, { data: ilVeri }] = await Promise.all([
      supabase.from("cari_subeleri").select("il_kodu"),
      supabase.from("iller").select("kod, ad"),
    ]);
    const kullanilan = new Set(((subeVeri ?? []) as { il_kodu: number }[]).map((x) => x.il_kodu));
    filtreIller = ((ilVeri ?? []) as { kod: number; ad: string }[]).filter((x) => kullanilan.has(x.kod)).sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  }
  const il = kod === "satis" && filtreIller.some((x) => x.kod === Number(ilParam)) ? Number(ilParam) : null;
  const ilAdi = il ? filtreIller.find((x) => x.kod === il)?.ad : null;
  const aralik = aralikCoz(bas, son, bugun);
  const depolar = kod === "stok" ? await stokDepolari(supabase) : [];
  const istenen = [depo ?? []].flat().map(Number);
  const depoIdler = depolar.filter((d) => istenen.includes(d.id)).map((d) => d.id);
  const rapor = await raporUret(supabase, kod, donem, bugun, { il, aralik, depolar, depoIdler });
  const excelAdresi =
    ARALIKLI.includes(kod)
      ? `/api/rapor-excel?r=${kod}&bas=${aralik.bas}&son=${aralik.son}`
      : kod === "stok"
        ? `/api/rapor-excel?r=stok${depoIdler.map((d) => `&depo=${d}`).join("")}`
        : `/api/rapor-excel?r=${kod}&ay=${donem.ay}${il ? `&il=${il}` : ""}`;

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>Raporlar</h1>
          <p>
            {rapor.baslik} · {rapor.donemYazisi}
            {ilAdi && ` · ${ilAdi}`}
          </p>
        </div>
        <div className="ust-araclar">
          {tanim.donemli && (
            <form method="get" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="hidden" name="r" value={kod} />
              <input type="month" name="ay" defaultValue={donem.ay} max={bugun.slice(0, 7)} aria-label="Dönem" style={{ minHeight: 38 }} />
              {filtreIller.length > 0 && (
                <select name="il" defaultValue={il ? String(il) : ""} aria-label="Teslim ili" style={{ minHeight: 38 }}>
                  <option value="">Tüm iller</option>
                  {filtreIller.map((x) => (
                    <option key={x.kod} value={x.kod}>
                      {x.ad}
                    </option>
                  ))}
                </select>
              )}
              <button type="submit" className="btn btn-cizgi">
                Göster
              </button>
            </form>
          )}
          {ARALIKLI.includes(kod) && (
            <form method="get" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input type="hidden" name="r" value={kod} />
              <input key={`b${aralik.bas}`} type="date" name="bas" defaultValue={aralik.bas} aria-label="İlk tarih" style={{ minHeight: 38 }} />
              <span className="soluk">–</span>
              <input key={`s${aralik.son}`} type="date" name="son" defaultValue={aralik.son} aria-label="Son tarih" style={{ minHeight: 38 }} />
              <button type="submit" className="btn btn-cizgi">
                Göster
              </button>
            </form>
          )}
          <a href={excelAdresi} className="btn" download>
            Excel indir
          </a>
        </div>
      </div>

      <div className="sekmeler">
        {RAPORLAR.map((x) => (
          <Link key={x.kod} href={`/raporlar?r=${x.kod}${x.donemli ? `&ay=${donem.ay}` : ""}`} className={x.kod === kod ? "aktif" : undefined} title={x.aciklama}>
            {x.ad}
          </Link>
        ))}
      </div>

      {kod === "stok" && (
        <form method="get" className="kart kart-ic" style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
          <input type="hidden" name="r" value="stok" />
          <b>Depolar</b>
          {depolar.map((d) => (
            <label key={d.id} style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input type="checkbox" name="depo" value={d.id} defaultChecked={depoIdler.length === 0 || depoIdler.includes(d.id)} />
              {d.ad}
            </label>
          ))}
          <button type="submit" className="btn btn-cizgi">
            Göster
          </button>
        </form>
      )}

      {rapor.bolumler.map((b) => (
        <div className="kart" key={b.baslik} style={{ marginBottom: 16 }}>
          <div className="kart-bas">
            <h2>{b.baslik}</h2>
            <span className="soluk">{b.satirlar.length} satır</span>
          </div>
          {b.satirlar.length === 0 ? (
            <p className="bos">Bu dönemde kayıt yok.</p>
          ) : (
            <div className="tablo-kutu">
              <table className="kart-tablo">
                <thead>
                  <tr>
                    {b.sutunlar.map((s) => (
                      <th key={s.ad} className={SAYISAL.includes(s.tur) ? "sag" : undefined}>
                        {s.ad}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.satirlar.map((satir, i) => {
                    const yol = b.baglantilar?.[i];
                    return (
                      <tr key={i}>
                        {satir.map((v, j) => {
                          const s = b.sutunlar[j];
                          const yazi = hucreYazisi(v, s.tur);
                          return (
                            <td key={j} data-label={s.ad} className={SAYISAL.includes(s.tur) ? "sag num" : undefined}>
                              {yol && j === 1 ? <Link href={yol}>{yazi}</Link> : yazi}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                  {b.toplam && (
                    <tr style={{ fontWeight: 800 }}>
                      {b.toplam.map((v, j) => (
                        <td key={j} data-label={b.sutunlar[j].ad} className={SAYISAL.includes(b.sutunlar[j].tur) ? "sag num" : undefined}>
                          {hucreYazisi(v, b.sutunlar[j].tur)}
                        </td>
                      ))}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}

      {rapor.notlar.length > 0 && (
        <div className="not">
          {rapor.notlar.map((n) => (
            <p key={n} style={{ margin: "4px 0" }}>
              {n}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
