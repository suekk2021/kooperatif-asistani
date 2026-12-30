export type Aranan = { baslik: string; alt: string; ara: string; metin: string };
export type Eslesme<A> = { oge: A; puan: number; guclu: boolean };

/** Türkçe harf farkı aramayı bozmasın: "uretim" de "ÜRETİM" de aynı sonucu verir. */
export function sade(s: string) {
  return s
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");
}

const kelimeler = (s: string) => sade(s).split(/[^a-z0-9]+/).filter(Boolean);

const BOS_KELIME =
  /^(ne|nedir|nasil.*|nere.*|nerde.*|hangi|kim|mi|mu|ve|ile|icin|bir|bu|su|o|da|de|ya|var|yok|ben|biz|alakali|ilgili|yapil.*|yapar.*|yapac.*|ediyor.*|edilir|edecegim|giril.*|giriyor.*|girer.*|girecegim|bulur.*|bakar.*|bakac.*|istiyorum|lazim)$/;

export function aramaKelimeleri(sorgu: string) {
  return kelimeler(sorgu).filter((k) => k.length > 1 && !BOS_KELIME.test(k));
}

// Ekli kelime de bulunsun: "kasayla" → "kasa". Yalnız çekim eki kabul edilir; yoksa "maliyet", "mali müşavir"i getirir.
const CEKIM_EKI = /^(l[ae]r.*|y?[aeiu]|y?l[ae]|[dt][ae](n|ki)?|n?[iu]n|s[iu].*|[iu]m.*|[iu]n.*)$/;

function uyar(aranan: string, metindeki: string): boolean {
  if (metindeki.startsWith(aranan)) return true;
  if (metindeki.length >= 3 && aranan.startsWith(metindeki) && CEKIM_EKI.test(aranan.slice(metindeki.length))) return true;
  // Yumuşama: "stoğa" → "stok".
  const sert = aranan.replace(/g(?=[aiu]\w*$)/, "k");
  return sert !== aranan && uyar(sert, metindeki);
}

export function kilavuzdaAra<A extends Aranan>(ogeler: A[], sorgu: string): Eslesme<A>[] {
  const aranan = aramaKelimeleri(sorgu);
  if (!aranan.length) return [];
  const sonuc = ogeler.map((oge, sira) => {
    const baslik = kelimeler(oge.baslik);
    const etiket = kelimeler(`${oge.alt} ${oge.ara}`);
    const metin = kelimeler(oge.metin);
    const puanlar = aranan.map((a) => {
      const gecer = (liste: string[]) => liste.some((k) => uyar(a, k));
      return gecer(baslik) ? 4 : gecer(etiket) ? 3 : gecer(metin) ? 1 : 0;
    });
    return {
      oge,
      sira,
      puan: puanlar.reduce<number>((t, p) => t + p, 0),
      tam: puanlar.every((p) => p > 0),
      guclu: puanlar.every((p) => p >= 3),
    };
  });
  const tamlar = sonuc.filter((s) => s.tam);
  return (tamlar.length ? tamlar : sonuc.filter((s) => s.puan > 0))
    .sort((a, b) => b.puan - a.puan || a.sira - b.sira)
    .map(({ oge, puan, guclu }) => ({ oge, puan, guclu }));
}
