import type { Depo, StokDepoDurumu } from "@/types/database";

const SIRA = { hammadde: 0, uretim: 1, mamul: 2, satis: 3, gider: 4 } as const;

export const DEPO_TURU_ADI = { hammadde: "Ana depo", uretim: "Ana depo", mamul: "Ana depo", satis: "Satış deposu", gider: "Gider deposu" } as const;

/** Stokun tutulduğu açık depolar, ekranda gösterim sırasıyla (Hammadde → Üretim → Mamül → satış → gider depoları). */
export function gorevliDepolar(depolar: Depo[]): Depo[] {
  return depolar
    .filter((d) => d.gorev && d.aktif)
    .sort((a, b) => SIRA[a.gorev!] - SIRA[b.gorev!] || a.ad.localeCompare(b.ad, "tr"));
}

/** Satışın düşebileceği depolar: Mamül + açık satış depoları. */
export function satisDepolari(depolar: Depo[]): Depo[] {
  return gorevliDepolar(depolar).filter((d) => d.gorev === "mamul" || d.gorev === "satis");
}

/** kart id → depo id → miktar */
export function depoMiktarlari(satirlar: StokDepoDurumu[]): Record<string, Record<number, number>> {
  const sonuc: Record<string, Record<number, number>> = {};
  for (const s of satirlar) (sonuc[s.stok_karti_id] ??= {})[s.depo_id] = Number(s.miktar);
  return sonuc;
}
