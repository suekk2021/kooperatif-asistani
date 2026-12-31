import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mevcutRol } from "@/lib/rol";
import { bugunIstanbul } from "@/lib/tarih";
import { aralikCoz, donemCoz } from "@/lib/raporlar/tipler";
import { ARALIKLI, raporKodu, raporUret } from "@/lib/raporlar";
import { stokDepolari } from "@/lib/raporlar/stok";
import { raporExcel } from "@/lib/raporlar/excel";

// Giriş yapan kişinin yetkisiyle okunur (RLS); depo görevlisi raporları görmez.
export async function GET(request: NextRequest) {
  const rol = await mevcutRol();
  if (!rol || rol === "depo") {
    return new Response("Yetkisiz.", { status: 401 });
  }

  const p = request.nextUrl.searchParams;
  const kod = raporKodu(p.get("r") ?? undefined);
  const bugun = bugunIstanbul();
  const donem = donemCoz(p.get("ay") ?? undefined, bugun);

  const supabase = await createClient();
  const il = kod === "satis" ? Number(p.get("il")) || null : null;
  const aralik = aralikCoz(p.get("bas") ?? undefined, p.get("son") ?? undefined, bugun);
  const rapor = await raporUret(supabase, kod, donem, bugun, {
    il: il && il >= 1 && il <= 81 ? il : null,
    aralik,
    depolar: kod === "stok" ? await stokDepolari(supabase) : [],
    depoIdler: p.getAll("depo").map(Number),
  });
  const dosya = await raporExcel(rapor, "Suluova Üreten Eller Kadın Kooperatifi");

  const donemEki = ARALIKLI.includes(kod) ? `${aralik.bas}_${aralik.son}` : kod === "yaslandirma" || kod === "stok" ? bugun : donem.ay;
  const dosyaAdi = `IMECE-${kod}-${donemEki}${il ? `-il${il}` : ""}.xlsx`;
  return new Response(new Uint8Array(dosya), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${dosyaAdi}"`,
      "Cache-Control": "no-store",
    },
  });
}
