import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlisFormu } from "@/components/alis/AlisFormu";
import { alisFormVerisi } from "@/lib/alis-form";
import { createClient } from "@/lib/supabase/server";
import { bugunIstanbul } from "@/lib/tarih";
import { iptalEdebilir, islemIzni, oturum } from "@/lib/yetki";
import type { AlisFaturasi, AlisKalemi } from "@/types/database";

type Hareket = { id: number; stok_karti_id: string; kaynak_tur: string; iptal_edilen_hareket: number | null };
const KULLANIM = ["uretim_girdi", "satis", "tuketim", "sayim"];

export default async function AlisDuzenlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: faturaVeri }, { data: kalemVeri }, { data: girisVeri }, secenekler, kim] = await Promise.all([
    supabase.from("alis_faturalari").select("*").eq("id", id).maybeSingle(),
    supabase.from("alis_kalemleri").select("*").eq("fatura_id", id).order("sira"),
    supabase.from("stok_hareketleri").select("id, stok_karti_id").eq("kaynak_tur", "alis").eq("kaynak_id", id).order("id"),
    alisFormVerisi(supabase),
    oturum(),
  ]);
  if (!faturaVeri) notFound();
  const f = faturaVeri as AlisFaturasi;
  if (f.durum !== "kayitli" || !iptalEdebilir(kim, f) || !islemIzni(kim?.rol ?? null, "alis")) redirect(`/alis/${id}`);
  const kalemler = (kalemVeri ?? []) as AlisKalemi[];

  // Bu alıştan sonra kullanılan malzemenin maliyeti o günkü fiyatla yazılmıştır; düzenleme onu değiştirmez.
  const girisler = (girisVeri ?? []) as { id: number; stok_karti_id: string }[];
  let kullanilan: string[] = [];
  if (girisler.length) {
    const { data } = await supabase
      .from("stok_hareketleri")
      .select("id, stok_karti_id, kaynak_tur, iptal_edilen_hareket")
      .in("stok_karti_id", [...new Set(girisler.map((g) => g.stok_karti_id))])
      .in("kaynak_tur", [...KULLANIM, "iptal"])
      .gt("id", girisler[0].id)
      .order("id", { ascending: false })
      .limit(1000);
    const hareketler = (data ?? []) as Hareket[];
    const iptaller = new Set(hareketler.map((h) => h.iptal_edilen_hareket).filter(Boolean));
    const kartlar = new Set(hareketler.filter((h) => h.kaynak_tur !== "iptal" && !iptaller.has(h.id)).map((h) => h.stok_karti_id));
    kullanilan = secenekler.stokKartlari.filter((k) => kartlar.has(k.id)).map((k) => k.ad);
  }

  return (
    <>
      <div className="sayfa-bas">
        <div>
          <h1>Alışı düzenle · {f.belge_no}</h1>
          <p>Değiştirip kaydedin; stok, tedarikçi borcu, ödeme ve muhasebe kaydı yeni haline göre düzelir</p>
        </div>
        <div className="ust-araclar">
          <Link href={`/alis/${id}`} className="btn btn-cizgi">
            Vazgeç
          </Link>
        </div>
      </div>
      {kullanilan.length > 0 && (
        <p className="not" style={{ marginTop: 0, marginBottom: 16 }}>
          Bu alıştan sonra kullanılmış ya da sayılmış malzeme var: <b>{kullanilan.join(", ")}</b>. Düzenleme, daha önce yapılmış
          üretim, satış ve sayımın maliyetini ve miktarını değiştirmez; kaydettikten sonra stok kartındaki miktarı ve ortalama maliyeti kontrol edin.
        </p>
      )}
      <AlisFormu {...secenekler} bugun={bugunIstanbul()} mevcut={{ fatura: f, kalemler }} />
    </>
  );
}
