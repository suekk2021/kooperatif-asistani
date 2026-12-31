import Link from "next/link";
import { Fragment, isValidElement } from "react";
import { gorurMu, MENU } from "@/components/iskelet/menu";
import { KilavuzArama, type KilavuzKonusu, type KilavuzSayfasi } from "@/components/yardim/KilavuzArama";
import { YazdirDugmesi } from "@/components/YazdirDugmesi";
import { mevcutRol, yoneticiMi } from "@/lib/rol";
import { TEKNIK_DESTEK } from "@/lib/imza";
import { ROLLER, maasGorurMu } from "@/lib/roller";

// ara: başlıkta geçmeyen ama aranabilecek kelimeler. git: aramada konunun yanında çıkan sayfa düğmeleri.
type Bolum = { baslik: string; alt: string; ara: string; git: { yol: string; ad: string }[]; icerik: React.ReactNode };

const B = ({ children }: { children: React.ReactNode }) => <b className="yardim-dugme">{children}</b>;

const T = ({ yol }: { yol: string }) => <span className="yardim-telefon">📱 Telefonda: {yol}</span>;

const BOLUMLER: Bolum[] = [
  {
    baslik: "Satış yaptım",
    alt: "Müşteriye ürün verildi (peşin ya da vadeli)",
    ara: "fatura kesme satış faturası sipariş müşteri ürün teslim peşin vadeli",
    git: [{ yol: "/satis/yeni", ad: "Yeni satış" }, { yol: "/satis", ad: "Satışlar" }],
    icerik: (
      <ol>
        <li>
          Menüden <B>Satış</B> → <B>+ Yeni satış</B>. <T yol="＋ → Satış" />
        </li>
        <li>
          <b>Müşteri</b>yi seçin. Listede yoksa önce müşteriyi açın (aşağıda &quot;Yeni müşteri / tedarikçi&quot;).
        </li>
        <li>
          Ürün adını yazmaya başlayın, listeden seçin (yalnız müşterinin fiyat listesindeki ürünler çıkar). <b>Miktar</b>ı
          yazın, ürünün paketi/kolisi tanımlıysa <b>Birim</b>den seçin: &quot;3 paket&quot; yazarsınız, program kg&apos;ını kendisi
          hesaplar; fatura ve stok her zaman ana birimle (ör. kg) olur.
        </li>
        <li>
          Fiyat yazılmaz: müşterinin <b>fiyat listesinden</b> gelir, KDV oranı stok kartından. İndirim gerekiyorsa{" "}
          <b>İskonto %</b> alanı kullanılır. Müşterinin listesi yoksa ya da ürün listede yoksa satış kaydedilmez.
        </li>
        <li>
          Birden fazla ürün varsa <B>+ Ürün ekle</B>.
        </li>
        <li>
          <b>Ödeme</b>: para hemen alındıysa kasayı / bankayı / POS&apos;u seçin; sonra ödeyecekse <B>Vadeli</B> kalsın.
        </li>
        <li>
          <B>Kaydet</B>.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Fiyat listesi ve paket/koli tanımı",
    alt: "Satıştan önce bir kez yapılır; fiyat değişince güncellenir",
    ara: "fiyat zam birim dönüşümü koli paket kdv",
    git: [{ yol: "/satis/fiyat-listeleri", ad: "Fiyat listeleri" }],
    icerik: (
      <ol>
        <li>
          <B>Satış</B> → <B>Fiyat listeleri</B> → <B>+ Fiyat listesi oluştur</B>. Adını verin (ör. Toptan, Bayi, Perakende).
        </li>
        <li>
          Açılan listede her ürünün <b>ana birim fiyatını (KDV hariç)</b> yazın, <B>Kaydet</B>. Fiyatı boş bırakılan ürün o
          listede yoktur. Listeyi başkan, operasyon, ön muhasebe ve bilgi işlem düzenler.
        </li>
        <li>
          Her müşteri kartında <B>Bilgileri düzenle</B> → <b>Fiyat listesi</b> seçin. Listesi olmayan müşteriye satış yapılamaz.
        </li>
        <li>
          Paket / koli: ürünün stok kartında <b>Birim dönüşümleri</b> bölümünde ekleyin (ör. Mantı, ana birim kg: 1 paket = 0,410
          kg, 1 koli = 4,920 kg). Ana birimi adet olan üründe karşılık adet olarak yazılır.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Müşteriden para geldi",
    alt: "Vadeli satışın parası sonradan ödendi",
    ara: "kasa banka pos tahsilat para girişi gelir alacak havale eft nakit dekont makbuz",
    git: [{ yol: "/kasa?islem=tahsilat", ad: "Tahsilat gir" }],
    icerik: (
      <ol>
        <li>
          Menüden <B>Kasa ve Banka</B> → <B>+ Tahsilat</B>. <T yol="＋ → Tahsilat" />
        </li>
        <li>
          <b>Para nereye girdi?</b> (kasa, banka, POS) · <b>Kimden?</b> (müşteri) · <b>Tutar</b>.
        </li>
        <li>
          Dekont / makbuz numarası varsa <b>Belge no</b>ya yazın. <B>Kaydet</B>.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Mal / malzeme aldım, fatura geldi",
    alt: "Tedarikçiden alış (un, ambalaj…) ya da gider (elektrik, kira…)",
    ara: "alış faturası düzenle düzelt değiştir miktar fiyat gider masraf elektrik su kira kargo yemek yemekhane bakım onarım hammadde ambalaj etiket fiş",
    git: [{ yol: "/alis/yeni", ad: "Yeni alış / gider" }, { yol: "/alis", ad: "Alışlar" }],
    icerik: (
      <ol>
        <li>
          Menüden <B>Alış</B> → <B>+ Yeni alış</B>. <T yol="＋ → Alış" />
        </li>
        <li>
          <b>Tedarikçi</b>yi seçin, <b>Fatura no</b> yazın (zorunlu), fatura tarihini kontrol edin.
        </li>
        <li>
          Depoya giren her şey için <B>Malzeme / ürün</B>: adını listeden seçin, miktar ve birim fiyat (KDV hariç) girin.
        </li>
        <li>
          Depoya girmeyen masraflar (elektrik, kira, tamir, demirbaş) için <B>+ Gider ekle</B> → <b>Gider hesabı</b>nı seçin.
        </li>
        <li>
          <b>Ödeme şekli</b>: hemen ödendiyse hesabı seçin, sonra ödenecekse <B>Vadeli</B>. <B>Kaydet</B>.
        </li>
        <li>
          Miktarı ya da fiyatı yanlış girdiyseniz faturayı açın → <B>Düzenle</B> → düzeltin → <B>Değişiklikleri kaydet</B>. İptal etmeniz gerekmez.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Tedarikçiye ödeme yaptım",
    alt: "Vadeli alınan malın parası ödendi",
    ara: "kasa banka para çıkışı ödeme borç havale eft nakit dekont",
    git: [{ yol: "/kasa?islem=odeme", ad: "Ödeme gir" }],
    icerik: (
      <ol>
        <li>
          <B>Kasa ve Banka</B> → <B>Ödeme</B>. <T yol="＋ → Ödeme" />
        </li>
        <li>
          <b>Para nereden çıktı?</b> · <b>Kime?</b> (tedarikçi) · <b>Tutar</b> · <B>Kaydet</B>.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Hesaplar arası para geçti",
    alt: "POS parası bankaya geçti, kasadan bankaya yatırıldı, kredi kartı borcu ödendi",
    ara: "kasa banka pos virman para transferi komisyon kredi kartı yatırma çekme",
    git: [{ yol: "/kasa?islem=virman", ad: "Virman gir" }],
    icerik: (
      <ol>
        <li>
          <B>Kasa ve Banka</B> → <B>Virman</B>. <T yol="＋ → Virman" />
        </li>
        <li>
          <b>Kaynak hesap</b> (paranın çıktığı) · <b>Hedef hesap</b> (girdiği) · <b>Tutar</b>.
        </li>
        <li>
          POS&apos;tan bankaya geçerken banka komisyon kestiyse <b>Komisyon (₺)</b> alanına yazın. <B>Kaydet</B>.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Üretime malzeme verdim",
    alt: "Hammadde deposundan Üretim deposuna transfer",
    ara: "depo transferi hammadde etiket ambalaj stok",
    git: [{ yol: "/stok/transfer", ad: "Depo transferi" }],
    icerik: (
      <>
        <p>
          Üç depo var: alınan her şey <b>Hammadde depo</b>ya girer; üretimde reçete malzemeleri yalnız <b>Üretim depo</b>dan
          düşer; biten ürün <b>Mamül depo</b>ya girer ve satış oradan çıkar. Bu yüzden üretime verilen malzeme önce transferle
          Üretim deposuna geçirilir.
        </p>
        <ol>
          <li>
            <B>Stok</B> → <B>Depo transferi</B>. <T yol="＋ → Depo transferi" />
          </li>
          <li>
            <b>Çıkış deposu</b> Hammadde, <b>Giriş deposu</b> Üretim (hazır seçili gelir). Malzemeyi listeden seçin, miktarı yazın;{" "}
            <B>+ Malzeme</B> ile satır ekleyin.
          </li>
          <li>
            <B>Transferi kaydet</B>. Malın değeri değişmez, yalnız yeri değişir.
          </li>
        </ol>
        <p className="soluk">
          Çıkış deposunda yeterli mal yoksa da kaydedilir, o depo eksiye düşer ve listede kırmızı görünür; bu genelde eksik
          girilmiş bir alışı ya da sayımı gösterir.
        </p>
      </>
    ),
  },
  {
    baslik: "Müşteri şubeleri (teslim yerleri)",
    alt: "Migros gibi çok şubeli müşteriler",
    ara: "şube adres il migros market cari",
    git: [{ yol: "/cariler", ad: "Cariler" }],
    icerik: (
      <>
        <p>
          Her satış bir <b>teslim şubesine</b> yapılır. Şube, müşteri kartında <B>Şubeler / teslim yerleri</B> bölümünden ya da satış
          girerken <B>+ Yeni şube ekle</B> ile açılır. Üç alan zorunludur: <b>kısa tanım</b> (kod, ör. AMS-MERKEZ), <b>açık tanım</b>{" "}
          (adres) ve <b>il</b> (listeden seçilir, elle yazılmaz).
        </p>
        <ol>
          <li>Müşterinin tek şubesi varsa satışta kendiliğinden seçili gelir; birden fazlaysa seçmek gerekir.</li>
          <li>Kullanılmayan şube silinmez, kartta &quot;Açık&quot; işareti kaldırılarak kapatılır; eski satışlarda görünmeye devam eder.</li>
          <li>
            <B>Satış</B> listesinde ve <B>Raporlar</B> → Satış ve kârlılık ekranında teslim iline göre süzebilirsiniz; raporda il ve şube
            bazında toplamlar vardır.
          </li>
        </ol>
      </>
    ),
  },
  {
    baslik: "Ofisten satış, misafire ikram",
    alt: "Satış deposu, gider deposu ve tüketim kaydı",
    ara: "tüketim temsil ağırlama ofis yemek depo açma numune",
    git: [{ yol: "/stok/tuketim", ad: "Tüketim" }, { yol: "/stok/depolar", ad: "Depolar" }],
    icerik: (
      <>
        <p>
          Ana depolar dışında yönetim <B>Stok</B> → <B>Depolar</B> ekranından <b>satış deposu</b> (ör. Ofis) ya da{" "}
          <b>gider deposu</b> (ör. Yemek) açabilir. Ürün bu depolara Mamül&apos;den <B>Depo transferi</B> ile verilir.
        </p>
        <ol>
          <li>
            <b>Ofisten satış:</b> <B>Yeni satış</B> ekranında <b>Hangi depodan</b> kısmında Ofis seçilir; ürün Ofis deposundan
            düşer. İadesi de Ofis deposuna döner.
          </li>
          <li>
            <b>İkram / temsil ağırlama:</b> <B>Stok</B> → <B>Tüketim</B>. <T yol="＋ → Tüketim" /> Depo (Yemek), ürün ve miktarı
            girin; ürün maliyet bedeliyle stoktan düşer ve <b>770 Genel Yönetim Giderleri</b>ne yazılır.
          </li>
        </ol>
        <p className="soluk">Yanlış girilen tüketim iptal edilirse ürün depoya döner, gider kaydı geri alınır.</p>
      </>
    ),
  },
  {
    baslik: "Üretim yaptık",
    alt: "Bir parti (ör. su böreği) hazırlandı — telefondan da girilebilir",
    ara: "parti reçete tartım skt son kullanma tarihi raf ömrü fire bozuk",
    git: [{ yol: "/uretim", ad: "Üretim" }, { yol: "/uretim/receteler", ad: "Reçeteler" }],
    icerik: (
      <ol>
        <li>
          <b>Kısa yol (tartım yok):</b> Menüden <B>Üretim</B> → <b>Üretim gir</b> kutusunda <b>Ne üretildi?</b> seçin,{" "}
          <b>Üretilen</b> miktarı (varsa <b>Bozuk / atılan</b>) yazın → <B>✓ Üretimi kaydet</B>. Malzemeler reçetedeki orana
          göre (üretilen + bozuk) Üretim deposundan düşer, ürün Mamül deposuna girer. Ürünün reçetesi yoksa listede “reçete
          yok” yazar; önce <b>Reçeteler</b>den ekleyin. <T yol="＋ → Üretim" />
        </li>
        <li>
          <b>Üretim tarihi ve SKT:</b> <b>Üretim tarihi</b> bugün gelir; dün üretilen bir şeyi bugün giriyorsanız değiştirin
          (ileri tarih olmaz; stok ve muhasebe kaydı bu tarihle düşer). <b>Son kullanma tarihi</b> üretim tarihine ürün
          kartındaki <b>Raf ömrü (gün)</b> eklenerek kendiliğinden yazılır; isterseniz elle değiştirin. Kartta raf ömrü
          yoksa 6 ay varsayılır: <B>Stok</B> → ürün kartı → <b>Raf ömrü (gün)</b> alanını doldurun (ör. 180).
        </li>
        <li>
          <b>Tartarak girmek isterseniz:</b> <b>Malzemeleri tartarak girmek istiyorum</b> → ürünü seçin →{" "}
          <B>▶ Partiyi başlat</B>.
        </li>
        <li>
          Kullanılan her malzemeyi tartıp yazın: <b>Malzeme</b> + <b>Tartılan</b> → <B>+ Ekle</B>. Yanlış girdiyseniz satırdaki{" "}
          <B>Sil</B>.
        </li>
        <li>
          İş bitince: <b>Paketlenen</b> miktar, varsa <b>Bozuk / atılan</b> miktar ve nedeni, <b>Son kullanma tarihi</b> →{" "}
          <B>■ Partiyi bitir</B>. Tartım girildiyse yalnız tartılanlar düşer; hiç girilmediyse reçeteden hesaplanır.
        </li>
        <li>
          Parti bitirilmeden ürün stoğa girmez. Gün sonunda açık parti bırakmayın. Malzemeler Üretim deposundan düşer, ürün
          Mamül deposuna girer.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Kim ne kadar üretti? (kişi üretimi)",
    alt: "Operasyon → Kişi Üretimi",
    ara: "personel günlük üretim verim performans ortalama hedef şef şube merkez haftalık aylık",
    git: [{ yol: "/uretim/kisiler", ad: "Kişi Üretimi" }],
    icerik: (
      <>
        <ol>
          <li>
            Menüden <B>Kişi Üretimi</B>&apos;ne girin. Üstten <b>günü</b> ve <b>Merkez / Şube</b>yi seçin.
          </li>
          <li>
            Kişinin adına dokunun. Yaptığı <b>ürünü</b>, <b>miktarı</b> (kg, adet ya da tepsi) ve <b>kaç saatte</b> yaptığını yazın. Saati bilmiyorsanız boş
            bırakın.
          </li>
          <li>
            Aynı gün başka ürün de yaptıysa <B>+ Başka ürün de yaptı</B> deyin, sonra <B>Kaydet</B>.
          </li>
          <li>
            Başka yerden desteğe gelen varsa sayfanın altındaki listeden seçin; o gün çalıştığı yere yazılır.
          </li>
          <li>
            <b>Hedef ve sonuç</b> sekmesinde <b>günlük hedef</b> yazın; isterseniz aynı hedefi cumartesiye ya da ay sonuna
            kadar tek seferde yazdırın. Eksik personel olan günü seçip düşürün. Haftalık ve aylık hedef günlerin toplamıdır; program tutup tutmadığını gösterir. <b>Rapor</b> sekmesi gün, hafta ya da
            ay olarak kim ne kadar yapmış gösterir; hafta ve ayda <b>her günün miktarı</b> ve <b>günlük ortalama</b> da çıkar (toplam ÷ kayıt girilen gün sayısı).
          </li>
        </ol>
        <p className="not">
          Yalnız takip içindir: maaşı etkilemez, stoğa da eklemez. Stoğa giriş için yine <b>Üretim</b> sayfasını kullanın. Üretim sorumlusu yalnız kendi
          yerini görür; kimin gireceğini yönetim aynı sayfanın altından seçer.
        </p>
      </>
    ),
  },
  {
    baslik: "Müşteri malı geri getirdi / tedarikçiye mal geri verdim",
    alt: "İade",
    ara: "iade faturası bozuk imha satış alış",
    git: [{ yol: "/satis", ad: "Satışlar" }, { yol: "/alis", ad: "Alışlar" }],
    icerik: (
      <ol>
        <li>
          İadenin ait olduğu faturayı açın (<B>Satış</B> ya da <B>Alış</B> listesinden).
        </li>
        <li>
          <B>↩ Müşteriden iade al</B> ya da <B>↩ Tedarikçiye iade et</B>.
        </li>
        <li>
          Geri gelen miktarı yazın. Müşteri iadesinde: ürün satılabilir durumdaysa <B>Sağlam · stoğa al</B>, değilse{" "}
          <B>Bozuk · imha</B>.
        </li>
        <li>
          Para geri verildiyse hesabı seçin; verilmediyse <B>Yok · borcundan düş</B>. <B>İadeyi kaydet</B>.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Yeni müşteri / tedarikçi, yeni ürün / malzeme",
    alt: "Listede olmayan bir kişi, firma ya da kalem",
    ara: "cari firma kart açma stok kartı hammadde ambalaj",
    git: [{ yol: "/cariler", ad: "Cariler" }, { yol: "/stok", ad: "Stok" }],
    icerik: (
      <>
        <p>
          <b>Müşteri / tedarikçi:</b> <B>Cariler</B> → üstten <B>Müşteriler</B> ya da <B>Tedarikçiler</B> →{" "}
          <B>+ Yeni müşteri</B> / <B>+ Yeni tedarikçi</B>. Ünvan yeterli; müşteriye genelde kaç gün vade verildiyse{" "}
          <b>Vade (gün)</b> alanına yazın.
        </p>
        <p>
          <b>Ürün / malzeme:</b> <B>Stok</B> → <B>+ Yeni stok kartı</B>. <b>Tür</b> önemli: un, peynir = Hammadde; kutu,
          poşet = Ambalaj; kendi ürettiğimiz = Ürün (mamul); alıp aynen sattığımız = Ticari mal. <B>Kartı aç</B>.
        </p>
        <p className="soluk">Aynı şeyi iki kez açmamak için önce listede arayın.</p>
      </>
    ),
  },
  {
    baslik: "Depo sayımı",
    alt: "Ay sonunda ya da şüphe olunca",
    ara: "stok sayım fark noksan eksik fazla envanter",
    git: [{ yol: "/stok/sayim", ad: "Sayım yap" }],
    icerik: (
      <ol>
        <li>
          <B>Stok</B> → <B>Sayım yap</B>. <T yol="＋ → Sayım" />
        </li>
        <li>
          <b>Sayılan depo</b>yu seçin (her depo ayrı sayılır). Rafta gerçekten olan miktarı <b>Sayılan</b> sütununa yazın (
          <b>Sistemde</b> sütunu programın o depoda beklediği miktardır).
        </li>
        <li>
          <B>Sayımı kaydet</B>. Fark, fire/kaçak raporunda görünür.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Yanlış girdim — iptal",
    alt: "Kayıt silinmez, ters kayıtla iptal edilir",
    ara: "silme düzeltme hata geri alma sil düzelt",
    git: [],
    icerik: (
      <>
        <p>
          <b>Alış faturasında</b> iptal gerekmez: faturayı açın → <B>Düzenle</B> → düzeltip kaydedin. Diğer kayıtlarda:
        </p>
        <ol>
          <li>Yanlış kaydı açın (satış, parti, kasa hareketi…).</li>
          <li>
            <B>İptal et</B> → nedenini yazın → onaylayın. Sonra doğrusunu yeniden girin.
          </li>
        </ol>
        <p className="not">
          Kendi girdiğiniz kaydı <b>aynı gün</b> iptal edebilirsiniz; alış düzenlemede de kural aynıdır. Daha eski kayıtlar ve başkasının kayıtları için kooperatif yönetimine (Başkan ya da Operasyon yöneticisi)
          söyleyin. İadesi olan bir fatura iptal edilemez, düzenlenemez; önce iade iptal edilir.
        </p>
      </>
    ),
  },
  {
    baslik: "Telegram'dan",
    alt: "Kooperatifin Telegram botu",
    ara: "bot mesaj bildirim sesli",
    git: [],
    icerik: (
      <ul>
        <li>
          <b>&quot;özet&quot;</b> yazın: genel durum ve yaklaşan hatırlatıcılar gelir.
        </li>
        <li>
          Yazarak ya da sesli mesajla hatırlatıcı kurun: <i>&quot;15 Aralık&apos;ta SGK ödemesini hatırlat&quot;</i>. Hatırlatma
          size gelir.
        </li>
        <li>
          Not bırakın ve kime gideceğini söyleyin: <i>&quot;yarın sayım var, depocu arkadaşlar erken gelsin&quot;</i> ya da{" "}
          <i>&quot;Fatih Bey&apos;e not: ...&quot;</i>. Bot kime gittiğini size yazar; not <b>Notlar</b> sayfasında da görünür.
        </li>
        <li>
          <b>Fotoğraf, video ya da dosya</b> da gönderebilirsiniz (en fazla 20 MB). Açıklamasına kime gideceğini yazarsanız o
          kişilere iletilir; hepsi <b>Notlar</b> sayfasına kaydolur. Telegram&apos;dan fatura ya da fiş kaydı yapılmaz; onlar web
          panelinden girilir.
        </li>
        <li>Bot sizi tanımıyorsa size bir numara söyler; o numarayı teknik desteğe iletin.</li>
      </ul>
    ),
  },
  {
    baslik: "İskontolu satış ya da alış",
    alt: "Müşteriye ya da tedarikçiden gelen indirim",
    ara: "indirim iskonto yüzde",
    git: [{ yol: "/satis/yeni", ad: "Yeni satış" }, { yol: "/alis/yeni", ad: "Yeni alış" }],
    icerik: (
      <>
        <ol>
          <li>
            Satış (ya da Alış) formunda ürün satırındaki <b>İskonto %</b> alanına yüzdeyi yazın; yalnızca o satır indirilir.
          </li>
          <li>
            Faturanın tamamına indirim varsa <b>Genel iskonto %</b> alanına yazın; satır iskontosundan sonra uygulanır.
          </li>
          <li>Formun altında brüt tutar ve iskonto görünür; KDV indirimli tutar üzerinden hesaplanır.</li>
        </ol>
        <p className="not">
          İndirimli fiyatı fiyat alanına yazmayın; yüzdeyi iskonto alanına yazın ki program iskontoyu ayrı izleyebilsin. Alışta iskonto ürünün maliyetini düşürür.
          Telefonda bu alanlar <B>Daha fazla</B> altındadır.
        </p>
      </>
    ),
  },
  {
    baslik: "Ana Panel'i okumak",
    alt: "Güne başlarken bir bakın",
    ara: "ana sayfa nakit alacak borç özet uyarı",
    git: [{ yol: "/panel", ad: "Ana Panel" }],
    icerik: (
      <ul>
        <li>
          <b>Nakit:</b> kasa, banka ve POS&apos;taki paranın toplamı.
        </li>
        <li>
          <b>Alacak (müşterilerden):</b> müşterilerin bize toplam borcu; altında vadesi geçmiş kısmı yazar.
        </li>
        <li>
          <b>Borç:</b> tedarikçilere ve şirket kredi kartına olan borç.
        </li>
        <li>
          <b>Bu ay net satış (KDV hariç):</b> iadeler düşülmüş satış; geçen ayın aynı gününe göre artış ya da azalış gösterilir.
        </li>
        <li>
          <b>Bu ay üretim:</b> parti sayısı ve ortalama fire.
        </li>
        <li>
          <b>Dikkat edilecekler:</b> vadesi geçen alacaklar, son kullanma tarihi 30 gün içinde dolacak ürünler, eksiye düşen stok, dünden kalan açık parti ve
          vadesi yaklaşan çek/senetler. Bu kutu boşsa acil bir şey yok demektir.
        </li>
        <li>
          Altta <b>Yaklaşan hatırlatıcılar</b> var. Kuruluş bitene kadar <b>Kurulum adımları</b> kutusu da görünür.
        </li>
        <li>Depo görevlisi para kartlarını görmez.</li>
      </ul>
    ),
  },
  {
    baslik: "Raporlar ve Excel'e aktarma",
    alt: "Muhasebe → Raporlar",
    ara: "rapor mizan kdv kâr gider dökümü alış raporu dönem içi alışlar malzeme üretim raporu stok raporu yaşlandırma indir",
    git: [{ yol: "/raporlar", ad: "Raporlar" }],
    icerik: (
      <>
        <ol>
          <li>
            Üstteki sekmelerden raporu seçin: <b>Satış ve kârlılık</b> (ürün ve müşteri bazında ciro, maliyet, kâr), <b>Fire ve kaçak</b> (üretim firesi, sayım
            farkları), <b>Alacak yaşlandırma</b> (kim ne kadar borçlu, ne kadar gecikmiş), <b>Mizan</b> (hesap kodlu borç/alacak/bakiye), <b>KDV özeti</b>.
          </li>
          <li>
            Aylık raporlarda sağ üstten ayı seçip <B>Göster</B>&apos;e basın. Alacak yaşlandırma her zaman bugünkü durumu gösterir.
            <b> Üretim</b> ve <b>Alış</b> raporlarında iki tarih, <b>Stok</b> raporunda depoları seçersiniz. Koli sütunu için ürünün stok kartında{" "}
            <b>Birim dönüşümleri</b> bölümüne koli karşılığı girilmiş olmalı.
          </li>
          <li>
            <B>Excel indir</B> ile raporu dosya olarak alın; her bölüm ayrı sayfa olur. Mali müşavire ya da arşive göndermek için kullanılır.
          </li>
        </ol>
        <p className="not">
          KDV özeti beyanname değildir, kontrol içindir. Raporları depo görevlisi göremez; muhasebeci ve izleyici görür, indirir.
        </p>
      </>
    ),
  },
  {
    baslik: "Çek / senet",
    alt: "Kooperatif kullanırsa — Finans → Çek / Senet",
    ara: "evrak portföy ciro tahsil karşılıksız vade",
    git: [{ yol: "/cek-senet", ad: "Çek / Senet" }],
    icerik: (
      <ol>
        <li>
          Sayfanın üstündeki formda <B>Müşteriden aldık</B> ya da <B>Tedarikçiye verdik</B>, sonra <B>Çek</B> ya da <B>Senet</B> seçin; cari, <b>Tutar</b>, <b>Vade</b> ve
          tarihi yazıp <B>Kaydet</B> deyin.
        </li>
        <li>
          Sekmeler: <b>Portföy (alınan)</b>, <b>Ödenecek (verilen)</b>, <b>Kapananlar</b>.
        </li>
        <li>
          Evrakı açıp işlem yapın: <B>Tahsil et</B> (paranın girdiği hesabı seçin), <B>Tedarikçiye ciro et</B>, <B>Karşılıksız / protestolu</B>, verilen evrak için{" "}
          <B>Ödendi olarak işle</B>.
        </li>
        <li>
          Yanlış işlem yaptıysanız yalnızca <b>son işlem</b> <B>Bu işlemi geri al</B> ile geri alınır.
        </li>
        <li>Vadesi 7 gün içinde gelen ya da geçen evraklar Ana Panel&apos;de uyarı olarak çıkar.</li>
      </ol>
    ),
  },
  {
    baslik: "Hatırlatıcılar ve notlar",
    alt: "Genel → Hatırlatıcılar / Notlar",
    ara: "hatırlatma not bildirim görev",
    git: [{ yol: "/hatirlaticilar", ad: "Hatırlatıcılar" }, { yol: "/notlar", ad: "Notlar" }],
    icerik: (
      <ul>
        <li>
          <b>Hatırlatıcı:</b> <b>Yeni Hatırlatıcı</b> kutusuna başlığı ve tarihi yazın, <b>Kime</b> alanından <b>Herkes</b>, bir iş grubu (ör. Depo / üretim) ya da tek tek kişileri seçin; birden fazlası seçilebilir (boş bırakırsanız size gelir), <B>Ekle</B>.
          Günü gelince kişiye Telegram&apos;dan haber gider.
        </li>
        <li>İşi yaptıysanız hatırlatıcıdaki kutuyu işaretleyin; işaretlenmeyen hatırlatma tekrar gönderilebilir.</li>
        <li>
          <b>Notlar:</b> &quot;Bir not bırak…&quot; kutusuna yazın, isterseniz <b>Kime</b> alanından kişi, iş grubu ya da Herkes seçin (seçilenlere Telegram bildirimi gider; kişi seçtiğiniz not yalnız size ve seçtiklerinize görünür, kimseyi seçmezseniz genel not olur ve herkes görür), sonra <B>Not Ekle</B>&apos;ye basın ya da Telegram&apos;dan yazın.
        </li>
      </ul>
    ),
  },
];

const YONETICI_BOLUMLERI: Bolum[] = [
  {
    baslik: "Yeni kişi ekleme ve roller",
    alt: "Ayarlar → Kişiler ve yetkiler",
    ara: "kullanıcı yetki rol giriş hesabı",
    git: [{ yol: "/ayarlar", ad: "Ayarlar" }],
    icerik: (
      <>
        <ol>
          <li>
            Bilgisayarda soldaki menünün altından, telefonda <B>Menü</B>&apos;den <B>Ayarlar</B>&apos;a girin; <b>Kişiler ve yetkiler</b> bölümünde <b>Yeni kişi ekle</b>&apos;yi
            bulun.
          </li>
          <li>
            <b>Ad soyad</b>, <b>E-posta (giriş adı)</b>, <b>Geçici şifre</b> (en az 6 karakter), <b>Rol</b> ve <b>Görev</b>&apos;i yazıp <B>Kişiyi ekle</B> deyin.
          </li>
          <li>Geçici şifreyi kişiye siz iletirsiniz; ilk girişte Hesabım&apos;dan değiştirmesini söyleyin.</li>
          <li>
            Telegram bildirimi için: kişi Telegram&apos;da kooperatif botuna bir mesaj yazar, bot ona numarasını söyler; siz kişinin satırındaki <b>Telegram numarası</b>{" "}
            alanına yazıp kaydedin.
          </li>
        </ol>
        <p>
          <b>Roller:</b>
        </p>
        <ul>
          {ROLLER.filter((r) => r.deger !== "destek").map((r) => (
            <li key={r.deger}>
              <b>{r.ad}:</b> {r.aciklama}
            </li>
          ))}
        </ul>
      </>
    ),
  },
  {
    baslik: "Şifresini unutan biri",
    alt: "Ayarlar → Kişiler ve yetkiler → Şifreyi sıfırla",
    ara: "parola şifre sıfırlama giriş",
    git: [{ yol: "/ayarlar", ad: "Ayarlar" }],
    icerik: (
      <>
        <ol>
          <li>
            <b>Kişiler ve yetkiler</b> listesinde kişinin satırındaki <B>Şifreyi sıfırla</B> düğmesine basın.
          </li>
          <li>
            Açılan alana kişiye ileteceğiniz <b>yeni geçici şifreyi</b> yazın (en az 6 karakter) ve <B>Şifreyi sıfırla</B>&apos;ya basın.
          </li>
          <li>Şifreyi kişiye siz iletin; girişten sonra <b>Hesabım</b> sayfasından kendi şifresini koymasını söyleyin.</li>
        </ol>
        <p className="not">
          Her sıfırlama <b>İşlem Geçmişi</b>&apos;ne &quot;Şifre sıfırlama&quot; olarak yazılır; şifrenin kendisi hiçbir yere kaydedilmez. Kural: Başkanın şifresini Başkan ya da teknik destek, teknik desteğin şifresini yalnızca teknik destek sıfırlar.
          Kendi şifrenizi Hesabım&apos;dan değiştirin.
        </p>
      </>
    ),
  },
  {
    baslik: "İşlem geçmişi: kim ne yaptı?",
    alt: "Muhasebe → İşlem Geçmişi",
    ara: "kayıt değişiklik kim girdi denetim",
    git: [{ yol: "/islem-gecmisi", ad: "İşlem Geçmişi" }],
    icerik: (
      <p>
        Programda kimin, ne zaman, hangi kaydı eklediğini, değiştirdiğini ya da iptal ettiğini gösterir. <b>Kişi</b>, <b>Kayıt türü</b> ve tarih aralığıyla
        süzebilirsiniz; değişen alanlarda eski ve yeni değer yan yana görünür. Kullanıcı ekleme/silme, rol-görev-Telegram değişikliği, şifre sıfırlama ve Ayarlar değişiklikleri de burada görünür; teknik destek hesabıyla yapılanlar kişisel ad yerine &quot;Teknik destek&quot; olarak yazılır (şifre ve anahtarların kendisi yazılmaz). Liste değiştirilemez. Başkan, Operasyon yöneticisi, teknik destek ve muhasebeci görür.
      </p>
    ),
  },
];

// Yalnız maaş yetkilisi görür (Başkan, Operasyon yöneticisi, ön muhasebe, bilgi işlem) — veritabanındaki maas_gorur() ile aynı.
const MAAS_BOLUMLERI: Bolum[] = [
  {
    baslik: "Hesap Dökümü: banka ve kasa tablosu",
    alt: "Finans → Hesap Dökümü",
    ara: "banka kasa ekstre gelen giden bakiye tablo",
    git: [{ yol: "/hesap-dokumu", ad: "Hesap Dökümü" }],
    icerik: (
      <>
        <ol>
          <li>
            Menüden <B>Hesap Dökümü</B>&apos;ne girin, üstten <b>Banka</b> ya da <b>Kasa</b>yı seçin.
          </li>
          <li>
            Tarihi, açıklamayı ve tutarı yazın: giren para <b>Gelen</b>, çıkan para <b>Giden</b> kutusuna. <B>Satırı ekle</B>; bakiyeyi program hesaplar.
          </li>
          <li>
            Yanlış satırda <b>Düzelt</b>&apos;e basın; oradan silebilirsiniz de. Açıklamada arayabilir, tarih seçebilir, <b>Excel indir</b>ebilirsiniz.
          </li>
        </ol>
        <p className="not">
          Bu tablo yalnız bilgi içindir: muhasebeye ve raporlara işlenmez, <b>Kasa ve Banka</b> sayfasındaki bakiyeleri değiştirmez. Tahsilat ve ödemeleri
          yine oradan girin.
        </p>
      </>
    ),
  },
  {
    baslik: "Yeni personel başladı",
    alt: "Finans → Personel ve Puantaj → Yeni personel",
    ara: "işçi çalışan işe giriş ünvan merkez şube",
    git: [{ yol: "/personel", ad: "Personel" }],
    icerik: (
      <>
        <ol>
          <li>
            Menüden <B>Personel ve Puantaj</B>&apos;a girin. Üstteki <b>Yeni personel</b> kutusuna <b>ad soyad</b> yazın.
          </li>
          <li>
            <b>Durum</b>: işe başladıysa <b>Çalışıyor</b>; evrakı henüz teslim edilmediyse <b>Girişi bekliyor</b>.
          </li>
          <li>
            <b>İşe başlama</b> tarihini, <b>Ücret tipi</b>ni (aylık, günlük ya da saatlik; kooperatifte hepsi <b>Aylık</b>) ve <b>Ücret</b>i girin. Yol parası alıyorsa{" "}
            <b>Günlük yol parası</b>nı yazın, almıyorsa boş bırakın.
          </li>
          <li>
            Varsa <b>Ünvan</b>ı yazın, <b>Çalıştığı yer</b>i (Merkez / Şube) seçin; kişi üretim listesinde o yerde çıkar.
          </li>
          <li>
            <B>Personeli ekle</B>.
          </li>
        </ol>
        <p className="not">
          Ücret ve yol parası işe başlama tarihinden geçerli olur. Evrak gelince kişinin kartından durumu <b>Çalışıyor</b> yapın.
        </p>
      </>
    ),
  },
  {
    baslik: "Ücret değişti (zam, deneme süresi, saatliden günlüğe)",
    alt: "Personel → kişinin adı → Ücret geçmişi",
    ara: "maaş ücret artışı",
    git: [{ yol: "/personel", ad: "Personel" }],
    icerik: (
      <>
        <ol>
          <li>Listede kişinin adına tıklayın.</li>
          <li>
            <b>Ücret geçmişi</b> bölümünde yeni ücretin <b>geçerli olduğu tarihi</b>, tipini ve tutarını yazın; açıklamaya
            &quot;Zam&quot; gibi bir not düşün. <B>Yeni ücreti ekle</B>.
          </li>
        </ol>
        <p className="not">
          Eski ücreti düzeltmeyin, yenisini ekleyin: o tarihten önceki günler eski ücretle, sonrakiler yeni ücretle hesaplanır. Deneme
          süresinde yarım ücret de böyle girilir: başlangıç tarihiyle yarım ücret, tam ücrete geçtiği tarihle tam ücret.
        </p>
      </>
    ),
  },
  {
    baslik: "Yol parası, sigorta parası",
    alt: "Personel → kişinin adı → Ek ödemeler",
    ara: "maaş ek ödeme yemek prim",
    git: [{ yol: "/personel", ad: "Personel" }],
    icerik: (
      <>
        <ol>
          <li>
            Kişinin kartında <b>Ek ödemeler</b> bölümünde ödemenin adını seçin ya da yazın (Yol parası, Sigorta parası…).
          </li>
          <li>
            <b>Nasıl</b>: <b>Geldiği her gün</b> (puantajda çalıştığı her gün için bir kez eklenir; fazla mesaili gün de bir sayılır)
            ya da <b>Ayda bir</b>.
          </li>
          <li>
            Tutarı ve başlangıç tarihini girip <B>Ek ödemeyi ekle</B>.
          </li>
        </ol>
        <p className="not">Ödeme kalkarsa silmeyin; satırdaki tarih kutusuna bitiş tarihini girip <b>Bitir</b>&apos;e basın.</p>
      </>
    ),
  },
  {
    baslik: "İzin yazma ve kalan yıllık izin",
    alt: "Personel → kişinin adı → İzinler",
    ara: "mazeret raporlu ücretsiz tatil",
    git: [{ yol: "/personel", ad: "Personel" }],
    icerik: (
      <>
        <ol>
          <li>
            Bir kereye mahsus: <b>Yıllık izin hakkı</b> bölümüne bugün elde kalan izni gün olarak yazın, açıklamaya &quot;Devreden
            izin&quot; deyin. Sonra her yıl hak kazandıkça yeni satır ekleyin.
          </li>
          <li>
            İzin kullanılınca türünü (yıllık, mazeret, ücretsiz, raporlu), ilk ve son günü seçip <B>İzni yaz</B>. Günler puantaja
            kendiliğinden işlenir, pazarlar sayılmaz.
          </li>
        </ol>
        <p className="not">
          Resmi tatili önce puantaja yazın ki izinden düşmesin. Ücretsiz izin ve raporlu gün maaştan kesilir, yıllık ve mazeret izni
          kesilmez. Yanlış yazılan günü puantajdan düzeltin.
        </p>
      </>
    ),
  },
  {
    baslik: "Deneme süresi, kişisel bilgiler ve performans",
    alt: "Personel → kişinin adı · Personel → Performans",
    ara: "puan değerlendirme telefon adres doğum",
    git: [{ yol: "/personel/performans", ad: "Performans" }],
    icerik: (
      <>
        <ul>
          <li>
            <b>Deneme süresi</b> ay olarak girilir; bitmesine 15 gün kala Ana sayfada ve Personel ekranında uyarı çıkar.
          </li>
          <li>
            <b>Performans</b>: ayda bir her başlığa 1-5 puan verin, isterseniz not yazın, <B>Kaydet</B>. Kişinin işine uymayan başlığı boş
            bırakın.
          </li>
        </ul>
        <p className="not">
          Kişisel bilgileri ve performansı yalnız Başkan, Operasyon yöneticisi ve ön muhasebe görür.
        </p>
      </>
    ),
  },
  {
    baslik: "Puantaj girişi",
    alt: "Personel ve Puantaj → Puantaj gir",
    ara: "maaş mesai devamsızlık gün saat",
    git: [{ yol: "/personel/puantaj", ad: "Puantaj gir" }],
    icerik: (
      <>
        <ol>
          <li>
            <B>Puantaj gir</B>&apos;e basın, üstten kişiyi seçin. Ayı ‹ › düğmeleriyle değiştirirsiniz.
          </li>
          <li>
            <b>Aylık ücretlide</b> her güne <b>çalıştığı saati</b> yazın: tam gün 8, yarım gün 4, 1 saat izin aldıysa 7. Ay 28, 30 ya da
            31 gün çekse de ücret sabittir; yalnız kesinti düşülür (ücret ÷ 30 × kesilen gün, 1 gün = 8 saat). Günlük ücretlide gün
            sayısı (tam gün 1, yarım gün 0,5), saatlik ücretlide saat yazılır.
          </li>
          <li>
            Gelmediği güne 0 yazıp <b>Gün türü</b>nü seçin: Eksik gün, İzinli, Raporlu, Resmi tatil, Hafta tatili. Aylık ücretlide{" "}
            <b>Eksik gün</b> ve <b>Raporlu</b> günde kesinti yapılır; <b>İzinli</b>, <b>Resmi tatil</b> ve <b>Hafta tatili</b> günde kesinti
            yapılmaz.
          </li>
          <li>
            Kolaylık: <B>Doldur</B> düğmesi boş günlere 1 (aylık ücretlide 8 saat) yazar, pazarları hafta tatili yapar. Sonra yalnız farklı günleri düzeltin.
          </li>
          <li>
            Bir günün tutarı farklıysa <b>Elle tutar</b>a yazın; hesap o günü bu tutarla alır. Nedenini açıklamaya yazın.
          </li>
          <li>
            <B>Kaydet</B>. Kaydedilmemiş günler renkli görünür; sayfadan çıkmadan kaydedin.
          </li>
        </ol>
        <p className="not">
          Resmi tatil ücretliyse o güne 1, ücretsizse 0 yazın; türü yine &quot;Resmi tatil&quot; seçin. Tutar gün sayısından, tür ise
          mali müşavir özetindeki sayımdan gelir. Puantajı gün gün de girebilirsiniz, ay sonunda topluca da.
        </p>
      </>
    ),
  },
  {
    baslik: "Ay sonu: avans, kesinti, ödendi",
    alt: "Personel ve Puantaj → Aylık özet",
    ara: "maaş hak ediş ödeme birikmiş toplu eksik ay",
    git: [{ yol: "/personel/ozet", ad: "Aylık özet" }],
    icerik: (
      <ol>
        <li>
          <B>Aylık özet</B>&apos;te her kişinin geldiği gün, hak edişi, ek ödemeleri ve toplamı görünür.
        </li>
        <li>
          Avans ya da kesinti varsa kişinin satırında <B>Düzelt / ödendi</B>: tutarı eksi olarak yazın (örn. -500) ve açıklamasını
          girin (örn. Avans). Açıklamasız düzeltme kaydedilmez.
        </li>
        <li>
          Ödeme yapılınca aynı yerden <b>Ödendiği tarih</b>i girin.
        </li>
        <li>
          Önceki ayın ücreti ödenmediyse kişinin kartında <b>Birkaç ayı birlikte öde</b> bölümünden ilk ve son ayı seçip <B>Hesapla</B> deyin; ör. 9
          Kasım&apos;da başlayan kişinin kasım ve aralık ücreti tek toplamda çıkar. Ödeyince her iki ayı da ödendi işaretleyin.
        </li>
      </ol>
    ),
  },
  {
    baslik: "Mali müşavire puantaj özeti",
    alt: "Aylık özet → Mali müşavir puantaj özeti (Excel)",
    ara: "maaş muhasebeci excel bordro",
    git: [{ yol: "/personel/ozet", ad: "Aylık özet" }],
    icerik: (
      <>
        <p>
          <B>Mali müşavir puantaj özeti (Excel)</B> her kişinin çalıştığı gün, fazla gün, eksik gün, izin, rapor, resmi tatil ve hafta
          tatili sayısını verir; ikinci sayfada bu günler tarihleriyle listelenir. Tutar içermez. Mali müşavirin sistemine bunu bakarak
          girebilir ya da dosyayı gönderebilirsiniz.
        </p>
        <p className="not">
          <b>Hak ediş listesi (Excel)</b> tutarları içerir; kooperatifin kendi ödemesi içindir, yalnız gerekiyorsa paylaşın.
        </p>
      </>
    ),
  },
  {
    baslik: "Personel ayrıldı",
    alt: "Personel → kişinin adı → Kişi bilgisi",
    ara: "işten çıkış istifa ayrılış",
    git: [{ yol: "/personel", ad: "Personel" }],
    icerik: (
      <p>
        Kişinin kartında <b>Durum</b>&apos;u <b>Ayrıldı</b> yapın ve <b>Ayrılış</b> tarihini girin. Kişi silinmez; geçmiş ayları ve
        puantajı yerinde kalır, ayrıldığı aydan sonra listelerde görünmez.
      </p>
    ),
  },
];

const SAYFA_KELIMELERI: Record<string, string> = {
  "/panel": "ana sayfa özet",
  "/alis": "fatura gider masraf mal",
  "/uretim": "parti reçete",
  "/uretim/kisiler": "personel günlük üretim verim performans hedef şube",
  "/satis": "fatura iade",
  "/satis/fiyat-listeleri": "fiyat zam",
  "/stok": "depo ürün malzeme kart",
  "/kasa": "para tahsilat ödeme virman pos gelir gider",
  "/hesap-dokumu": "banka kasa ekstre gelen giden bakiye tablo",
  "/cariler": "müşteri tedarikçi firma ekstre borç alacak",
  "/cek-senet": "evrak",
  "/personel": "maaş ücret izin çalışan",
  "/raporlar": "rapor alış mizan kdv gider dökümü kâr excel",
  "/hesap-plani": "muhasebe kodu",
  "/islem-gecmisi": "kim yaptı",
};

const EK_SAYFALAR: Omit<KilavuzSayfasi, "metin">[] = [
  { yol: "/hesap", baslik: "Hesabım", alt: "", ara: "şifre değiştirme parola" },
  { yol: "/yardim/ilk-kurulum#adim-2", baslik: "Yeni kasa, banka ya da POS hesabı açma", alt: "", ara: "kredi kartı hesap ekleme" },
  { yol: "/yardim/ilk-kurulum#adim-4", baslik: "Stok kartı açma (resimli)", alt: "", ara: "ürün malzeme tür" },
  { yol: "/yardim/ilk-kurulum#adim-6", baslik: "Açılış bakiyelerini girme", alt: "", ara: "kasa banka devir ilk bakiye" },
];

/** Konunun ekranda görünen yazısı (arama içerikte de baksın diye). */
function duzYazi(dugum: React.ReactNode): string {
  if (typeof dugum === "string" || typeof dugum === "number") return String(dugum);
  if (Array.isArray(dugum)) return dugum.map(duzYazi).join("");
  if (!isValidElement<{ children?: React.ReactNode; yol?: string }>(dugum)) return "";
  const ic = dugum.props.yol ?? duzYazi(dugum.props.children);
  return dugum.type === "b" || dugum.type === "i" || dugum.type === Fragment ? ic : ` ${ic} `;
}

const KURALLAR = [
  "Her alış, satış, tahsilat ve ödeme programa girilsin — girilmeyen işlem raporda yoktur.",
  "Aynı gün girin. Ertesi güne kalan kayıt unutulur; aynı gün girilen yanlışı da kendiniz iptal edebilirsiniz.",
  "Belge numarasını (fatura, dekont) yazın; sonradan aramak kolaylaşır.",
  "Sayıları yazarken virgül kullanabilirsiniz: 12,5",
  "Telefonda tarih, vade, iskonto gibi az kullanılan alanlar “Daha fazla” altındadır; dokununca açılır.",
  "Ekrandaki “Muhasebe karşılığı” kutusu bilgi içindir; bir şey seçmeniz gerekmez, program kendisi oluşturur.",
];

export default async function YardimPage() {
  const rol = await mevcutRol();
  const yonetici = yoneticiMi(rol);
  const maasYetkili = maasGorurMu(rol);

  const menu = MENU.flatMap((g) => g.ogeler);
  const acabilir = (yol: string) => {
    const oge = menu.filter((o) => yol.startsWith(o.yol)).sort((a, b) => b.yol.length - a.yol.length)[0];
    return !oge || gorurMu(oge, rol);
  };
  const konular: KilavuzKonusu[] = [
    ...BOLUMLER,
    ...(maasYetkili ? MAAS_BOLUMLERI : []),
    ...(yonetici ? YONETICI_BOLUMLERI : []),
  ].map((b) => ({ ...b, git: b.git.filter((g) => acabilir(g.yol)), metin: duzYazi(b.icerik) }));
  const sayfalar: KilavuzSayfasi[] = [
    ...menu
      .filter((o) => o.yol !== "/yardim" && gorurMu(o, rol))
      .map((o) => ({ yol: o.yol, baslik: o.ad, alt: "", ara: SAYFA_KELIMELERI[o.yol] ?? "", metin: "" })),
    ...EK_SAYFALAR.map((k) => ({ ...k, metin: "" })),
  ];

  return (
    <div className="yardim">
      <div className="sayfa-bas">
        <div>
          <h1>Kılavuz</h1>
          <p>Günlük işler adım adım — arayın ya da bir başlığa tıklayın</p>
        </div>
        <div className="ust-araclar">
          <YazdirDugmesi />
        </div>
      </div>

      <KilavuzArama konular={konular} sayfalar={sayfalar}>
        <Link href="/yardim/ilk-kurulum" className="kart kart-ic" style={{ display: "block", marginBottom: 16, textDecoration: "none", color: "inherit" }}>
          <b>İlk kurulum rehberi →</b>
          <span className="soluk" style={{ display: "block", marginTop: 4, fontSize: 13.5 }}>
            Programı baştan kuran kişi için görsel, adım adım rehber: hesaplar, kartlar, açılış bakiyeleri.
          </span>
        </Link>

        <div className="kart" style={{ marginBottom: 16 }}>
          <div className="kart-bas">
            <h2>Altın kurallar</h2>
          </div>
          <ul className="kart-ic yardim-liste" style={{ margin: 0 }}>
            {KURALLAR.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </div>

        <div className="kart" style={{ marginBottom: 16 }}>
          <div className="kart-bas">
            <h2>Telefondan kullanım</h2>
          </div>
          <ul className="kart-ic yardim-liste" style={{ margin: 0 }}>
            <li>
              Alttaki çubuk: <b>Ana sayfa</b>, en çok kullanılan bölümler, ortada büyük <B>＋</B> ve <B>Menü</B>.
            </li>
            <li>
              <B>＋</B> yeni kayıt içindir: satış, tahsilat, alış, ödeme, üretim, sayım… Tek dokunuşla ilgili form açılır.
            </li>
            <li>
              <B>Menü</B> tüm bölümleri gösterir; en altta hesabınız ve <b>Çıkış</b> var.
            </li>
            <li>
              <b>Ana ekrana ekleyin</b>, uygulama gibi açılsın: iPhone&apos;da Safari → Paylaş (kare ve ok) → <b>Ana Ekrana Ekle</b>.
              Android&apos;de Chrome → sağ üstte ⋮ → <b>Ana ekrana ekle</b> (ya da <b>Uygulamayı yükle</b>).
            </li>
          </ul>
        </div>

        <div className="kart">
          {BOLUMLER.map((b, i) => (
            <details className="hp" key={b.baslik}>
              <summary>
                <span className="grup-no">{i + 1}</span>
                <span>
                  {b.baslik}
                  <br />
                  <small>{b.alt}</small>
                </span>
              </summary>
              <div className="yardim-icerik">{b.icerik}</div>
            </details>
          ))}
        </div>

        {maasYetkili && (
          <div className="kart" style={{ marginTop: 16 }}>
            <div className="kart-bas">
              <h2>Personel, puantaj ve maaş</h2>
              <span className="soluk" style={{ fontSize: 13 }}>
                Bu bölümü yalnızca Başkan, Operasyon yöneticisi, ön muhasebe ve bilgi işlem görür
              </span>
            </div>
            <p className="kart-ic soluk" style={{ fontSize: 13.5, paddingBottom: 0, margin: 0 }}>
              Program kim kaç gün çalıştı, ne hak etti onu tutar; resmi bordro değildir (sigorta, vergi, net maaş mali müşavirdedir).
              Ücretler kişisel veridir. Kayıt silinmez, her değişiklik kimin yaptığıyla saklanır ve kişinin kartında görünür.
            </p>
            {MAAS_BOLUMLERI.map((b, i) => (
              <details className="hp" key={b.baslik}>
                <summary>
                  <span className="grup-no">{i + 1}</span>
                  <span>
                    {b.baslik}
                    <br />
                    <small>{b.alt}</small>
                  </span>
                </summary>
                <div className="yardim-icerik">{b.icerik}</div>
              </details>
            ))}
          </div>
        )}

        {yonetici && (
          <div className="kart" style={{ marginTop: 16 }}>
            <div className="kart-bas">
              <h2>Yönetim ve teknik destek için</h2>
              <span className="soluk" style={{ fontSize: 13 }}>Bu bölümü yalnızca Başkan, Operasyon yöneticisi ve teknik destek görür</span>
            </div>
            {YONETICI_BOLUMLERI.map((b, i) => (
              <details className="hp" key={b.baslik}>
                <summary>
                  <span className="grup-no">{i + 1}</span>
                  <span>
                    {b.baslik}
                    <br />
                    <small>{b.alt}</small>
                  </span>
                </summary>
                <div className="yardim-icerik">{b.icerik}</div>
              </details>
            ))}
          </div>
        )}

      </KilavuzArama>

      <p className="soluk" style={{ fontSize: 13, marginTop: 16 }}>
        Raporlar (Muhasebe → Raporlar) her an bakılabilir ve Excel olarak indirilebilir. Takıldığınız yeri not alın; kılavuza
        ekleyelim.
      </p>

      <div className="not">
        <b>Teknik destek:</b> programda hata görürseniz, bir ekran anlaşılmıyorsa, şifrenizi unuttuysanız ya da kayıt girerken takıldıysanız teknik desteğe ulaşın
        {TEKNIK_DESTEK.telefon ? (
          <>
            : <b>{TEKNIK_DESTEK.telefon}</b>
          </>
        ) : (
          "."
        )}{" "}
        Genel kooperatif işleyişi (karar, iptal, koordinasyon) için kooperatif yönetimine (Başkan ya da Operasyon yöneticisi) başvurun.
      </div>
    </div>
  );
}
