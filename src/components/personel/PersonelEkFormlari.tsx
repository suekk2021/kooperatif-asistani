"use client";

import { izinGir, izinHakkiEkle, kisiselBilgiKaydet } from "@/app/actions/personel";
import { FormMesaji } from "@/components/FormMesaji";
import { GUN_TURU_ADI, IZIN_TURLERI } from "@/lib/personel";
import type { PersonelBilgisi } from "@/types/database";
import { useKorunanForm } from "./useKorunanForm";

export function IzinGirFormu({ personelId }: { personelId: string }) {
  const { sonuc, action, bekliyor, anahtar, girdi } = useKorunanForm((fd) => izinGir(personelId, fd));
  return (
    <form action={action} className="kart-ic" key={anahtar}>
      <div className="form-satir">
        <div className="alan">
          <label htmlFor="i_tur">İzin türü *</label>
          <select id="i_tur" name="gun_turu" defaultValue={girdi.gun_turu ?? "yillik_izin"}>
            {IZIN_TURLERI.map((t) => (
              <option key={t} value={t}>
                {GUN_TURU_ADI[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="alan">
          <label htmlFor="i_bas">İlk gün *</label>
          <input id="i_bas" name="bas" type="date" required defaultValue={girdi.bas ?? ""} />
        </div>
        <div className="alan">
          <label htmlFor="i_bit">Son gün (tek günse boş)</label>
          <input id="i_bit" name="bit" type="date" defaultValue={girdi.bit ?? ""} />
        </div>
        <div className="alan">
          <label htmlFor="i_aciklama">Açıklama</label>
          <input id="i_aciklama" name="aciklama" autoComplete="off" defaultValue={girdi.aciklama ?? ""} />
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <button type="submit" className="btn btn-ana" disabled={bekliyor}>
          {bekliyor ? "Kaydediliyor…" : "İzni yaz"}
        </button>
      </div>
      <FormMesaji sonuc={sonuc} />
    </form>
  );
}

export function IzinHakkiFormu({ personelId }: { personelId: string }) {
  const { sonuc, action, bekliyor, anahtar, girdi } = useKorunanForm((fd) => izinHakkiEkle(personelId, fd));
  return (
    <form action={action} className="kart-ic" key={anahtar}>
      <div className="form-satir">
        <div className="alan">
          <label htmlFor="h_tarih">Tarih *</label>
          <input id="h_tarih" name="tarih" type="date" required defaultValue={girdi.tarih ?? ""} />
        </div>
        <div className="alan">
          <label htmlFor="h_gun">Gün *</label>
          <input id="h_gun" name="gun" required inputMode="decimal" placeholder="14" autoComplete="off" defaultValue={girdi.gun ?? ""} />
        </div>
        <div className="alan">
          <label htmlFor="h_aciklama">Açıklama *</label>
          <input
            id="h_aciklama"
            name="aciklama"
            required
            placeholder="örn. Devreden izin, 2027 hakkı"
            autoComplete="off"
            defaultValue={girdi.aciklama ?? ""}
          />
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <button type="submit" className="btn btn-cizgi" disabled={bekliyor}>
          {bekliyor ? "Kaydediliyor…" : "İzin hakkı ekle"}
        </button>
      </div>
      <FormMesaji sonuc={sonuc} />
    </form>
  );
}

export function KisiselBilgiFormu({ personelId, bilgi }: { personelId: string; bilgi: PersonelBilgisi | null }) {
  const { sonuc, action, bekliyor, anahtar, girdi } = useKorunanForm((fd) => kisiselBilgiKaydet(personelId, fd));
  const deger = (alan: Exclude<keyof PersonelBilgisi, "personel_id">) => girdi[alan] ?? bilgi?.[alan] ?? "";
  return (
    <form action={action} className="kart-ic" key={`${anahtar}-${JSON.stringify(bilgi)}`}>
      <div className="form-satir">
        <div className="alan">
          <label htmlFor="b_dogum">Doğum tarihi</label>
          <input id="b_dogum" name="dogum_tarihi" type="date" defaultValue={deger("dogum_tarihi")} />
        </div>
        <div className="alan">
          <label htmlFor="b_telefon">Telefon</label>
          <input id="b_telefon" name="telefon" type="tel" autoComplete="off" defaultValue={deger("telefon")} />
        </div>
        <div className="alan" style={{ flexBasis: 280 }}>
          <label htmlFor="b_adres">Adres</label>
          <input id="b_adres" name="adres" autoComplete="off" defaultValue={deger("adres")} />
        </div>
      </div>
      <div className="form-satir">
        <div className="alan">
          <label htmlFor="b_acil">Acil durumda aranacak kişi</label>
          <input id="b_acil" name="acil_kisi" placeholder="Ad soyad, yakınlığı" autoComplete="off" defaultValue={deger("acil_kisi")} />
        </div>
        <div className="alan">
          <label htmlFor="b_aciltel">Aranacak kişinin telefonu</label>
          <input id="b_aciltel" name="acil_telefon" type="tel" autoComplete="off" defaultValue={deger("acil_telefon")} />
        </div>
      </div>
      <div style={{ marginTop: 12 }}>
        <button type="submit" className="btn btn-ana" disabled={bekliyor}>
          {bekliyor ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
      <FormMesaji sonuc={sonuc} />
    </form>
  );
}
