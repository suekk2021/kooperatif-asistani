import Link from "next/link";
import { redirect } from "next/navigation";
import { AlisFormu } from "@/components/alis/AlisFormu";
import { alisFormVerisi } from "@/lib/alis-form";
import { duzenlemeYetkisiVarMi, mevcutRol } from "@/lib/rol";
import { createClient } from "@/lib/supabase/server";
import { bugunIstanbul } from "@/lib/tarih";

export default async function YeniAlisPage() {
  if (!duzenlemeYetkisiVarMi(await mevcutRol())) redirect("/alis");

  const supabase = await createClient();
  const secenekler = await alisFormVerisi(supabase);

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>Yeni alış</h1>
          <p>Tedarikçiden gelen mal ya da gider faturası — stok, borç ve KDV tek kayıtla işlenir</p>
        </div>
        <div className="ust-araclar">
          <Link href="/alis" className="btn btn-cizgi">
            Alış listesi
          </Link>
        </div>
      </div>
      {secenekler.tedarikciler.length === 0 ? (
        <div className="yapim">
          <h2>Önce tedarikçi kartı açın</h2>
          <p className="soluk">
            Alış faturası bir tedarikçiye kaydedilir. <Link href="/cariler?tur=tedarikci">Cariler → Tedarikçiler</Link> ekranından
            ilk tedarikçiyi ekleyin.
          </p>
        </div>
      ) : (
        <AlisFormu {...secenekler} bugun={bugunIstanbul()} />
      )}
    </>
  );
}
