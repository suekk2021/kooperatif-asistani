"use client";

import Link from "next/link";
import { useState } from "react";
import { aramaKelimeleri, kilavuzdaAra, type Aranan } from "@/lib/kilavuz-arama";

export type KilavuzKonusu = Aranan & { icerik: React.ReactNode; git: { yol: string; ad: string }[] };
export type KilavuzSayfasi = Aranan & { yol: string };

const ORNEKLER = ["kasa", "iade", "fatura", "transfer", "iptal", "sayım"];

function Konu({ konu, acik }: { konu: KilavuzKonusu; acik: boolean }) {
  return (
    <details className="hp" open={acik}>
      <summary>
        <span>
          {konu.baslik}
          <br />
          <small>{konu.alt}</small>
        </span>
      </summary>
      <div className="yardim-icerik">
        {konu.git.length > 0 && (
          <p className="kilavuz-git">
            {konu.git.map((g) => (
              <Link key={g.yol + g.ad} href={g.yol} className="btn btn-cizgi">
                {g.ad} →
              </Link>
            ))}
          </p>
        )}
        {konu.icerik}
      </div>
    </details>
  );
}

export function KilavuzArama({
  konular,
  sayfalar,
  children,
}: {
  konular: KilavuzKonusu[];
  sayfalar: KilavuzSayfasi[];
  children: React.ReactNode;
}) {
  const [sorgu, setSorgu] = useState("");
  const araniyor = aramaKelimeleri(sorgu).length > 0;
  const bulunan = kilavuzdaAra(konular, sorgu);
  const guclu = bulunan.filter((b) => b.guclu);
  const diger = bulunan.filter((b) => !b.guclu);
  const bulunanSayfalar = kilavuzdaAra(sayfalar, sorgu).filter((s) => s.guclu);

  return (
    <>
      <div className="kart kart-ic kilavuz-ara" role="search">
        <div className="alan">
          <label htmlFor="kilavuz-ara">Ne arıyorsunuz?</label>
          <input
            id="kilavuz-ara"
            type="search"
            value={sorgu}
            onChange={(e) => setSorgu(e.target.value)}
            placeholder="Örn. kasa, iade, fatura nereden girilir"
            autoComplete="off"
          />
        </div>
        <div className="kilavuz-ornek">
          {ORNEKLER.map((o) => (
            <button key={o} type="button" onClick={() => setSorgu(o)}>
              {o}
            </button>
          ))}
          {sorgu && (
            <button type="button" onClick={() => setSorgu("")}>
              ✕ Aramayı temizle
            </button>
          )}
        </div>
      </div>

      {!araniyor ? (
        children
      ) : (
        <div aria-live="polite">
          {bulunanSayfalar.length > 0 && (
            <div className="kart" style={{ marginBottom: 16 }}>
              <div className="kart-bas">
                <h2>Programdaki yeri</h2>
              </div>
              <div className="kart-ic kilavuz-git">
                {bulunanSayfalar.map(({ oge }) => (
                  <Link key={oge.yol} href={oge.yol} className="btn btn-cizgi">
                    {oge.baslik} →
                  </Link>
                ))}
              </div>
            </div>
          )}
          {guclu.length > 0 && (
            <div className="kart" style={{ marginBottom: 16 }}>
              <div className="kart-bas">
                <h2>Nasıl yapılır?</h2>
              </div>
              {guclu.map(({ oge }, i) => (
                <Konu key={`${sorgu}|${oge.baslik}`} konu={oge} acik={i === 0} />
              ))}
            </div>
          )}
          {diger.length > 0 && (
            <div className="kart">
              <div className="kart-bas">
                <h2>{guclu.length ? "İçinde geçen diğer konular" : "İçinde geçen konular"}</h2>
              </div>
              {diger.map(({ oge }, i) => (
                <Konu key={`${sorgu}|${oge.baslik}`} konu={oge} acik={!guclu.length && i === 0} />
              ))}
            </div>
          )}
          {!bulunan.length && !bulunanSayfalar.length && (
            <div className="not">
              <b>“{sorgu.trim()}” için sonuç bulunamadı.</b> Tek kelimeyle deneyin (örn. ödeme, stok, etiket) ya da aramayı temizleyip
              başlıklara bakın.
            </div>
          )}
        </div>
      )}
    </>
  );
}
