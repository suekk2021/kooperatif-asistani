# İMECE — Yapılacaklar Listesi

> Kullanıcı aklına geldikçe söyler, buraya eklenir. "Yapılacakları söyle" denince bu dosyadan okunur.
> Biten madde silinmez, "Bitenler" bölümüne tarihiyle taşınır.

## Açık

> **24 Kas 2026 kapanış (kullanıcı):** aşağıdakiler bekleyen iş değil, hepsi "karşı taraftan istek gelirse yapılır". Fatih Bey'in ertelediği KDV / marj / 151-153 konuları listeden düştü; yeni istek gelince buraya eklenir.

### 0. Yeni depolar: Ofis satış deposu + Yemek (temsil ağırlama) deposu (2 Ara 2026, Fatih Bey) — CANLIDA (2 Ara); TÜKETİM KAYDI MUHASEBECİ CEVABINI BEKLİYOR
- **İstek:** (a) Ofis satış deposu: Mamül'den transferle beslenir, ayrı stok, gelen vatandaşa tek paket satış. (b) Yemek deposu: temsil ağırlama giderlerini takip için.
- **Kodda durum (2 Ara doğrulandı):** depo ekleme ekranı yok; 3 depo `gorev` kısıtıyla sabit (`20261124100000_depo_bazli_stok.sql:11`), transfer/sayım yalnız görevli depolar; satış hep Mamül'den düşer (ekranda depo seçimi yok); stok hareket türlerinde "gidere çıkış/tüketim" yok (sayımla düşmek yanlış hesaba gider).
- **Önerilen:** "Depolar" tanım ekranı (ad + tür: satış/gider deposu) → sonraki depoları kendileri açar; satış ekranına depo seçimi; gider deposuna "tüketim çıkışı → temsil ağırlama gideri" kaydı. Canlı yapı değişikliği → önce yerelde, veri silinmez.
- **Fatih Bey'e sorulan 3 soru (kullanıcı iletti, cevap bekleniyor):** 1) Yemek deposuna dışarıdan alınan yiyecek-içecek mi, kendi ürünleri mi girecek? 2) Temsil ağırlama hangi gider hesabına (muhasebeci kararı; KDV'si genelde indirilemez — tahmin etme)? 3) Ofis satış parası ayrı kasaya mı, mevcut kasaya mı?
- **Cevaplar (2 Ara):** 1) kendi ürünlerimiz 2) 770 Genel Yönetim Giderleri 3) Nagihan Hanım: mevcut kasa (ileride değişebilir).
- **4 Ara Nagihan Hanım cevabı:** 770 01 Temsil ve Ağırlama (misafir) / 770 02 personel — ayrılsın. KDV: belirsiz (dayanağı "maliyet KDV dahil" ama İMECE maliyeti KDV hariç). KKEG: Aynur Hanım'a (muhasebe) soracak. Tüketim kaydı hâlâ girilmiyor.
- **⏳ BEKLENEN (4 Ara akşam, hatırlat):** Nagihan Hanım → Aynur Hanım cevabı (4 soru: ikramda KDV/matrah, KKEG, personel yemeği 770 02, 770 03 Diğer). Gelince alt hesaplar + KDV satırı tek seferde; sonra kâğıttaki ikramlar girilir.
- **Yapıldı (yerelde):** migration `20261202100000_satis_ve_gider_depolari.sql` + Depolar/Tüketim ekranları + satışta depo seçimi; PGlite 30/30, build temiz. Ayrıntı MUHASEBE-PLANI.md en üstü. Bekleyen: canlıya alma/commit onayı; sonra yönetim iki depoyu ekrandan açacak; KDV/KKEG sorusu muhasebeciye.

### 1. Notlar yalnız ilgili kişilere görünsün (12 Kas 2026, kullanıcı)
- **Sorun (kodda doğrulandı):** `src/app/(uygulama)/notlar/page.tsx` notları kimseye göre süzmüyor; veritabanı okuma kuralı da giriş yapan herkese açık (`20261111280000_not_medya.sql` yorumu: "notları zaten giriş yapan herkes görüyor"). Yani Fatih Bey'e yazılan not Nagihan Hanım'a da görünüyor.
- **İstenen:** bir not yalnız gönderene ve alıcılarına görünsün. "Herkes" seçilmiş notu herkes görür.
- **Karar verilecek:** (a) Başkan/Operasyon yöneticisi her notu görsün mü? (b) Teknik destek/bilgi işlem görsün mü (KVKK açısından önerim: hayır)? (c) Telegram'dan gelen notta "gönderen" kim sayılacak (`telegram_gonderen` ile profil eşleşmesi)?
- **Yapılış önerisi:** süzmeyi yalnız sayfada değil **veritabanı okuma kuralında (RLS)** yap; sayfa süzmesi tek başına olursa veri API'den hâlâ okunabilir. Medya depolama alanı (`not-medya`) kuralı da aynı kurala bağlanmalı.
- **Kontrol edilecek:** Hatırlatıcılar için de aynı durum var mı (alıcı seçiliyor, ama okuma kuralı bakılmadı).
- **Kararlar (12 Kas, kullanıcı):** Başkan/Operasyon yöneticisi başkasının kişiye özel notunu GÖRMEZ; "Herkes" seçilen not seçilen herkese görünür; alıcısız (genel) not herkese görünür; bilgi işlem/teknik destek için uygulamada özel "tüm notları gör" yetkisi YOK (hata araştırmada önce test notu; gerçek not içeriği için gönderen/alıcıdan izin; unutma: veritabanı erişimi teknik olarak var, bu bir söz/kural meselesi).
- **Yapıldı (yerelde, canlıya alınmadı):** `supabase/migrations/20261112100000_not_gorunurluk.sql` (notlar okuma kuralı + `not-medya` depo kuralı), ekran/kılavuz metinleri güncellendi. Canlı veritabanında geri alınan işlemle 9 kontrol geçti (a/b/c kişileri, medya dosyası, başkasının notunu güncelleme/silme, girişsiz).
- **Canlıda (14 Kas doğrulandı):** migration uzak veritabanında uygulanmış (`supabase migration list`), kod aa37a16 ile main'de. Hatırlatıcılar için aynı sorun bakılmadı, ayrı madde.

### 2. Lokanta/cafe ön çalışması (12 Kas 2026, kullanıcı)
- Kooperatif lokanta/cafe açacak; kullanıcı bunu İMECE'nin yanına modül olarak (stok, reçete, menü, adisyon, muhasebe) yapmak istiyor; ücretli iş olarak düşünüyor.
- Önce öğrenilecek: kooperatifin planı (tür, tarih, menü büyüklüğü), POS/yazarkasa kararı ve satış dökümü verip vermediği, hak sahipliği/ücret konusunun yazılı netleştirilmesi.
- Henüz kod yok; ön çalışma dokümanı hazırlanacak.

### 3. Personel hak ediş modülü — kapsam netleşti (12 Kas 2026, kullanıcı)
- **Kapsam:** resmi bordro/maaş hesabı YOK (vergi, SGK, net-brüt mali müşavirde kalır). İMECE yalnız **kim ne kadar hak ediş yaptı**ı hesaplar (aylık sabit / saatlik × çalışılan saat / fazla mesai) ve mümkünse **mali müşavire aktarılabilir çıktı** verir.
- **Bilinmeyen:** mali müşavirin hangi biçimde veri istediği (kooperatifin müşaviri kim, henüz yok); çıktının biçimi onun isteğine göre kurulmalı. Nagihan Hanım'ın Excel'i günlük takibin nasıl yapıldığını gösterir.
- **Yetki dikkati:** maaş/hak ediş Excel'i mevcut genel rapor-excel ucundan çıkmamalı (muhasebeci rolü orayı kullanıyor); ayrı, yalnız Başkan + Operasyon yöneticisi + ön muhasebe yetkisiyle. İşlem Geçmişi'ne tutar yazılmamalı. Ayrıntı: `project_personel-maas-modulu` hafızası.
- Durum: iskelet başlamadı. **13 Kas:** kullanıcı iki Excel verdi (personel başına ayrı sayfa, ay ay sütun: tarih / çalıştığı gün / günlük ücret; ücret formülün içine gömülü ve aylara göre değişiyor; gün sayısı 0-1-2-3 olabiliyor (fazla mesai gün birimiyle); elle yazılmış tutarlar, RESMİ günü, eksik gün düşümü, yol satırı, ÖDENDİ notu; bir personel saat ücretli, ayrı dosya). WhatsApp: üye olduğu için sigortası yapılamayan personel = asgari ücret + aylık sigorta parası + günlük yol parası; deneme süreli yeni personel ilk 2 ay yarım ücret. **Kullanıcı Nagihan Hanım'a 4 soru yazdı (cevap bekleniyor):** kaç personel/hepsi çalışıyor mu; gün sayısı mı saat mi; mali müşavire ne gidiyor (toplam/gün gün); yol-sigorta parası sabit mi gün sayısına göre mi. Cevap gelmeden kod yok. Tasarım notu: ücret ayrı alan, tarihe göre değişebilir olmalı.
- **14 Kas:** Nagihan Hanım cevapladı (9 kişi; gün sayısı kalsın; müşavirin kendi sistemi var, eksik/resmi/hafta tatilini elle giriyor; yol parası yalnız Nermin Hanım + kendisi, günlük 250 TL geldiği gün). Kullanıcı "esnek kur, cevaplar bloklamasın" dedi → modül yazıldı, yerelde test edildi, **canlıya alma onayı bekliyor**. Ayrıntı: MUHASEBE-PLANI.md en üstü.

### 4. Stok grupları + kod düzeni (13 Kas 2026, Fatih Bey yazılı teyidiyle) — CANLIDA (ac6d76d)
- **Teyit edilenler:** Ad + Grup(tür) + Birim zorunlu; Depo/KDV/asgari/fiyat opsiyonel; KDV boşsa %1; yeni birim gerekmiyor; kod noktasız görünsün (15010003 = 150 + alt grup 10 + sıra 003), son 3 hane isteğe bağlı elle; "Yardımcı malzeme" türü (temizlik 60, kıyafet 80); gruplar koda gömülü değil tabloda, ekleme yalnız operasyon yöneticisi + bilgi işlem (+destek); aynı ana/alt grup varsa kaydetmez. Fatih Bey'in listeleri: 150 → 10,12,14 hammadde; 30-33 ambalaj; 60 temizlik; 80 kıyafet. 152 → 01 makarna mantı, 02 sarma, 03 içli köfte, 04 gözleme, 05 çörek, 11 su böreği, 12 çiğ börek, 13 kol böreği. 151 ve 153 listesi henüz yok (tek grup 01 olarak duruyor).
- **Yapıldı (yerelde):** migration `20261113100000_stok_yardimci_turu.sql` + `20261113110000_stok_gruplari.sql`, `/stok/gruplar` ekranı, kart formunda grup + kod son hane, noktasız kod gösterimi (yalnız stok ekranlarında; alış/satış/fiş/hesap planında hâlâ noktalı). tsc + eslint temiz.
- **Canlıya alındı (13 Kas):** iki migration uygulandı (21 grup, Fatih Bey'in resimlerindeki gruplar tamam), kod main'de. Yolda 2 hata çıktı ve düzeltildi: (1) ANA_GRUPLAR istemci dosyasından sunucu sayfasına aktarılıyordu, Stok grupları ekranı açılmıyordu; (2) kayıttan sonra grup kutusu ekranda dolu görünüp form içinde boş kalıyordu (React form eylemi sonrası formu kendisi sıfırlıyor), kod alanı kapanıyordu; alanlar kayıttan sonra baştan kuruluyor, hatada yazılanlar korunuyor. Kod+grup formun en üstünde. **Hâlâ yapılmadı:** Kılavuz'a anlatım; alış/satış/fiş ekranlarında kod noktalı (Fatih Bey'e sorulacak: hepsi noktasız mı olsun); 151/153 grup listesi bekleniyor; Fatih Bey'in gerçek denemesi (kayıttan sonra yeni kart + hata sonrası değer koruma) görülmedi; rol yetkisi (Nagihan Hanım'da grup formu gizli mi) canlıda denenmedi. Eski 150.01/150.02 grupları kartı yoksa kapanır; 152.01 adı "Makarna Mantı Grubu" olur (test kartları o gruba düşer, 25 Kas'ta silinecek).

### 5. Test dönemi uzatıldı (13 Kas 2026, kullanıcı)
- **⛔ Kullanıcı kuralı (13 Kas): çalışanlar şu an veri giriyor; bana sormadan hiçbir veri silinmez.** Aşağıdaki dönem sonu temizliği de önce listelenip onaylanmadan yapılmaz.
- **24 Kas karar (kullanıcı): bitiş 26 Aralık 2026'ya uzatıldı; girilen kayıtlar GERÇEK veri sayılıyor (gerçek hammadde, belki maaş) — hiçbir şey silinmez, aşağıdaki temizlik planı GEÇERSİZ.** Dönem sonunda neyin kalacağına Fatih Bey / Nagihan Hanım söyler, kullanıcı kararıyla değerlendirilir. Şerit metni: 'Girdiğiniz kayıtlar düzeltilebilir; silinmesi gereken bir şey olursa birlikte değerlendirilir.' Karar Fatih Bey'le ortak (yıl sonu). Aşağıdaki eski plan yalnız tarihçe:
- (eski) Bitiş 25 Kas → **30 Kas 2026** (`src/lib/test-donemi.ts`, şerit buradan okur). Dönem sonunda: test kartları/kayıtları sil + sayaçları sıfırla + açılış ayarını sıfırla + şeridi `null` yap; **stok grupları ve hesap planındaki grup hesapları silinmez** (grup tanımı gerçek yapı); kartları tutma kararı o gün sorulur.

### 6. Reçete ekranı görünüm düzeni (16 Kas 2026, Fatih Bey WhatsApp)
- Dosya: `src/components/uretim/ReceteFormu.tsx`. Fatih Bey reçeteyi PC'den girdi, kaydetti; "sorun yok, sadece görsel".
- **a)** Her satırdaki "1. malzeme" / "Miktar (kg)" başlıkları kalksın; en üstte tek başlık satırı: Sıra | Kod | Malzeme | Miktar | Birim | Sil (Fatih Bey'in örnek tablosu gibi, küçük alanda çok satır).
- **b)** Kod malzemenin başında, noktasız (15010002). Şu an etikette noktalı (`kart.kod`, `kodGoster` kullanılmamış).
- **c)** Birim miktarın sağında yazsın.
- **d)** Açılır listede kod + ad birlikte görünsün (şu an `datalist` yalnız ad).
- **e)** Mobilde ▼ ile liste açılmıyor, yazınca geliyor. Fatih Bey: "kaldırılabilir de, kalabilir de". Mobilde de satırlar tek satır olmalı (şu an ad/miktar alt alta, uzun kaydırma).
- **Korunacak:** harf yazınca listenin süzülmesi ("U'ya basar basmaz gelmesi çok hoş").
- **Fatih Bey onayladı, yapıldı (16 Kas, yerelde, canlıya alınmadı):** tablo düzeni + kendi arama listesi (kod+ad, kodla da arar, ok/Enter, seçince miktara geçer, kutuya girince tüm liste). Telefonda ad kutuya sığmazsa alt satıra kayar. tsc + eslint temiz; masaüstü + 390px telefon görünümü ego'da denendi (kaydetmeden). Kullanıcı onayıyla canlıya alındı (16 Kas).

### 7. Reçete maliyeti görünsün (16 Kas 2026, Fatih Bey)
- İstek: reçete maliyetlerini görebileceği bir alan.
- Veri var: `stok_durumu.ortalama_maliyet` (stoktaki ortalama); stok yoksa son alış fiyatı (`guncel_birim_maliyet` SQL fonksiyonu üretimde bunu kullanıyor). Reçete maliyeti = Σ miktar × birim maliyet; ürün birimi başına = toplam / "kaç kg için".
- **Fatih Bey cevabı (16 Kas):** yönetim + ön muhasebe görsün; kâr payı da görünsün; kg başına; reçete maliyeti ile fiili maliyet ayrı, fiili aylık tabloda. Sıra koda göre olsun. Kullanıcı kararı: gizleme yalnız ekranda (veritabanı kuralı yok), muhasebeci görmez.
- **Yapıldı (16 Kas, yerelde):** `maliyetGorurMu` (roller.ts: başkan, operasyon, bilgi işlem, ön muhasebe, destek), `src/lib/maliyet.ts`. Reçete: tutar sütunu + kg başı maliyet / liste fiyatı / kâr payı kutusu, başlıkta kg başı maliyet, satırlar koda göre. Fiyat sırası: stok ortalaması → son alış → stok kartındaki fiyat (yalnız reçete tahmini, * ile işaretli). Yeni `/uretim/maliyet` aylık fiili maliyet tablosu. Maliyet gizlendi: üretim listesi/parti detayı (+muhasebe fişi), stok listesi/kartı, satış listesi/detayı (+satış fişi), yeni satış (ortalama tarayıcıya gitmiyor), panel brüt kâr. Raporlar (Satış ve kârlılık, mizan) muhasebe için açık bırakıldı.
- **Denenmedi:** parti/satış detayı (canlıda henüz hiç parti/satış yok); aylık tablonun dolu hali (bu ay tamamlanan parti yok).
- **Canlıda (27aa0f3, 16 Kas 15:23).** Fatih Bey eksik fiyatları kartlara girdi, uyarı kalktı. Kart fiyatının alış mı satış mı olduğu sorulmayacak (kullanıcı kararı: kafası karışmasın); kendisi bir şey isterse düzeltilir.
- **Kâr oranı maliyet üzerine (9ea6013, canlıda, 16 Kas):** (fiyat−maliyet)/maliyet, Fatih Bey isteği. Fatih Bey'e not gönderildi; yönetim İstanbul'dan dönünce netleşecek: 847,60 KDV hariç mi, satış raporu marjını da isterse değiştir.
- **Veri durumu:** stokta hiç alış/açılış yok; reçete maliyeti şimdilik yalnız kart fiyatı girilen malzemelerle (Kıyma, tabak, koli) eksik hesaplanıyor.

### 8. Üç depo + depolar arası transfer (24 Kas 2026, Fatih Bey yazılı)
- Mamül / Hammadde / Üretim; reçete tüketimi yalnız Üretim'den (eksiye düşebilir); üretim çıktısı ve ticari mal alışı Mamül'e; transfer: depo sorumlusu, muhasebe, Fatih Bey.
- **Yapıldı (24 Kas, yerelde):** ayrıntı MUHASEBE-PLANI.md en üstü. **Canlıda (24 Kas, e971f3b).** Gerçek kayıtla denenmedi.
- Fikir (istenmedi): transfer ekranında "reçeteden doldur" (X kg ürün için gereken malzemeyi otomatik yaz).

### 9. Kodlar her yerde noktasız (24 Kas 2026, Fatih Bey)
- **Yapıldı (24 Kas, yerelde):** yalnız ekran gösterimi; veri ve Mikro/Excel aktarımı noktalı kalır. **Canlıda (24 Kas, b43da14).**

## Bitenler
(henüz yok)
