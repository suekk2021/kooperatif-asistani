import { type NextRequest } from "next/server";
import { DOKUM_ADI, dokumGetir, dokumHesabi, dokumSuz, tarihSuz } from "@/lib/hesap-dokumu";
import { tarihTR } from "@/lib/imece";
import { raporExcel } from "@/lib/raporlar/excel";
import { mevcutRol } from "@/lib/rol";
import { maasGorurMu } from "@/lib/roller";
import { createClient } from "@/lib/supabase/server";
import { bugunIstanbul } from "@/lib/tarih";

// Yetkiyi veritabanı da uygular (hesap_dokumu RLS).
export async function GET(request: NextRequest) {
  if (!maasGorurMu(await mevcutRol())) return new Response("Yetkisiz.", { status: 401 });
  const p = request.nextUrl.searchParams;
  const hesap = dokumHesabi(p.get("hesap"));
  const { satirlar, hata } = await dokumGetir(await createClient(), hesap);
  if (hata) return new Response(hata, { status: 500 });
  const secilen = dokumSuz(satirlar, { bas: tarihSuz(p.get("bas")), son: tarihSuz(p.get("son")), ara: p.get("ara") ?? undefined });

  const dosya = await raporExcel(
    {
      baslik: `Hesap dökümü · ${DOKUM_ADI[hesap]}`,
      donemYazisi: secilen.length ? `${tarihTR(secilen[0].tarih)} – ${tarihTR(secilen[secilen.length - 1].tarih)}` : "kayıt yok",
      notlar: ["Bilgi amaçlı tablodur; muhasebe kaydı değildir."],
      bolumler: [
        {
          baslik: DOKUM_ADI[hesap],
          sutunlar: [
            { ad: "Tarih", tur: "tarih" },
            { ad: "Açıklama", tur: "metin" },
            { ad: "Gelen", tur: "tl" },
            { ad: "Giden", tur: "tl" },
            { ad: "Bakiye", tur: "tl" },
          ],
          satirlar: secilen.map((s) => [s.tarih, s.aciklama, s.gelen || null, s.giden || null, s.bakiye]),
        },
      ],
    },
    "Suluova Üreten Eller Kadın Kooperatifi"
  );
  return new Response(new Uint8Array(dosya), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="IMECE-${hesap}-dokumu-${bugunIstanbul()}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
