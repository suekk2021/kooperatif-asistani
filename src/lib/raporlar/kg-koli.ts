import type { StokBirimi } from "@/types/database";

export type Donusum = { stok_karti_id: string; birim: StokBirimi; katsayi: number };

const yuvarla3 = (n: number) => Math.round(n * 1000) / 1000;

/** Ana birimdeki miktarı kg ve koliye çevirir. Kartta karşılığı tanımlı değilse null (tahmin edilmez). */
export function kgKoli(miktar: number, anaBirim: StokBirimi, donusumler: Donusum[]): { kg: number | null; koli: number | null } {
  const cevir = (hedef: StokBirimi) => {
    if (anaBirim === hedef) return miktar;
    if (hedef === "kg" && anaBirim === "g") return yuvarla3(miktar / 1000);
    const d = donusumler.find((x) => x.birim === hedef);
    return d ? yuvarla3(miktar / Number(d.katsayi)) : null;
  };
  return { kg: cevir("kg"), koli: cevir("koli") };
}

/** Boş olmayanların toplamı; hiçbiri yoksa null. */
export function topla(degerler: (number | null)[]): number | null {
  const dolu = degerler.filter((x): x is number => x !== null);
  return dolu.length ? yuvarla3(dolu.reduce((a, b) => a + b, 0)) : null;
}

export function koliEksikNotu(adlar: string[]): string[] {
  return adlar.length
    ? [`Koli karşılığı tanımlı olmayan ürünler (Koli sütunu boş, toplama girmez): ${adlar.join(", ")}. Stok kartında Birim dönüşümleri bölümünden ekleyin.`]
    : [];
}
