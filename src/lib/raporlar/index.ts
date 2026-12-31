import type { Istemci } from "./sorgu";
import type { Depo } from "@/types/database";
import type { Donem, Rapor, TarihAraligi } from "./tipler";
import { satisRaporu } from "./satis";
import { alisRaporu } from "./alis";
import { fireRaporu } from "./fire";
import { yaslandirmaRaporu } from "./yaslandirma";
import { mizanRaporu } from "./mizan";
import { kdvRaporu } from "./kdv";
import { giderRaporu } from "./gider";
import { uretimRaporu } from "./uretim";
import { stokRaporu } from "./stok";

export type RaporKodu = "satis" | "alis" | "fire" | "yaslandirma" | "mizan" | "kdv" | "gider" | "uretim" | "stok";

export const RAPORLAR: { kod: RaporKodu; ad: string; aciklama: string; donemli: boolean }[] = [
  { kod: "satis", ad: "Satış ve kârlılık", aciklama: "Ürün ve müşteri bazında ciro, maliyet, kâr", donemli: true },
  { kod: "alis", ad: "Alış", aciklama: "İki tarih arasındaki alışlar; malzeme ve gider ayrı alt toplamlarla", donemli: false },
  { kod: "uretim", ad: "Üretim", aciklama: "İki tarih arasında üretilen ürünler, kg ve koli", donemli: false },
  { kod: "stok", ad: "Stok", aciklama: "Seçilen depolardaki stok miktarları; son ürünlerde kg ve koli", donemli: false },
  { kod: "fire", ad: "Fire ve kaçak", aciklama: "Üretim firesi, parti listesi, sayım farkları", donemli: true },
  { kod: "yaslandirma", ad: "Alacak yaşlandırma", aciklama: "Kim ne kadar borçlu, ne kadar gecikmiş", donemli: false },
  { kod: "gider", ad: "Gider dökümü", aciklama: "730, 760, 770… gider hesaplarının aylık toplamı ve satır satır dökümü", donemli: true },
  { kod: "mizan", ad: "Mizan", aciklama: "Hesap kodlu borç/alacak/bakiye", donemli: true },
  { kod: "kdv", ad: "KDV özeti", aciklama: "Hesaplanan ve indirilecek KDV", donemli: true },
];

/** Ay yerine iki tarih seçilen raporlar. */
export const ARALIKLI: RaporKodu[] = ["alis", "uretim"];

export function raporKodu(r: string | undefined): RaporKodu {
  return RAPORLAR.some((x) => x.kod === r) ? (r as RaporKodu) : "satis";
}

export type RaporSecenekleri = {
  /** Yalnız satış raporu: teslim şubesinin ili (plaka kodu). */
  il?: number | null;
  /** Üretim ve alış raporları (ARALIKLI). */
  aralik: TarihAraligi;
  /** Yalnız stok raporu: seçilebilir depolar ve seçilenler (boş = hepsi). */
  depolar: Depo[];
  depoIdler: number[];
};

export function raporUret(s: Istemci, kod: RaporKodu, d: Donem, bugun: string, o: RaporSecenekleri): Promise<Rapor> {
  switch (kod) {
    case "satis":
      return satisRaporu(s, d, o.il);
    case "alis":
      return alisRaporu(s, o.aralik);
    case "uretim":
      return uretimRaporu(s, o.aralik);
    case "stok":
      return stokRaporu(s, bugun, o.depolar, o.depoIdler);
    case "fire":
      return fireRaporu(s, d);
    case "yaslandirma":
      return yaslandirmaRaporu(s, bugun);
    case "mizan":
      return mizanRaporu(s, d);
    case "kdv":
      return kdvRaporu(s, d);
    case "gider":
      return giderRaporu(s, d);
  }
}
