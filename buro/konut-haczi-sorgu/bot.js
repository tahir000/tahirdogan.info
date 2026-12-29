/*
 * Konut Haczi Sorgu botu (tahirdogan.info/buro/konut-haczi-sorgu)
 *
 * UYAP Avukat Portal'da "Konut Haczi Sorgu" yer imiyle açılır: portalın kendi sayfasında (avukat.uyap.gov.tr)
 * ya da İmza Pro köprüsünde. Kendi sayfasında istekler kök yola ("/…ajx") gider; İmza Pro'da köprünün yol önekiyle
 * ve köprü başlıklarıyla (1.6.0'da iki ortam da testlerle sabitlendi). Excel'deki icra
 * dosyalarının evrak listesine bakar; konutta haciz (İİK m.79/a) sürecinin hangi adımda olduğunu,
 * icra hukuk mahkemesindeki değişik iş dosyasını (mahkeme, esas no, karar no, karar tarihi, sonuç)
 * ve talimat dairesinde açılan talimat dosyasının numarasını bulur; sonucu yeni bir Excel olarak verir.
 * "Karar listesini indir" aynı sonuçlardan yalnız değişik iş kararlarını döker: karar başına bir satır, sonuç
 * (onaylandı, kısmen onaylandı, kaldırıldı, reddedildi, bekleniyor), hüküm cümlesi ve özet sayfası.
 * "Yalnız değişik iş kararını sorgula" kutusu UYAP'a giden isteği azaltır: dosya başına arama, evrak listesi ve
 * yalnız güncel turun kararı; tevzi formu, talimat yazısı ve önceki kararlar açılmaz.
 *
 * Yalnız sorgular: talep göndermez, ücretli sorgu yapmaz, giriş yapmaz. Veriyi dışarı göndermez;
 * Excel tarayıcıda okunur ve yazılır.
 *
 * UYAP istekleri (25 Kasım 2026'da İmza Pro üzerinden açık oturumda gözlendi; uç adları portalın kendi kodunda da aynıdır,
 * oturum yokken 401 ve "nosessionobject" döner):
 *   avukat_mahkemeleri_sorgula.ajx  { yargiTuru: '2', yargiBirimi: '1101', dosyaKapaliMi }  icra daireleri
 *   search_phrase_detayli.ajx       { dosyaDurumKod: 0 açık | 1 kapalı, dosyaYil, dosyaSira, birimId, birimTuru2: '1101', birimTuru3: '2' }
 *   list_dosya_evraklar.ajx         { dosyaId, pageNumber }  evrak listesi
 *   view_document_brd.uyap          ?evrakId&dosyaId  evrak (UDF: içinde content.xml olan zip)
 *   dosya_taraf_bilgileri_brd.ajx   { dosyaId }  taraflar: adi, rol, kisiKurum
 *   search_phrase_taraf_detayli.ajx { dosyaDurumKod, birimId: '', birimTuru2: '1101', birimTuru3: '2', tarafTuru: 0, adi, soyadi }
 *                                   Dosya Sorgulama ekranındaki "Kişi ile Ara"; sonuçta dosyaTur "Talimat Dosyası" olanlar talimat dosyalarıdır
 *
 * Sürecin evrakları (evrak listesindeki tür adlarıyla):
 *   1  "Avukat Portal Haciz Talebi", açıklaması "Taşınır Haciz Talebi"
 *   2  "İcra Mahkemesine Gönderilen Yazılar"
 *   3  "Hukuk Mahkemesi Tevzi Formu"  (şablon UDF; mahkeme ve esas no <data> bölümünde: ilIlceMahkemeAdi, kayitNo)
 *   4  "Değişik İş Kararı"  (gönderen: icra hukuk mahkemesi; gönderen dosya no: D.İş esas numarası)
 *   5  karardan sonra yeniden "Avukat Portal Haciz Talebi" ("Taşınır Haciz Talimatı Talebi")
 *   6  "İcra Dairesi Talimat Gönderme Yazısı"
 *   7  talimat dairesinden gelen evrak: "… Gelen Talimat Dosyası Evrakı", "Genel Talimat Evrakı", "Genel Talimat Cevabı Evrakı"
 *      (gönderen: talimat dairesi; gönderen dosya no: talimat dosya numarası)
 * Ayrı bir geçişle banka haczi (89/1) cevapları da okunur: "Bankadan Gelen Cevap Yazısı" ve "89/1 Haciz İhbarnamesi
 * Cevabı" evraklarının PDF'i (ek, .eyp paketi ya da ana evrak) portalın pdf.js'iyle metne çevrilip sınıflandırılır.
 * Taranmış cevaplar (TIFF, JPEG, PNG, metin katmanı olmayan PDF) PNG'ye çevrilip bu bilgisayarda OCR ile okunur (ocr/).
 * Talebin kabul ya da reddi "Tensip zaptı" evrakından okunur (açıklama "Karar/Kabul" | "Karar/Red"; ek türünde talebin adı).
 * Bazı daireler talimatı mahkeme aşaması olmadan doğrudan yazar; o dosyalarda 2-4. adımlar yoktur.
 */
(function (kok) {
  'use strict';

  const KH = {};
  const SURUM = '1.6.0';
  /* Botun yüklendiği klasör: tarama okuyucu (ocr/) buradan açılır */
  const KLASOR = ((kok.document && kok.document.currentScript && kok.document.currentScript.src) || '').replace(/[?#].*$/, '').replace(/[^\/]*$/, '');

  /* ---------- Metin ve tarih ---------- */
  function metin(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function buyuk(v) { return metin(v).toLocaleUpperCase('tr'); }
  function iki(n) { return ('0' + n).slice(-2); }
  /* "04/03/2026", "4.3.2026 10:17" -> 20260304 (sıralama için) */
  function gunSayi(t) { const m = String(t || '').match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 0; }
  function tarihDuz(t) { const m = String(t || '').match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/); return m ? iki(m[1]) + '.' + iki(m[2]) + '.' + m[3] : ''; }
  function dosyaNo(v) {
    const m = String(v === null || v === undefined ? '' : v).match(/(\d{4})\s*\/\s*(\d+)/);
    return m ? { yil: m[1], sira: String(+m[2]), no: m[1] + '/' + (+m[2]) } : null;
  }
  KH.dosyaNo = dosyaNo; KH.tarihDuz = tarihDuz;

  /* ---------- İcra dairesi adı ---------- */
  /* "İstanbul Anadolu 2. Banka Alacakları İcra Dairesi", "İST. ANADOLU 2.BANKA ALACAKLARI İCRA MÜD." -> "İSTANBUL ANADOLU 2 BANKA ALACAKLARI" */
  function icraDuz(v) {
    return buyuk(v).replace(/^T\.?\s?C\.?\s+/, '').replace(/^İST\.?\s+/, 'İSTANBUL ')
      .replace(/İCRA\s*(DAİRESİ|MÜDÜRLÜĞÜ|MÜD\.?)?|DAİRESİ|MÜDÜRLÜĞÜ/g, ' ').replace(/[^A-ZÇĞİÖŞÜ0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function mesafe(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) d[i] = [i];
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  /* Ad birebir tutmazsa (yazım hatası) sayıları aynı olan en yakın tek ad; "1. Banka" ile "2. Banka" asla karışmaz */
  function enYakin(liste, aranan) {
    const tam = liste.filter(function (b) { return b.duz === aranan; });
    if (tam.length === 1) return tam[0];
    if (tam.length > 1) return null;
    const sayilar = function (s) { return (s.match(/\d+/g) || []).join(','); };
    const aday = liste.filter(function (b) { return sayilar(b.duz) === sayilar(aranan); })
      .map(function (b) { return { b: b, m: mesafe(b.duz, aranan) }; })
      .filter(function (x) { return x.m <= 3; })
      .sort(function (x, y) { return x.m - y.m; });
    return aday.length && (aday.length === 1 || aday[0].m < aday[1].m) ? aday[0].b : null;
  }
  KH.icraDuz = icraDuz; KH.enYakin = enYakin;

  /* ---------- Evrak türleri ---------- */
  KH.ADIMLAR = [
    'Konut haczi talebi görünmüyor',
    'Haciz talebi sunuldu',
    'İcra mahkemesine yazı yazıldı',
    'Tevzi edildi',
    'Değişik iş kararı geldi',
    'Karar sonrası talimat talebi atıldı',
    'Talimat yazıldı',
    'Talimat dosyası açıldı'
  ];
  const SIRADAKI = [
    'Dosyada taşınır haciz talebi yok; talep atılmalı ya da dosya elle kontrol edilmeli',
    'İcra dairesinin tensip edip icra hukuk mahkemesine yazı yazması bekleniyor',
    'Tevzi bürosunun dosyayı icra hukuk mahkemesine tevzi etmesi bekleniyor',
    'İcra hukuk mahkemesinin değişik iş kararı bekleniyor',
    'Karar dosyaya gelmiş; yeniden haciz talebi atılıp talimat yazılması istenmeli',
    'İcra dairesinin tensip edip talimat yazması bekleniyor',
    'Talimat dairesinin dosyayı kaydedip talimat numarası vermesi bekleniyor',
    'Talimat dosyası açılmış'
  ];

  /*
   * Evrak listesindeki bir satırın süreçteki yeri; süreçle ilgisi yoksa null.
   * Talimat dairesinin cevabı farklı tür adlarıyla gelir ("Dosya Açıldıktan Sisteme Katılan Gelen Talimat Dosyası
   * Evrakı", "Genel Talimat Evrakı"); ortak yanları türde "talimat" geçmesi, gönderenin başka bir icra dairesi
   * olması ve gönderen dosya numarasının (talimat numarası) dolu olmasıdır.
   */
  KH.evrakSinifi = function (e, bizimDaire) {
    const t = buyuk(e.tur), a = buyuk(e.aciklama), g = buyuk(e.gonderen);
    if (/DEĞİŞİK\s+İŞ\s+KARAR/.test(t)) return 'karar';
    if (/TEVZİ\s+FORMU/.test(t)) return 'tevzi';
    if (/İCRA\s+MAHKEMESİNE\s+GÖNDERİLEN/.test(t)) return 'mahkemeYazisi';
    if (/TALİMAT\s+GÖNDERME\s+YAZISI/.test(t)) return 'talimatYazisi';
    if (/HACİZ\s+TALEBİ/.test(t) && /TAŞINIR\s+HACİZ/.test(a)) return 'talep';
    /* Talebin tensibi: "Tensip zaptı", açıklaması "Karar/Kabul" ya da "Karar/Red", eki "Kararla İlişkili Tensip - Genel Haciz Talebi-Taşınır Haciz Talebi, " */
    if (/TENSİP/.test(t) && /TAŞINIR\s+HACİZ/.test(buyuk(e.ekTurleri))) return 'tensip';
    if (/TALİMAT/.test(t) && /İCRA\s+(DAİRESİ|MÜDÜRLÜĞÜ)/.test(g) && dosyaNo(e.gonderenDosyaNo) && (!bizimDaire || icraDuz(g) !== icraDuz(bizimDaire))) return 'talimatDosyasi';
    return null;
  };

  /*
   * Evrak listesinden süreç. Birden çok tur olabileceği için (ikinci adres, yenilenen talep) aşama,
   * en son "İcra Mahkemesine Gönderilen Yazılar" evrakıyla başlayan tura göre belirlenir; önceki
   * turların değişik iş kararları ve talimat dosyaları da listelenir.
   */
  KH.surec = function (evraklar, bizimDaire, ayar) {
    const s = (evraklar || []).map(function (e) { return Object.assign({}, e, { sinif: KH.evrakSinifi(e, bizimDaire), gun: gunSayi(e.tarih) }); })
      .filter(function (e) { return e.sinif; })
      .sort(function (a, b) { return a.gun - b.gun; });
    const al = function (k) { return s.filter(function (e) { return e.sinif === k; }); };
    const son = function (l) { return l.length ? l[l.length - 1] : null; };
    const ilkSonra = function (l, gun) { return l.find(function (e) { return e.gun >= gun; }) || null; };
    const r = { adim: 0, evrak: {}, kararlar: al('karar'), tevziler: al('tevzi'), talimatDosyalari: al('talimatDosyasi'), talimatYazilari: al('talimatYazisi'), talepler: al('talep'), notlar: [] };
    const sonYazi0 = son(al('mahkemeYazisi'));
    /*
     * ayar.yeniTur: dosyadaki bütün kararlardan sonra gelmiş, konut haczine ait olduğu içeriğinden doğrulanmış bir
     * tevzi formunun günü. Bazı dosyalarda yeni tur, listede mahkeme yazısı görünmeden doğrudan tevzi formuyla başlar.
     */
    const yeniTur = ayar && ayar.yeniTur ? ayar.yeniTur : 0;
    const M = yeniTur ? null : sonYazi0;
    const bas = yeniTur || (M ? M.gun : 0);
    /* Tevzi formu yalnız mahkeme yazısından sonra geldiyse bu sürece aittir (dosyada başka davaların tevzi formu da olabilir) */
    const V = bas ? ilkSonra(r.tevziler, bas) : null;
    const K = bas ? ilkSonra(r.kararlar, bas) : son(r.kararlar);
    /* Son karardan ve son mahkeme yazısından sonra gelen tevzi formu: yeni bir turun başlangıcı olabilir, içeriği okunarak doğrulanır */
    const sonKarar = son(r.kararlar), sonTevzi = son(r.tevziler);
    r.sonrakiTevzi = !yeniTur && sonKarar && sonTevzi && sonTevzi.gun > sonKarar.gun && sonTevzi.gun > (sonYazi0 ? sonYazi0.gun : 0) ? sonTevzi : null;
    /*
     * Talimat yazısı ve talimat dosyası, sürecin mahkeme aşamasından (karar, o yoksa mahkeme yazısı) sonra geldiyse
     * bu sürece aittir. Mahkeme aşaması hiç yoksa talimat doğrudan yazılmıştır (bazı daireler konut tespitini
     * talimat dairesine bırakır): süreç yine 6. ya da 7. adımdadır, karar sütunları boş kalır.
     */
    const esik = K ? K.gun : bas;
    const G = ilkSonra(r.talimatYazilari, esik);
    const C = ilkSonra(r.talimatDosyalari, G ? G.gun : esik);
    /* Turu başlatan talep: mahkeme yazısından (yoksa talimat yazısından) önceki son taşınır haciz talebi; ikisi de yoksa son talep */
    const once = function (gun) { return son(r.talepler.filter(function (e) { return e.gun <= gun; })); };
    const T1 = (bas ? once(bas) : G ? once(G.gun) : son(r.talepler)) || r.talepler[0] || null;
    const T2 = K ? r.talepler.find(function (e) { return e.gun >= K.gun && e !== T1; }) || null : null;
    r.evrak = { talep: T1, mahkemeYazisi: M, tevzi: V, karar: K, kararSonrasiTalep: T2, talimatYazisi: G, talimatDosyasi: C };
    r.adim = C ? 7 : G ? 6 : T2 ? 5 : K ? 4 : V ? 3 : M ? 2 : r.talepler.length ? 1 : 0;
    /* Bekleyen talebin (1. ve 5. adım) tensibi: aynı tür talebe ait, talepten sonraki ilk tensip zaptı */
    const bekleyen = r.adim === 1 ? T1 : r.adim === 5 ? T2 : null;
    if (bekleyen) {
      const talimatMi = function (v) { return /TAŞINIR\s+HACİZ\s+TALİMAT/.test(buyuk(v)); };
      const tensipler = al('tensip').filter(function (e) { return e.gun >= bekleyen.gun; });
      const tn = tensipler.find(function (e) { return talimatMi(e.ekTurleri) === talimatMi(bekleyen.aciklama); }) || tensipler[0] || null;
      const a = tn ? buyuk(tn.aciklama) : '';
      const sonuc = !tn ? '' : /RED/.test(a) && !/KABUL/.test(a) ? 'RED' : /KABUL/.test(a) ? 'KABUL' : '';
      r.tensip = tn ? { sonuc: sonuc, tarih: tarihDuz(tn.tarih) } : null;
      if (sonuc === 'RED') {
        r.adimAdi = r.adim === 1 ? 'Haciz talebi reddedildi' : 'Karar sonrası talep reddedildi';
        r.siradaki = 'İcra dairesi talebi reddetmiş (' + r.tensip.tarih + ' tensip zaptı); gerekçeye bakıp yeniden talep atılmalı';
      } else if (sonuc === 'KABUL') {
        r.siradaki = 'Talep kabul edilmiş (' + r.tensip.tarih + '); icra dairesinin ' + (r.adim === 5 || talimatMi(bekleyen.aciklama) ? 'talimat yazması' : 'icra hukuk mahkemesine yazı yazması') + ' bekleniyor';
      } else r.siradaki = 'İcra dairesinin talebi tensip etmesi bekleniyor';
    }
    if (!K && r.kararlar.length) r.notlar.push('Dosyadaki değişik iş kararı önceki bir konut haczi sürecine ait; yeni süreç ' + r.adim + '. adımda');
    if (r.kararlar.length > 1) r.notlar.push('Dosyada ' + r.kararlar.length + ' değişik iş kararı var');
    if (!K && (G || C)) r.notlar.push(bas ? 'Talimat, son mahkeme yazısının kararı dosyaya gelmeden yazılmış' : 'Talimat, değişik iş kararı alınmadan doğrudan yazılmış');
    /* Son talimat yazısından da sonra atılmış, karşılığı henüz görünmeyen talep (talimatın yenilenmesi ya da yeni adres) */
    const sonTalep = son(r.talepler), sonYazi = son(r.talimatYazilari);
    if (r.adim >= 6 && sonTalep && sonYazi && sonTalep.gun > sonYazi.gun) r.notlar.push('Son talimat yazısından sonra yeni taşınır haciz talebi var (' + tarihDuz(sonTalep.tarih) + '); yeni bir konut haczi talebiyse o süreç 1. adımdadır');
    return r;
  };

  /* ---------- Değişik iş kararı ---------- */
  /*
   * İki biçim görüldü:
   *   "ESAS NO : 2030/77 D.İş / KARAR NO : 2030/91 / İCRA DOSYA NO : … 2030/1234 Esas / KONU : … / KARAR TARİHİ : 14/01/2030 … KARAR: 1-… ONAYLANMASINA"
   *   "ESAS NO : 2030/77 D.İş / KARAR NO : 2030/91 / … İcra Dairesi : 2030/1234 … GEREĞİ DÜŞÜNÜLDÜ: … İCRA MÜDÜRLÜĞÜ KARARININ ONAYLANMASINA"
   * Kararın gerekçesi kanun maddesini ("…kararın onaylanmasına kesin olarak karar verir…") aktardığı için sonuç
   * yalnız hüküm bölümünde (son "KARAR:" / "HÜKÜM" başlığından, yoksa "GEREĞİ DÜŞÜNÜLDÜ"den sonra) aranır.
   * Hükümde hem onay hem kaldırma ya da ret varsa sonuç "KISMEN ONAYLANDI" olur. Sonucun dayandığı hüküm cümlesi
   * (hukum) ve onaylanmayan kararda gerekçenin sonu (gerekce) karar listesine yazılmak üzere ayrılır.
   */
  /* Tırnak içindeki uzun bölümler (kanun metni aktarmaları) sonuç aranırken dışarıda tutulur */
  function tirnaksiz(t) { return String(t).replace(/["“”«»][^"“”«»]{20,}?["“”«»]/g, ' '); }
  /* Excel'e yazılacak alıntı: boşluklar sadeleşir, 11 haneli numaralar (kimlik no) gizlenir */
  function alinti(t) { return metin(t).replace(/(^|\D)\d{11}(?!\d)/g, '$1***********'); }
  KH.kararCoz = function (ham) {
    const s = String(ham || '');
    const B = s.toLocaleUpperCase('tr');
    const r = { mahkeme: '', esasNo: '', kararNo: '', icraNo: '', konu: '', talepTarihi: '', kararTarihi: '', sonuc: '', kesin: false, konutMu: false };
    const no = function (m) { return m ? m[1] + '/' + (+m[2]) : ''; };
    /* Etiketler satır başında aranır: üst bilgideki "Esas-Karar No: 2030/77 D.İş - 2030/91" satırı "KARAR NO" ile karışmasın */
    r.esasNo = no(B.match(/(?:^|\n)[ \t]*ESAS\s*NO[ \t]*:?[ \t]*(\d{4})\s*\/\s*(\d+)/));
    r.kararNo = no(B.match(/(?:^|\n)[ \t]*KARAR\s*NO[ \t]*:?[ \t]*(\d{4})\s*\/\s*(\d+)/));
    if (!r.esasNo || !r.kararNo) {
      const m = B.match(/ESAS\s*-\s*KARAR\s*NO\s*:?\s*(\d{4})\s*\/\s*(\d+)\s*(?:D\.?\s*İŞ)?\s*-\s*(\d{4})\s*\/\s*(\d+)/);
      if (m) { r.esasNo = r.esasNo || m[1] + '/' + (+m[2]); r.kararNo = r.kararNo || m[3] + '/' + (+m[4]); }
    }
    r.icraNo = no(B.match(/İCRA\s+DOSYA\s+NO\s*:?[^\n]*?(\d{4})\s*\/\s*(\d+)/) || B.match(/İCRA\s+(?:DAİRESİ|MÜDÜRLÜĞÜ)\s*:\s*(\d{4})\s*\/\s*(\d+)/));
    r.talepTarihi = tarihDuz((B.match(/TALEP\s+TARİHİ\s*:?\s*(\d{1,2}[\/.]\d{1,2}[\/.]\d{4})/) || [])[1]);
    r.kararTarihi = tarihDuz((B.match(/KARAR\s+TARİHİ\s*:?\s*(\d{1,2}[\/.]\d{1,2}[\/.]\d{4})/) || [])[1]);
    r.konu = metin((s.match(/(?:^|\n)\s*KONU\s*:\s*([^\n]+)/) || [])[1]);
    const mh = B.match(/T\.\s?C\.\s+([A-ZÇĞİÖŞÜ0-9 .\t\n]{0,80}?İCRA\s+HUKUK\s+MAHKEMESİ)/);
    r.mahkeme = mh ? metin(mh[1]) : '';
    let bas = -1, x;
    const re = /(?:^|\n)[ \t]*(?:KARAR|HÜKÜM|H\s*Ü\s*K\s*Ü\s*M)[ \t]*[:\/;]/g;
    while ((x = re.exec(B))) bas = x.index;
    /* baslikli: hüküm ayrı bir başlığın altında, bölge yalnız hükümdür. Başlık yoksa bölge gerekçeyi de içerir */
    const baslikli = bas >= 0, gd = B.lastIndexOf('GEREĞİ DÜŞÜNÜLDÜ');
    if (bas < 0) bas = gd;
    const zS = tirnaksiz(bas >= 0 ? s.slice(bas) : s.slice(-900));
    const zB = zS.toLocaleUpperCase('tr'), esBoy = zS.length === zB.length;
    /* Sonuç sözcüğünün bölgedeki son geçişi (son) ve asıl metinde büyük harfle yazılmış son geçişi (buy) */
    const gecis = function (kaynak) {
      const k = new RegExp(kaynak, 'g'), y = { son: null, buy: null };
      let m;
      while ((m = k.exec(zB))) {
        const g = { i: m.index, boy: m[0].length };
        y.son = g;
        if (esBoy && zS.substr(g.i, g.boy) === m[0]) y.buy = g;
      }
      return y;
    };
    const g = { O: gecis('ONAYLANMASINA'), K: gecis('KALDIRILMASINA'), R: gecis('REDDİNE'), B: gecis('KABULÜNE') };
    /*
     * Başlıksız kararda gerekçe kanun metnini tırnaksız da aktarabilir ("…kararın onaylanmasına, aksi halde
     * kaldırılmasına…"). Hüküm büyük harfle yazıldığı için büyük harfli bir sonuç sözcüğü varsa yalnız onlar sayılır.
     */
    const yalnizBuyuk = !baslikli && Object.keys(g).some(function (a) { return g[a].buy; });
    const O = yalnizBuyuk ? g.O.buy : g.O.son, K = yalnizBuyuk ? g.K.buy : g.K.son, R = yalnizBuyuk ? g.R.buy : g.R.son, Kb = yalnizBuyuk ? g.B.buy : g.B.son;
    const ilk = function (k) { const m = zB.match(k); return m ? { i: m.index, boy: m[0].length } : null; };
    const yetki = ilk(/YETKİSİZLİ[ĞK][A-ZÇĞİÖŞÜ]*/), gorev = ilk(/GÖREVSİZLİ[ĞK][A-ZÇĞİÖŞÜ]*/), yerYok = ilk(/YER\s+OLMADIĞINA/);
    let dayanak = [];
    if (O && (K || R)) {
      if (baslikli || /KISMEN/.test(zB)) { r.sonuc = 'KISMEN ONAYLANDI'; dayanak = [O, K || R]; }
      else {
        /* Gerekçe ile hüküm iç içe ve iki ifade de var: hüküm sonda olduğu için son geçen esas alınır, elle bakılması istenir */
        const red = K && R ? (K.i > R.i ? K : R) : K || R;
        r.belirsiz = true;
        if (O.i > red.i) { r.sonuc = 'ONAYLANDI'; dayanak = [O]; }
        else { r.sonuc = red === K ? 'KALDIRILDI' : 'REDDEDİLDİ'; dayanak = [red]; }
      }
    }
    else if (O) { r.sonuc = 'ONAYLANDI'; dayanak = [O]; }
    else if (K) { r.sonuc = 'KALDIRILDI'; dayanak = [K]; }
    else if (yetki || gorev) { r.sonuc = yetki ? 'YETKİSİZLİK' : 'GÖREVSİZLİK'; dayanak = [yetki || gorev]; }
    else if (R) { r.sonuc = 'REDDEDİLDİ'; dayanak = [R]; }
    /* Talep onay talebidir: hükümde yalnız "talebin kabulüne" yazıyorsa karar onaylanmıştır */
    else if (Kb) { r.sonuc = /KISMEN\s+KABUL/.test(zB) ? 'KISMEN ONAYLANDI' : 'ONAYLANDI'; dayanak = [Kb]; }
    else if (yerYok) { r.sonuc = 'KARAR VERİLMESİNE YER OLMADIĞINA'; dayanak = [yerYok]; }
    /* Hüküm cümlesi: sonuç sözcüğünün satırı, sözcükte biter; uzunsa son 300 karakteri */
    const kaynak = esBoy ? zS : zB;
    const cumle = function (y) {
      const a = kaynak.lastIndexOf('\n', y.i) + 1;
      const t = alinti(kaynak.slice(a, y.i + y.boy)).replace(/^(?:(?:KARAR|HÜKÜM|H\s*Ü\s*K\s*Ü\s*M)\s*[:\/;]|GEREĞİ\s+DÜŞÜNÜLDÜ\s*[:;]?)\s*/i, '').replace(/^\d{1,2}\s*[-).:]\s*/, '');
      return t.length > 300 ? '…' + t.slice(-300).replace(/^\S*\s/, '') : t;
    };
    r.hukum = dayanak.map(cumle).filter(function (t, i, l) { return t && l.indexOf(t) === i; }).join(' | ');
    /* Onaylanmayan kararda gerekçenin sonu (somut olay değerlendirmesi); yalnız hüküm ayrı başlıktaysa ayrılabilir */
    r.gerekce = '';
    if (r.sonuc && r.sonuc !== 'ONAYLANDI' && baslikli && gd >= 0 && gd < bas) {
      const ham = alinti(tirnaksiz(s.slice(gd + 'GEREĞİ DÜŞÜNÜLDÜ'.length, bas))).replace(/^[:;.\s]+/, '');
      r.gerekce = ham.length > 350 ? '…' + ham.slice(-350).replace(/^[^.]{0,150}\.\s+/, '') : ham;
    }
    /* Kaldırmanın sebebi adresin konut sayılmaması mı (kanun metnindeki "konut olmadığının anlaşılması halinde" sayılmaz) */
    r.konutDegil = /KONUT\s+OLMADIĞI(?!NIN\s+ANLAŞILMASI\s+HAL)|KONUT\s+(?:NİTELİĞİ|VASFI)[A-ZÇĞİÖŞÜ]*\s+(?:OLMADIĞI|BULUNMADIĞI|TAŞIMADIĞI)|İŞ\s?YERİ\s+(?:OLDUĞU|NİTELİĞİ|VASFI)/
      .test(buyuk(baslikli ? zB + ' ' + r.gerekce : r.hukum));
    r.kesin = /KESİN/.test(zB);
    r.konutMu = /KONUT/.test(B) || /79\s*\/\s*A/.test(B);
    return r;
  };

  /* ---------- Şablon UDF verisi ---------- */
  const COZ = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': '\'', '&amp;': '&' };
  function xmlCoz(s) { return String(s).replace(/&(lt|gt|quot|apos|amp);/g, function (m) { return COZ[m]; }).replace(/&#(x?)([0-9a-fA-F]+);/g, function (m, x, d) { return String.fromCodePoint(parseInt(d, x ? 16 : 10)); }); }
  function xmlKac(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); }
  /* content.xml'in <data> bölümündeki alanlar: { alanAdi: 'değer' } (aynı ad yinelenirse ilk dolu değer) */
  KH.udfVeri = function (xml) {
    const d = String(xml || ''), i = d.indexOf('<data'), o = {};
    if (i < 0) return o;
    d.slice(i).replace(/<([A-Za-z_][\w.\-]*)>([^<]*)<\/\1>/g, function (m, a, v) { const t = metin(xmlCoz(v)); if (t && o[a] === undefined) o[a] = t; return m; });
    return o;
  };
  KH.udfIcerik = function (xml) {
    const m = String(xml || '').match(/<content>([\s\S]*?)<\/content>/);
    return (m ? m[1] : String(xml || '')).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  };

  /* Tevzi formu: mahkeme ve esas no. Şablon alanlarından, yoksa düz yazıdaki etiketlerden okunur */
  KH.tevziCoz = function (xml) {
    const v = KH.udfVeri(xml), T = KH.udfIcerik(xml);
    const etiket = function (k) { const m = T.match(new RegExp('(?:^|\\n)[ \\t]*' + k + '[ \\t]*:[ \\t]*([^\\n\\t]+)')); return m ? metin(m[1]) : ''; };
    const r = {
      mahkeme: v.ilIlceMahkemeAdi || etiket('TEVZİ EDİLEN MAHKEME'),
      esasNo: (dosyaNo(v.kayitNo || etiket('ESAS NO')) || {}).no || '',
      tevziNo: (dosyaNo(v.tevziNo || etiket('TEVZİ NO')) || {}).no || '',
      davaTuru: v.davaTuru || etiket('DAVA TÜRÜ'),
      acilisTarihi: tarihDuz(v.acilisTarihi || etiket('AÇILIŞ TARİHİ'))
    };
    if (/^(ilIlceMahkemeAdi|kayitNo)$/.test(r.mahkeme)) r.mahkeme = '';
    r.konutMu = /KONUT|79\s*\/\s*A/.test(buyuk(r.davaTuru));
    return r;
  };

  /* Talimat gönderme yazısının muhatabı: dosya numarası satırından sonraki "İCRA TEVZİ BÜROSU'NE" + "MERKEZ / İL" -> "MERKEZ / İL (İCRA TEVZİ BÜROSU)" */
  KH.talimatYeri = function (ham) {
    const sat = String(ham || '').split(/\n/).map(metin);
    const i = sat.findIndex(function (x) { return /\d{4}\s*\/\s*\d+\s*ESAS/i.test(x); });
    if (i < 0) return '';
    const blok = [];
    for (let j = i + 1; j < sat.length && blok.length < 3; j++) {
      const x = sat[j];
      if (!x) continue;
      if (/^(İLGİ|ALACAKLI|VEKİLİ|BORÇLU|KONU)(?![A-ZÇĞİÖŞÜ])/.test(buyuk(x))) break;
      if (/^\d{1,2}[\/.]\d{1,2}[\/.]\d{4}$/.test(x)) continue;
      blok.push(x.replace(/['’]\s*(N[EA]|[EA])$/i, ''));
    }
    return blok.length === 2 ? blok[1] + ' (' + blok[0] + ')' : blok.join(', ');
  };

  /* ---------- Sonuç satırı ---------- */
  /* Excel'e ve panele yazılacak özet; okunan: { kararlar: [{evrak, coz}], tevzi: coz, talimatYeri } */
  KH.ozetle = function (surec, okunan) {
    okunan = okunan || {};
    const ev = surec.evrak, t = function (e) { return e ? tarihDuz(e.tarih) : ''; };
    const o = { adim: surec.adim, adimAdi: surec.adimAdi || KH.ADIMLAR[surec.adim], siradaki: surec.siradaki || SIRADAKI[surec.adim], notlar: surec.notlar.slice() };
    const disler = (okunan.kararlar || []).map(function (k) {
      const c = k.coz || {}, e = k.evrak || {};
      const d = { mahkeme: metin(e.gonderen) || c.mahkeme || '', esasNo: c.esasNo || (dosyaNo(e.gonderenDosyaNo) || {}).no || '', kararNo: c.kararNo || '', kararTarihi: c.kararTarihi || '', sonuc: c.sonuc || '', evrakTarihi: tarihDuz(e.tarih) };
      /* Karar listesi için: sonucun dayandığı hüküm cümlesi ve onaylanmayan kararda gerekçenin sonu */
      if (c.hukum) d.hukum = c.hukum;
      if (c.gerekce) d.gerekce = c.gerekce;
      /* Yalnız karar sorgusunda bilerek açılmayan önceki tur kararı */
      if (k.okunmadi) { d.sonuc = 'OKUNMADI'; return d; }
      if (k.okunamadi) o.notlar.push('Değişik iş kararı okunamadı (' + d.evrakTarihi + '); mahkeme ve esas no evrak listesinden alındı');
      else if (!c.sonuc) o.notlar.push('Değişik iş kararının sonucu okunamadı (' + d.esasNo + '); elle bakın');
      if (c.esasNo && e.gonderenDosyaNo && (dosyaNo(e.gonderenDosyaNo) || {}).no !== c.esasNo) o.notlar.push('Karardaki esas no (' + c.esasNo + ') evrak listesindekinden (' + e.gonderenDosyaNo + ') farklı');
      if (!k.okunamadi && c.esasNo && !c.konutMu) o.notlar.push('Değişik iş kararı (' + c.esasNo + ') konut haczi kararı gibi görünmüyor; elle bakın');
      if (c.icraNo && okunan.anaNo && c.icraNo !== okunan.anaNo) o.notlar.push('Değişik iş kararında (' + c.esasNo + ') yazan icra dosya no ' + c.icraNo + ', ana dosyadan farklı; elle bakın');
      if (c.sonuc === 'KALDIRILDI') o.notlar.push('Mahkeme konutta haciz kararını kaldırmış (' + d.esasNo + ')' + (c.konutDegil ? ': adres konut sayılmamış' : '; sebebi için hükme ve gerekçeye bakın'));
      if (c.sonuc === 'REDDEDİLDİ') o.notlar.push('Mahkeme talebi reddetmiş (' + d.esasNo + ')');
      if (c.sonuc === 'KISMEN ONAYLANDI') o.notlar.push('Mahkeme kararı kısmen onaylamış (' + d.esasNo + '); neyin onaylandığına hükümden bakın');
      if (c.sonuc === 'YETKİSİZLİK' || c.sonuc === 'GÖREVSİZLİK') o.notlar.push('Mahkeme ' + (c.sonuc === 'YETKİSİZLİK' ? 'yetkisizlik' : 'görevsizlik') + ' kararı vermiş (' + d.esasNo + '); dosyanın gönderildiği mahkemeye bakın');
      if (c.belirsiz) o.notlar.push('Değişik iş kararında (' + d.esasNo + ') hem onay hem kaldırma ya da ret ifadesi geçiyor; sonuç son ifadeye göre yazıldı, elle bakın');
      return d;
    });
    /* Karar henüz yoksa (3. adım) değişik iş dosyası tevzi formundan bilinir; önceki turların kararlarının önüne yazılır */
    if (okunan.tevzi && (okunan.tevzi.mahkeme || okunan.tevzi.esasNo)) {
      disler.unshift({ mahkeme: okunan.tevzi.mahkeme, esasNo: okunan.tevzi.esasNo, kararNo: '', kararTarihi: '', sonuc: 'KARAR BEKLENİYOR', evrakTarihi: '' });
      if (okunan.tevzi.davaTuru && !okunan.tevzi.konutMu) o.notlar.push('Tevzi formundaki dava türü konut haczi değil: ' + okunan.tevzi.davaTuru);
    }
    o.disler = disler;
    /* Aynı talimat dosyasından birden çok evrak gelebilir: daire + numara başına tek satır (ilk gelen evrakın tarihiyle); sürecin talimatı en üstte */
    o.talimatlar = [];
    (ev.talimatDosyasi ? [ev.talimatDosyasi] : []).concat(surec.talimatDosyalari).forEach(function (e) {
      const t1 = { daire: metin(e.gonderen), dosyaNo: (dosyaNo(e.gonderenDosyaNo) || {}).no || metin(e.gonderenDosyaNo), tarih: tarihDuz(e.tarih) };
      if (!o.talimatlar.some(function (x) { return icraDuz(x.daire) === icraDuz(t1.daire) && x.dosyaNo === t1.dosyaNo; })) o.talimatlar.push(t1);
    });
    o.talimatYeri = okunan.talimatYeri || '';
    o.tarihler = [t(ev.talep), t(ev.mahkemeYazisi), t(ev.tevzi), t(ev.karar), t(ev.kararSonrasiTalep), t(ev.talimatYazisi), t(ev.talimatDosyasi)];
    return o;
  };

  KH.BASLIKLAR = ['İcra Dairesi', 'Ana Dosya No', 'Listedeki Bilgi', 'Aşama', 'Durum', 'D.İş Mahkemesi', 'D.İş Esas No', 'D.İş Karar No', 'Karar Tarihi', 'Karar Sonucu',
    'Talimat Dairesi', 'Talimat Dosya No', 'Talimat Yazılan Yer', '1 Talep', '2 Mahkemeye Yazı', '3 Tevzi', '4 Değişik İş Kararı', '5 Karar Sonrası Talep', '6 Talimat Yazısı', '7 Talimat Dosyası', 'İsimle Arama', 'Borçlunun Diğer Talimat Dosyaları', 'Banka Cevapları', 'Not'];
  const GENISLIK = [44, 14, 28, 30, 52, 38, 14, 14, 13, 16, 38, 16, 34, 12, 12, 12, 12, 12, 12, 12, 44, 60, 60, 60];

  /* Dosyanın talimat dosyaları: evrak listesindekiler + isimle aramada bulunup bu dosyaya ait olduğu doğrulananlar */
  KH.talimatBirlesik = function (s) {
    const l = ((s && s.ozet && s.ozet.talimatlar) || []).slice();
    ((s && s.isim && s.isim.talimatlar) || []).forEach(function (t) {
      if (!l.some(function (x) { return icraDuz(x.daire) === icraDuz(t.daire) && x.dosyaNo === t.dosyaNo; })) l.push({ daire: t.daire, dosyaNo: t.dosyaNo, tarih: t.acilis });
    });
    return l;
  };

  /* Bir kaydın Excel satırı. s: dosyaSorgula sonucu (ya da hata/atlama), varsa isimle arama sonucu s.isim. Liste sırası ve satır sayısı korunur */
  KH.satir = function (k, s, b) {
    const bos = function (n) { const a = []; for (let i = 0; i < n; i++) a.push(''); return a; };
    const bas = [k.daire, k.no, k.bilgi || ''], banka = KH.bankaOzeti(b);
    if (!s) return bas.concat(bos(19), [banka, b ? 'Aşama sorgulanmadı' : 'Sorgulanmadı']);
    if (!s.ozet) return bas.concat([s.durum || '', s.mesaj || ''], bos(17), [banka, (s.notlar || []).join('; ')]);
    const o = s.ozet, im = s.isim || null, cok = function (l, f) { return l.map(f).filter(function (x, i) { return x || l.length > 1; }).join('\n'); };
    const talimatlar = KH.talimatBirlesik(s), tarihler = o.tarihler.slice();
    let asama = o.adim + ' - ' + o.adimAdi, siradaki = o.siradaki;
    /* Talimat yazılmış, ana dosyaya henüz evrak gelmemiş ama talimat dosyası isimle bulunmuşsa süreç fiilen 7. adımdadır */
    const yeni = im ? im.talimatlar.filter(function (t) { return t.yeni; }) : [];
    if (o.adim === 6 && yeni.length) {
      asama = '7 - ' + KH.ADIMLAR[7];
      siradaki = 'Talimat dosyası açılmış (isimle aramayla bulundu; ana dosyaya henüz evrak gelmemiş)';
      tarihler[6] = yeni[0].acilis || '';
    }
    return bas.concat([asama, siradaki,
      cok(o.disler, function (d) { return d.mahkeme; }), cok(o.disler, function (d) { return d.esasNo ? d.esasNo + ' D.İş' : ''; }),
      cok(o.disler, function (d) { return d.kararNo; }), cok(o.disler, function (d) { return d.kararTarihi; }), cok(o.disler, function (d) { return d.sonuc; }),
      cok(talimatlar, function (t) { return t.daire; }), cok(talimatlar, function (t) { return t.dosyaNo; }), o.talimatYeri],
      tarihler, [im ? im.durum + (im.notlar && im.notlar.length ? ' (' + im.notlar.join('; ') + ')' : '') : '', KH.digerMetni(im), banka,
        o.notlar.concat(s.dosyaDurum && !/^AÇIK$/.test(buyuk(s.dosyaDurum)) ? ['Dosya durumu: ' + s.dosyaDurum] : [])
          .concat(s.yalnizKarar ? ['Yalnız karar sorgulandı: tevzi formu, talimat yazısı ve önceki kararlar okunmadı'] : []).join('; ')]);
  };

  /* ---------- Karar listesi (sade Excel) ---------- */
  /*
   * "Haciz kararı onaylanmış mı" sorusunun dökümü: değişik iş kararı başına bir satır. Aynı sorgunun kayıtlı
   * sonuçlarından üretilir, ayrıca istek gitmez. "Süreç" sütunu kararın dosyadaki güncel tura mı, önceki bir tura mı
   * ait olduğunu söyler; güncel turun kararı yoksa dosya "KARAR YOK" satırıyla ve aşamasıyla listelenir.
   */
  KH.KARAR_BASLIKLAR = ['İcra Dairesi', 'Dosya No', 'Listedeki Bilgi', 'D.İş Mahkemesi', 'D.İş Esas No', 'D.İş Karar No', 'Karar Tarihi', 'Karar Sonucu', 'Süreç', 'Hüküm (karardan)', 'Gerekçe (onaylanmayanlarda)', 'Not'];
  const KARAR_GENISLIK = [44, 14, 28, 38, 14, 14, 13, 24, 10, 70, 70, 60];
  const KARAR_SIRA = ['ONAYLANDI', 'KISMEN ONAYLANDI', 'KALDIRILDI', 'REDDEDİLDİ', 'YETKİSİZLİK', 'GÖREVSİZLİK', 'KARAR VERİLMESİNE YER OLMADIĞINA', 'SONUÇ OKUNAMADI', 'KARAR BEKLENİYOR', 'KARAR YOK', 'DOSYA BULUNAMADI', 'SORGULANMADI'];

  KH.kararSatirlari = function (k, s) {
    const bas = [k.daire, k.no, k.bilgi || ''];
    const tek = function (sonuc, surec, not) { return bas.concat(['', '', '', '', sonuc, surec, '', '', not || '']); };
    if (!s) return [tek('SORGULANMADI', '', '')];
    if (!s.ozet) return [tek(buyuk(s.durum || 'Hata'), '', s.mesaj || (s.notlar || []).join('; '))];
    const o = s.ozet, guncelTarih = (o.tarihler || [])[3] || '';
    const notlar = (o.notlar || []).concat(s.dosyaDurum && !/^AÇIK$/.test(buyuk(s.dosyaDurum)) ? ['Dosya durumu: ' + s.dosyaDurum] : []);
    /* Güncel turun kararı: sürecin 4. adım evrakıyla aynı gün dosyaya gelen karar; tevzi formundan bilinen, kararı bekleyen dosya da günceldir */
    const l = (o.disler || []).map(function (d) {
      const guncel = (d.sonuc === 'KARAR BEKLENİYOR' && !d.evrakTarihi) || (!!d.evrakTarihi && d.evrakTarihi === guncelTarih);
      return bas.concat([d.mahkeme || '', d.esasNo ? d.esasNo + ' D.İş' : '', d.kararNo || '', d.kararTarihi || '', d.sonuc || 'SONUÇ OKUNAMADI', guncel ? 'Güncel' : 'Önceki', d.hukum || '', d.gerekce || '', '']);
    });
    /* Güncel turun kararı yok: tevzi edilmişse (3. adım) karar bekleniyor, değilse süreç karar aşamasına gelmemiş */
    if (!l.some(function (r) { return r[8] === 'Güncel'; })) l.unshift(tek(o.adim === 3 ? 'KARAR BEKLENİYOR' : 'KARAR YOK', 'Güncel', o.adim + ' - ' + o.adimAdi + ': ' + o.siradaki));
    /* Dosyaya ait notlar ilk satıra yazılır */
    l[0][11] = [l[0][11]].concat(notlar).filter(Boolean).join('; ');
    return l;
  };

  /* Dosya başına (listede yinelenen bir kez) güncel turun karar sonucu: [['ONAYLANDI', 12], ['KALDIRILDI', 2], …] */
  KH.kararSayim = function (kayitlar, sonuclar) {
    const say = {}, gorulen = {};
    kayitlar.forEach(function (x) {
      if (gorulen[x.anahtar]) return;
      gorulen[x.anahtar] = true;
      const st = KH.kararSatirlari(x, sonuclar[x.anahtar]);
      const g = (st.find(function (r) { return r[8] === 'Güncel'; }) || st[0])[7];
      say[g] = (say[g] || 0) + 1;
    });
    const yer = function (a) { const i = KARAR_SIRA.indexOf(a); return i < 0 ? KARAR_SIRA.length : i; };
    return Object.keys(say).sort(function (a, b) { return yer(a) - yer(b) || (a < b ? -1 : 1); }).map(function (a) { return [a, say[a]]; });
  };
  KH.kararSayimMetni = function (sayim) { return sayim.map(function (x) { return x[0] + ' ' + x[1]; }).join(' · '); };

  /*
   * Güncel turun kararı henüz gelmemiş mi (yeniden sorgulanmaya değer mi). Talimatı mahkeme aşaması olmadan doğrudan
   * yazılmış dosyada karar beklenmez; bulunamayan, atlanan ve kararı okunamayan dosyalar da bekleyen sayılmaz.
   */
  KH.kararBekliyor = function (s) {
    if (!s || !s.ozet) return false;
    const o = s.ozet;
    if (o.adim >= 6 && !(o.tarihler || [])[1]) return false;
    const st = KH.kararSatirlari({ daire: '', no: '' }, s);
    const g = (st.find(function (r) { return r[8] === 'Güncel'; }) || st[0])[7];
    return g === 'KARAR YOK' || g === 'KARAR BEKLENİYOR';
  };
  /*
   * Dosya bu çalıştırmada sorgulanmalı mı. ayar: { atla: kayıtlı sonucu olanları yeniden sorgulama,
   * yalnizKarar: yalnız karar sorgusu, bekleyen: kararı henüz gelmemiş olanları yine de yeniden sorgula }.
   * Tam sorgu için yalnız karar sorgusundan kalan kayıt yeterli değildir; tersi yeterlidir.
   */
  KH.sorguGerekli = function (s, ayar) {
    ayar = ayar || {};
    if (!s || !ayar.atla) return true;
    if (!ayar.yalnizKarar && s.yalnizKarar) return true;
    return !!ayar.bekleyen && KH.kararBekliyor(s);
  };

  /* Karar listesi kitabı: "Karar Sonuçları" (karar başına satır) ve "Özet" (sonuç başına dosya sayısı) */
  KH.kararExcel = async function (kayitlar, sonuclar) {
    const gorulen = {};
    let satirlar = [];
    kayitlar.forEach(function (x) {
      if (gorulen[x.anahtar]) return;
      gorulen[x.anahtar] = true;
      satirlar = satirlar.concat(KH.kararSatirlari(x, sonuclar[x.anahtar]));
    });
    const sayim = KH.kararSayim(kayitlar, sonuclar);
    const toplam = sayim.reduce(function (t, x) { return t + x[1]; }, 0);
    return KH.kitapYaz([
      { ad: 'Karar Sonuçları', xml: KH.sayfaXml(KH.KARAR_BASLIKLAR, KARAR_GENISLIK, satirlar, 2) },
      { ad: 'Özet', xml: KH.sayfaXml(['Karar Sonucu (güncel tur)', 'Dosya Sayısı'], [36, 14], sayim.concat([['TOPLAM', toplam]]), 0, 4) }
    ]);
  };

  /* ---------- Zip (xlsx ve UDF) ---------- */
  const CRC = (function () { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function akisla(bayt, akim) { return new Uint8Array(await new Response(new Blob([bayt]).stream().pipeThrough(akim)).arrayBuffer()); }
  function zipOku(bayt) {
    const dv = new DataView(bayt.buffer, bayt.byteOffset, bayt.byteLength);
    let e = bayt.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Dosya zip değil');
    const adet = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    const g = [];
    for (let i = 0; i < adet; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Zip dizini bozuk');
      const yontem = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true), sb = dv.getUint32(p + 20, true), hb = dv.getUint32(p + 24, true);
      const al = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const ad = new TextDecoder().decode(bayt.subarray(p + 46, p + 46 + al));
      const bas = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      g.push({ ad: ad, yontem: yontem, crc: crc, sikili: bayt.subarray(bas, bas + sb), hamBoy: hb });
      p += 46 + al + el + cl;
    }
    return g;
  }
  async function girdiMetni(g) {
    const b = g.yontem === 0 ? g.sikili : await akisla(g.sikili, new DecompressionStream('deflate-raw'));
    return new TextDecoder().decode(b);
  }
  async function girdiBayt(g) { return g.yontem === 0 ? g.sikili : akisla(g.sikili, new DecompressionStream('deflate-raw')); }
  async function girdiYap(ad, metinS) {
    const ham = typeof metinS === 'string' ? new TextEncoder().encode(metinS) : metinS;
    return { ad: ad, yontem: 8, crc: crc32(ham), sikili: await akisla(ham, new CompressionStream('deflate-raw')), hamBoy: ham.length };
  }
  function zipYaz(girdiler) {
    const enc = new TextEncoder(), parcalar = [], dizin = [];
    let ofs = 0;
    girdiler.forEach(function (g) {
      const ad = enc.encode(g.ad);
      const h = new Uint8Array(30 + ad.length), v = new DataView(h.buffer);
      v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, g.yontem, true);
      v.setUint16(12, 0x21, true); v.setUint32(14, g.crc, true); v.setUint32(18, g.sikili.length, true); v.setUint32(22, g.hamBoy, true); v.setUint16(26, ad.length, true);
      h.set(ad, 30);
      const c = new Uint8Array(46 + ad.length), w = new DataView(c.buffer);
      w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(10, g.yontem, true);
      w.setUint16(14, 0x21, true); w.setUint32(16, g.crc, true); w.setUint32(20, g.sikili.length, true); w.setUint32(24, g.hamBoy, true); w.setUint16(28, ad.length, true);
      w.setUint32(42, ofs, true); c.set(ad, 46);
      parcalar.push(h, g.sikili); dizin.push(c);
      ofs += h.length + g.sikili.length;
    });
    const dboy = dizin.reduce(function (t, c) { return t + c.length; }, 0);
    const son = new Uint8Array(22), s = new DataView(son.buffer);
    s.setUint32(0, 0x06054b50, true); s.setUint16(8, girdiler.length, true); s.setUint16(10, girdiler.length, true); s.setUint32(12, dboy, true); s.setUint32(16, ofs, true);
    return new Blob(parcalar.concat(dizin, [son]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  KH.zipOku = zipOku; KH.girdiMetni = girdiMetni; KH.girdiYap = girdiYap; KH.zipYaz = zipYaz;

  /* ---------- Excel okuma ---------- */
  function sutunNo(h) { let n = 0; for (let i = 0; i < h.length; i++) n = n * 26 + h.charCodeAt(i) - 64; return n; }
  function sutunHarf(n) { let s = ''; while (n > 0) { const k = (n - 1) % 26; s = String.fromCharCode(65 + k) + s; n = (n - 1 - k) / 26; } return s; }

  /* Bir sayfanın (varsayılan: ilk sayfa) hücreleri: { satirNo: { A: değer, B: değer } } */
  KH.excelHucreler = async function (bayt, sayfaSirasi) {
    const g = zipOku(bayt);
    const bul = function (ad) { return g.find(function (x) { return x.ad === ad; }); };
    if (!bul('xl/workbook.xml')) throw new Error('Dosya .xlsx biçiminde değil');
    const wb = await girdiMetni(bul('xl/workbook.xml'));
    const rels = await girdiMetni(bul('xl/_rels/workbook.xml.rels'));
    const sayfa = [(wb.match(/<sheet\b[^>]*>/g) || [])[(sayfaSirasi || 1) - 1]];
    if (!sayfa[0]) throw new Error('Excel\'de ' + (sayfaSirasi || 1) + '. sayfa yok');
    const rid = sayfa[0].match(/\br:id="([^"]+)"/)[1];
    const rel = rels.match(new RegExp('<Relationship\\b[^>]*\\bId="' + rid + '"[^>]*>'))[0];
    const hedef = rel.match(/Target="([^"]+)"/)[1];
    const yol = hedef.charAt(0) === '/' ? hedef.slice(1) : 'xl/' + hedef.replace(/^\.\//, '');
    const ss = [];
    if (bul('xl/sharedStrings.xml')) {
      (await girdiMetni(bul('xl/sharedStrings.xml'))).replace(/<si>([\s\S]*?)<\/si>/g, function (m, ic) {
        ic = ic.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
        let t = ''; ic.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, function (mm, x) { t += xmlCoz(x); return mm; });
        ss.push(t); return m;
      });
    }
    const xml = await girdiMetni(bul(yol));
    const satirlar = {};
    xml.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, function (m, at, ic) {
      const r = (at.match(/\br="([A-Z]+)(\d+)"/) || []);
      if (!r[1] || !ic) return m;
      const tur = (at.match(/\bt="([^"]+)"/) || [])[1];
      let v = null;
      if (tur === 'inlineStr') { v = ''; ic.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, function (mm, x) { v += xmlCoz(x); return mm; }); }
      else {
        const vv = (ic.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        if (vv === undefined) return m;
        v = tur === 's' ? ss[+vv] : tur === 'str' || tur === 'e' ? xmlCoz(vv) : tur === 'b' ? vv === '1' : Number(vv);
      }
      (satirlar[+r[2]] = satirlar[+r[2]] || {})[r[1]] = v;
      return m;
    });
    return satirlar;
  };

  /*
   * Hücrelerden kayıt listesi. Başlık satırı aranmaz: dosya numarası sütunu, "2026/12345" biçimli hücrelerin
   * en çok olduğu sütundur; icra dairesi sütunu "İcra" geçen hücrelerin en çok olduğu sütun.
   * Daire sütunu yoksa (ya da hücre boşsa) varsayilanDaire kullanılır.
   */
  KH.kayitlar = function (satirlar, varsayilanDaire) {
    const say = { no: {}, daire: {} };
    const noMu = function (v) { return /^\s*\d{4}\s*\/\s*\d+\s*(E\.?|ESAS)?\s*$/i.test(String(v)); };
    const daireMi = function (v) { return /İCRA/.test(buyuk(v)) && !noMu(v); };
    Object.keys(satirlar).forEach(function (r) {
      Object.keys(satirlar[r]).forEach(function (h) {
        const v = satirlar[r][h];
        if (noMu(v)) say.no[h] = (say.no[h] || 0) + 1;
        else if (daireMi(v)) say.daire[h] = (say.daire[h] || 0) + 1;
      });
    });
    const enCok = function (o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a] || sutunNo(a) - sutunNo(b); })[0] || null; };
    const sNo = enCok(say.no), sDaire = enCok(say.daire);
    const l = [];
    if (!sNo) return { kayitlar: l, sutunlar: { no: null, daire: sDaire } };
    Object.keys(satirlar).map(Number).sort(function (a, b) { return a - b; }).forEach(function (r) {
      const s = satirlar[r], n = dosyaNo(noMu(s[sNo]) ? s[sNo] : '');
      if (!n) return;
      const daire = metin(sDaire && daireMi(s[sDaire]) ? s[sDaire] : varsayilanDaire);
      /* Satırdaki öteki hücreler (talep türü, borçlu, not…) sonuç Excel'ine "Listedeki Bilgi" olarak taşınır */
      const bilgi = Object.keys(s).filter(function (h) { return h !== sNo && h !== sDaire && metin(s[h]) !== ''; })
        .sort(function (a, b) { return sutunNo(a) - sutunNo(b); }).map(function (h) { return metin(s[h]).replace(/[,;]\s*$/, ''); }).join(' | ').slice(0, 300);
      l.push({ satir: r, daire: daire, no: n.no, bilgi: bilgi, anahtar: icraDuz(daire) + '|' + n.no });
    });
    return { kayitlar: l, sutunlar: { no: sNo, daire: sDaire } };
  };

  /* ---------- Excel yazma (yeni çalışma kitabı) ---------- */
  /* Bir sayfanın XML'i: koyu başlık satırı, dondurulmuş ilk satır (ve ilk "dondur" sütun), süzgeç. Sayılar iki ondalıkla gösterilir */
  KH.sayfaXml = function (basliklar, genislikler, satirlar, dondur, sayiStili) {
    const hucre = function (v, r, c, stil) {
      const ref = sutunHarf(c) + r;
      if (v === '' || v === null || v === undefined) return '<c r="' + ref + '" s="' + stil + '"/>';
      /* Sayı biçemi: 3 iki ondalıklı (tutar), 4 tam sayı (adet) */
      if (typeof v === 'number') return '<c r="' + ref + '" s="' + (sayiStili || 3) + '"><v>' + v + '</v></c>';
      return '<c r="' + ref + '" s="' + stil + '" t="inlineStr"><is><t xml:space="preserve">' + xmlKac(v) + '</t></is></c>';
    };
    const n = basliklar.length, d = dondur || 0;
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<sheetViews><sheetView workbookViewId="0"><pane ' + (d ? 'xSplit="' + d + '" ' : '') + 'ySplit="1" topLeftCell="' + sutunHarf(d + 1) + '2" activePane="' + (d ? 'bottomRight' : 'bottomLeft') + '" state="frozen"/></sheetView></sheetViews><cols>';
    genislikler.forEach(function (g, i) { x += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + g + '" customWidth="1"/>'; });
    x += '</cols><sheetData><row r="1">' + basliklar.map(function (b, i) { return hucre(b, 1, i + 1, 1); }).join('') + '</row>';
    satirlar.forEach(function (s, i) {
      x += '<row r="' + (i + 2) + '">' + s.map(function (v, c) { return hucre(v, i + 2, c + 1, 2); }).join('') + '</row>';
    });
    x += '</sheetData><autoFilter ref="A1:' + sutunHarf(n) + Math.max(1, satirlar.length + 1) + '"/></worksheet>';
    return x;
  };
  KH.excelXml = function (satirlar) { return KH.sayfaXml(KH.BASLIKLAR, GENISLIK, satirlar, 2); };
  /* bankaSatirlari verilirse (boş da olsa) ikinci sayfa olarak "Banka Cevapları" eklenir */
  KH.excelYaz = async function (satirlar, bankaSatirlari) {
    const sayfalar = [{ ad: 'Konut Haczi', xml: KH.excelXml(satirlar) }];
    if (Array.isArray(bankaSatirlari)) sayfalar.push({ ad: 'Banka Cevapları', xml: KH.sayfaXml(KH.BANKA_BASLIKLAR, BANKA_GENISLIK, bankaSatirlari, 2) });
    return KH.kitapYaz(sayfalar);
  };
  /* Çalışma kitabı: sayfalar = [{ ad, xml }]; xml KH.sayfaXml çıktısıdır */
  KH.kitapYaz = async function (sayfalar) {
    const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const sayfaTuru = 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml', sayfaIliski = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet';
    const her = function (f) { return sayfalar.map(function (s, i) { return f(s, i + 1); }).join(''); };
    const dosyalar = {
      '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        + her(function (s, n) { return '<Override PartName="/xl/worksheets/sheet' + n + '.xml" ContentType="' + sayfaTuru + '"/>'; })
        + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ' + ns + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
        + her(function (s, n) { return '<sheet name="' + xmlKac(s.ad) + '" sheetId="' + n + '" r:id="rId' + n + '"/>'; }) + '</sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + her(function (s, n) { return '<Relationship Id="rId' + n + '" Type="' + sayfaIliski + '" Target="worksheets/sheet' + n + '.xml"/>'; })
        + '<Relationship Id="rId' + (sayfalar.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ' + ns + '><fonts count="2"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
        + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF3B3F73"/><bgColor indexed="64"/></patternFill></fill></fills>'
        + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFDCDEEA"/></left><right style="thin"><color rgb="FFDCDEEA"/></right><top style="thin"><color rgb="FFDCDEEA"/></top><bottom style="thin"><color rgb="FFDCDEEA"/></bottom><diagonal/></border></borders>'
        + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
        + '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
        + '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
        + '<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>'
        + '<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>'
        + '<xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf></cellXfs>'
        + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
    };
    sayfalar.forEach(function (s, i) { dosyalar['xl/worksheets/sheet' + (i + 1) + '.xml'] = s.xml; });
    const g = [];
    for (const ad of Object.keys(dosyalar)) g.push(await girdiYap(ad, dosyalar[ad]));
    return zipYaz(g);
  };

  /* ---------- UYAP bağlantısı (yalnız sayfada) ---------- */
  const CAPTCHA = ['PRTL_GNL_100063', 'PRTL_GNL_100063-1'];
  /* FRM_GNL_10001: "Oturum zamanı aşıldı. Yeniden sisteme giriş yapılmalı." */
  const OTURUM = ['PRTL_GNL_100026', 'PRTL_GNL_100026-1', 'PRTL_GNL_100032', 'FRM_GNL_10001'];
  const MESGUL = 'PRTL_GNL_10001-61';
  const DURDURAN = ['OTURUM', 'CAPTCHA', 'KISIT', 'BAGLANTI'];
  function dur(kod, mesaj) { const e = new Error(mesaj || kod); e.kod = kod; return e; }
  KH.DURDURAN = DURDURAN;

  /*
   * Botun açıldığı yer. UYAP Avukat Portal'ın kendi sayfasında (avukat.uyap.gov.tr) istekler kök yola gider ve ek başlık
   * taşımaz; başka her adres İmza Pro köprüsü sayılır (köprü sunucusunun adresi bürodan büroya değişir).
   */
  KH.ortam = function (konum) {
    konum = konum || {};
    const uyap = /(^|\.)uyap\.gov\.tr$/.test(String(konum.hostname || '').toLowerCase());
    return { uyap: uyap, ad: uyap ? 'UYAP Avukat Portal (doğrudan)' : 'İmza Pro', girisSayfasi: uyap && /^\/giris/.test(String(konum.pathname || '')) };
  };
  /* Botu durduran hatanın kullanıcıya söylenecek hali; "devam", kaldığı yerden sürdüren düğmenin adıdır. Güvenlik kodunu bot girmez */
  KH.durmaMesaji = function (hata, devam) {
    const ne = { OTURUM: 'yeniden giriş yapıp', BAGLANTI: 'biraz sonra', KISIT: 'bir süre bekleyip',
      CAPTCHA: 'UYAP ekranında elle bir dosya sorgulayın, çıkan güvenlik kodunu girin; sonra' }[hata.kod] || 'biraz sonra';
    return hata.message + '. Bot durdu; ' + ne + ' ' + (devam ? '"' + devam + '" ile ' : '') + 'kaldığı yerden devam edin (sonuçlar kayıtlı).';
  };
  /*
   * Art arda gelen geçici hatalar: UYAP her isteği aynı hatayla geri çeviriyorsa (sorgu sınırı, yetki, bakım) liste
   * boşuna taranmaz. Sayaç her dosyadan sonra çağrılır; sınır dolunca true döner. Hatasız dosya sayacı sıfırlar.
   */
  KH.HATA_SINIRI = 5;
  KH.hataSayaci = function (sinir) { let n = 0; return function (gecici) { n = gecici ? n + 1 : 0; return n >= (sinir || KH.HATA_SINIRI); }; };
  KH.seriMesaji = function (sonHata) { return 'Art arda ' + KH.HATA_SINIRI + ' dosyada hata alındı (son hata: ' + metin(sonHata) + '). Bot durdu; UYAP ekranını kontrol edip kaldığı yerden devam edin (sonuçlar kayıtlı).'; };

  KH.baglanti = function (o) {
    o = o || {};
    const getir = o.fetch || kok.fetch.bind(kok);
    const uyu = o.uyu || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const konum = o.konum || kok.location || {};
    const uyapMi = KH.ortam(konum).uyap;
    let onek = o.onek || null, sonIstek = 0, aralik = o.aralik === undefined ? 4000 : o.aralik;
    const birimOnbellek = {};
    function yolOneki() {
      if (onek) return onek;
      if (uyapMi) return '/';
      try {
        const pencereler = [kok];
        kok.document.querySelectorAll('iframe').forEach(function (f) { try { if (f.contentWindow) pencereler.push(f.contentWindow); } catch (e) { /* başka köken */ } });
        for (let p = 0; p < pencereler.length; p++) {
          const g = pencereler[p].performance.getEntriesByType('resource');
          for (let i = g.length - 1; i >= 0; i--) {
            const m = String(g[i].name).match(/^(https?:\/\/[^\/]+)(\/(?:[^\/?#]+\/)*)[A-Za-z0-9_]+\.(?:ajx|uyap)(?:[?#]|$)/);
            if (m && m[1] === konum.origin && !/ptt_barkod/.test(g[i].name)) { onek = m[2]; return onek; }
          }
        }
      } catch (e) { /* yoksay */ }
      return '/' + konum.host + '/';
    }
    function basliklar(b) {
      const h = { 'Accept': 'application/json, text/plain, */*', 'Content-Type': 'application/json' };
      if (uyapMi || !b) return h;
      const k = function (v) { return encodeURIComponent(v === undefined || v === null || v === '' ? 'undefined' : v); };
      h['X-Dosya-No'] = k(b.dosyaNo); h['X-Birim-Turu2'] = k(b.birimTuru2); h['X-Birim-Id'] = k(b.birimId);
      h['X-Birim-Adi'] = k(b.birimAdi); h['X-Borclu'] = k(''); h['X-Dosya-Durum'] = k(b.dosyaDurum);
      return h;
    }
    /*
     * İstekler arasında en az "aralik" kadar beklenir. Köprü ya da UYAP yanıt vermezse (ağ hatası, 5xx:
     * İmza Pro "504 [Fiddler] ReadResponse() failed" döndürür) artan aralarla yeniden denenir; düzelmezse
     * BAGLANTI hatasıyla durulur. Yanıtsız kalan istek asla "dosya yok" sayılmaz.
     */
    const BEKLEME = o.yenidenDeneme || [15000, 45000, 90000];
    async function cagri(url, secenek) {
      for (let deneme = 0; ; deneme++) {
        const gecen = Date.now() - sonIstek;
        if (sonIstek && gecen < aralik) await uyu(aralik - gecen);
        sonIstek = Date.now();
        let y = null;
        try { y = await getir(url, secenek); } catch (e) { y = null; }
        if (y && y.status === 401) throw dur('OTURUM', 'Oturum kapanmış');
        if (y && (y.status === 403 || y.status === 429)) throw dur('KISIT', 'UYAP erişimi kısıtladı');
        if (y && y.status < 500) return y;
        if (deneme >= BEKLEME.length) throw dur('BAGLANTI', 'UYAP yanıt vermiyor' + (y ? ' (' + y.status + ')' : ''));
        if (o.bildir) o.bildir('UYAP yanıt vermedi' + (y ? ' (' + y.status + ')' : '') + '; ' + Math.round(BEKLEME[deneme] / 1000) + ' sn sonra yeniden denenecek');
        await uyu(BEKLEME[deneme]);
      }
    }
    async function istek(uc, govde, b) {
      for (let deneme = 0; ; deneme++) {
        const y = await cagri(yolOneki() + uc, { method: 'POST', credentials: 'include', headers: basliklar(b), body: JSON.stringify(govde || {}) });
        const ham = await y.text();
        let v;
        try { v = JSON.parse(ham); } catch (e) {
          if (/nosessionobject/i.test(ham) || /<html|<!doctype/i.test(ham.slice(0, 400))) throw dur('OTURUM', 'Oturum kapanmış');
          throw dur('BAGLANTI', 'UYAP anlaşılır yanıt vermedi (' + y.status + ')');
        }
        const kod = v && !Array.isArray(v) && v.errorCode;
        if (kod) {
          if (CAPTCHA.indexOf(kod) !== -1) throw dur('CAPTCHA', 'UYAP güvenlik doğrulaması istedi');
          if (OTURUM.indexOf(kod) !== -1) throw dur('OTURUM', 'Oturum kapanmış');
          if (kod === MESGUL && deneme < 2) { await uyu(20000); continue; }
          throw new Error(metin(v.error || v.message || 'UYAP hata döndürdü') + ' (' + kod + ')');
        }
        return v;
      }
    }
    async function birimListesi(kapali) {
      const anahtar = kapali ? 'k' : 'a';
      if (!birimOnbellek[anahtar]) {
        const l = await istek('avukat_mahkemeleri_sorgula.ajx', { yargiTuru: '2', yargiBirimi: '1101', dosyaKapaliMi: kapali });
        if (!Array.isArray(l)) throw dur('BAGLANTI', 'İcra dairesi listesi alınamadı');
        birimOnbellek[anahtar] = l.filter(function (b) { return b && b.birimId; }).map(function (b) { return { ad: metin(b.birimAdi), duz: icraDuz(b.birimAdi), birimId: String(b.birimId) }; });
      }
      return birimOnbellek[anahtar];
    }
    async function birimBul(daire) {
      const aranan = icraDuz(daire);
      if (!aranan) return null;
      for (const kapali of [false, true]) {
        const b = enYakin((await birimListesi(kapali)).filter(function (x) { return !/İFLAS/.test(x.duz) || /İFLAS/.test(aranan); }), aranan);
        if (b) return b;
      }
      return null;
    }
    /* Dosya: önce açık, bulunamazsa kapalı dosyalarda. Yanıt dizi değilse "yok" sayılmaz, hata verilir */
    async function dosyaBul(daire, no) {
      const e = dosyaNo(no);
      if (!e) throw dur('ATLA', 'Dosya numarası yıl/sıra biçiminde değil');
      const birim = await birimBul(daire);
      if (!birim) throw dur('ATLA', 'İcra dairesi UYAP listesinde bulunamadı: ' + daire);
      const b = { dosyaNo: e.no, birimTuru2: '1101', birimId: birim.birimId, birimAdi: birim.ad, dosyaDurum: 'Açık' };
      for (const durum of [0, 1]) {
        const r = await istek('search_phrase_detayli.ajx', { dosyaDurumKod: durum, pageSize: 500, pageNumber: 1, dosyaYil: e.yil, dosyaSira: e.sira, birimId: birim.birimId, birimTuru2: '1101', birimTuru3: '2' }, b);
        if (!Array.isArray(r)) throw dur('BAGLANTI', 'Dosya araması beklenmeyen yanıt verdi');
        let u = (Array.isArray(r[0]) ? r[0] : []).filter(function (x) { return x && (dosyaNo(x.dosyaNo) || {}).no === e.no; });
        if (u.length > 1) u = u.filter(function (x) { return x.dosyaTurKod === 35; });
        if (u.length > 1) throw dur('ATLA', 'Aynı numarayla birden çok dosya çıktı');
        if (u.length === 1) return Object.assign({}, b, { dosyaId: u[0].dosyaId, dosyaDurum: metin(u[0].dosyaDurum) || (durum ? 'Kapalı' : 'Açık'), kapali: durum === 1 });
      }
      return null;
    }
    async function evraklar(d) {
      const hepsi = [];
      for (let s = 1; s <= 8; s++) {
        const v = await istek('list_dosya_evraklar.ajx', { dosyaId: d.dosyaId, pageNumber: s }, d);
        const t = v && v.tumEvraklar;
        if (!t || typeof t !== 'object') { if (s === 1) throw dur('BAGLANTI', 'Evrak listesi alınamadı'); break; }
        Object.keys(t).forEach(function (grup) {
          if (grup.indexOf(d.dosyaNo + '(') !== 0) return;
          (Array.isArray(t[grup]) ? t[grup] : []).forEach(function (x) {
            hepsi.push({ evrakId: x.evrakId, tur: metin(x.tur), aciklama: metin(x.aciklama), tarih: metin(x.sistemeGonderildigiTarih) || metin(x.onaylandigiTarih),
              gonderen: metin(x.gonderenYerKisi), gonderenDosyaNo: metin(x.gonderenDosyaNo),
              ekTurleri: (Array.isArray(x.ekEvrakListesi) ? x.ekEvrakListesi : []).map(function (y) { return metin(y && y.ekTuru); }).join(' ; '),
              ekler: (Array.isArray(x.ekEvrakListesi) ? x.ekEvrakListesi : []).filter(Boolean).map(function (y) { return { evrakId: y.evrakId, ad: metin(y.ekTuru) }; }) });
          });
        });
        if (!(Number(v.pageTotal) > s)) break;
      }
      return hepsi;
    }
    /*
     * İmza Pro evrak servisi ara sıra 5xx döndürür; cagri() yeniden dener. UYAP önceki belge isteğini bitmiş saymadan
     * yenisi gelirse 200 koduyla belge yerine "Eş zamanlı olarak birden fazla sorgulama yapamazsınız!" düz metnini
     * döndürür: belge "okunamadı" sayılmasın diye artan aralarla yeniden istenir, düzelmezse BAGLANTI hatasıyla durulur.
     */
    const ES_ZAMANLI = o.esZamanliBekleme || [6000, 12000, 25000];
    async function belgeBayt(d, evrak) {
      const h = basliklar(d);
      h['Content-Type'] = 'application/octet-stream'; delete h['Accept'];
      for (let deneme = 0; ; deneme++) {
        const y = await cagri(yolOneki() + 'view_document_brd.uyap?evrakId=' + encodeURIComponent(evrak.evrakId) + '&dosyaId=' + encodeURIComponent(d.dosyaId), { method: 'GET', credentials: 'include', headers: h });
        const b = new Uint8Array(await y.arrayBuffer());
        if (/nosessionobject/i.test(String.fromCharCode.apply(null, b.subarray(0, 200)))) throw dur('OTURUM', 'Oturum kapanmış');
        if (b.length < 400 && /zamanl.\s+olarak\s+birden\s+fazla/i.test(new TextDecoder().decode(b))) {
          if (deneme >= ES_ZAMANLI.length) throw dur('BAGLANTI', 'UYAP belge yerine "eş zamanlı sorgulama yapamazsınız" uyarısı veriyor');
          if (o.bildir) o.bildir('UYAP "eş zamanlı sorgulama" uyarısı verdi; ' + Math.round(ES_ZAMANLI[deneme] / 1000) + ' sn sonra yeniden denenecek');
          await uyu(ES_ZAMANLI[deneme]);
          continue;
        }
        if (deneme > 0 && o.bildir) o.bildir('(belge yeniden istendi ve alındı, devam ediliyor)');
        return b;
      }
    }
    /* UDF'nin content.xml'i; UDF değilse (PDF, görüntü) null */
    async function belgeXml(d, evrak) {
      const b = await belgeBayt(d, evrak);
      if (String.fromCharCode.apply(null, b.subarray(0, 2)) !== 'PK') return null;
      const g = zipOku(b).find(function (x) { return x.ad === 'content.xml'; });
      return g ? girdiMetni(g) : null;
    }
    /* Dosyanın tarafları: [{ adi, rol: 'Borçlu' | 'Alacaklı' | …, kisiKurum: 'Kişi' | 'Kurum' }] */
    async function taraflar(d) {
      const r = await istek('dosya_taraf_bilgileri_brd.ajx', { dosyaId: d.dosyaId }, d);
      if (!Array.isArray(r)) throw dur('BAGLANTI', 'Taraf bilgisi alınamadı');
      return r.filter(Boolean).map(function (t) { return { adi: metin(t.adi), rol: metin(t.rol), kisiKurum: metin(t.kisiKurum) }; });
    }
    /* Dosya Sorgulama ekranındaki "Kişi ile Ara": avukatın bütün icra dairelerindeki dosyalarında taraf adı ve soyadıyla arama */
    async function isimleAra(adi, soyadi, durumKod) {
      const r = await istek('search_phrase_taraf_detayli.ajx', { dosyaDurumKod: durumKod || 0, pageSize: 500, pageNumber: 1, birimId: '', birimTuru2: '1101', birimTuru3: '2', tarafTuru: 0, adi: adi, soyadi: soyadi });
      if (!Array.isArray(r)) throw dur('BAGLANTI', 'İsimle arama beklenmeyen yanıt verdi');
      return (Array.isArray(r[0]) ? r[0] : []).filter(Boolean);
    }
    /* PDF metni: portalın kendi pdf.js'iyle (pencerede ya da çerçevelerinde). Satırlar y konumuna göre ayrılır; ilk 6 sayfa okunur */
    async function pdfMetni(b) {
      if (o.pdfMetni) return o.pdfMetni(b);
      let lib = kok.pdfjsLib;
      if (!lib && kok.document) kok.document.querySelectorAll('iframe').forEach(function (f) { try { if (!lib && f.contentWindow.pdfjsLib) lib = f.contentWindow.pdfjsLib; } catch (e) { /* başka köken */ } });
      if (!lib) throw dur('PDFYOK', 'Portalın PDF okuyucusu bulunamadı; UYAP ana sayfası açıkken deneyin');
      const doc = await lib.getDocument({ data: b.slice() }).promise;
      let s = '';
      for (let i = 1; i <= Math.min(doc.numPages, 6); i++) {
        const c = await (await doc.getPage(i)).getTextContent();
        let y0 = null;
        c.items.forEach(function (x) { const y = Math.round(x.transform[5]); s += (y0 !== null && Math.abs(y - y0) > 2) ? '\n' : ' '; s += x.str; y0 = y; });
        s += '\n';
      }
      return s;
    }
    /* Taranmış evrak (TIFF, resim, metinsiz PDF): ocr/ klasöründeki okuyucu ilk gerektiğinde yüklenir; en çok üç sayfa okunur */
    async function taramaOku(b) {
      if (o.ocr) return o.ocr(b);
      if (!kok.KhOcr) {
        if (!kok.document || !KLASOR) throw new Error('Tarama okuyucu bu sayfada yok');
        kok.__khOcrYol = KLASOR + 'ocr/';
        await new Promise(function (coz, red) {
          const s = kok.document.createElement('script');
          s.src = KLASOR + 'ocr/ocr.js?v=' + SURUM;
          s.onload = coz; s.onerror = function () { s.remove(); red(new Error('Tarama okuyucu yüklenemedi')); };
          kok.document.head.appendChild(s);
        });
      }
      if (o.bildir) o.bildir('(taranmış evrak OCR ile okunuyor; sayfa başına yaklaşık 5-20 sn)');
      return kok.KhOcr.oku(b, { enCokSayfa: 3 });
    }
    return { taramaOku: taramaOku, dosyaBul: dosyaBul, evraklar: evraklar, belgeXml: belgeXml, belgeBayt: belgeBayt, pdfMetni: pdfMetni, taraflar: taraflar, isimleAra: isimleAra, aralikAyarla: function (ms) { aralik = ms; } };
  };

  /* ---------- Tek dosya ---------- */
  /*
   * ayar.yalnizKarar: yalnız güncel turun değişik iş kararı okunur (dosya başına arama, evrak listesi ve çoğu dosyada
   * tek belge). Karar bekleyen dosyanın tevzi formu, talimat yazısı ve önceki turların kararları açılmaz; aşama ve
   * talimat dosya numarası yine evrak listesinden çıkar. Son karardan sonra gelmiş tevzi formu burada da okunur:
   * yeni bir tur başlamışsa güncel karar o değildir. Sonuç "yalnizKarar" işaretiyle kaydedilir ki tam sorgu bu
   * dosyayı yeniden sorgulasın.
   */
  KH.dosyaSorgula = async function (bag, k, ayar) {
    const yalniz = !!(ayar && ayar.yalnizKarar);
    const s = { daire: k.daire, no: k.no, notlar: [], ozet: null, durum: '', mesaj: '' };
    const d = await bag.dosyaBul(k.daire, k.no);
    if (!d) { s.durum = 'Dosya bulunamadı'; s.mesaj = 'Dosya UYAP\'ta bu hesapla görünmüyor (açık ve kapalı dosyalarda arandı)'; return s; }
    if (yalniz) s.yalnizKarar = true;
    s.dosyaDurum = d.dosyaDurum; s.daire = d.birimAdi;
    const evrakListesi = await bag.evraklar(d);
    let sr = KH.surec(evrakListesi, d.birimAdi);
    const oku = async function (e) {
      try { return await bag.belgeXml(d, e); }
      catch (hata) { if (hata && DURDURAN.indexOf(hata.kod) !== -1) throw hata; return null; }
    };
    const okunan = { kararlar: [], tevzi: null, talimatYeri: '', anaNo: d.dosyaNo };
    /* Son karardan sonra gelmiş tevzi formu konut haczine aitse yeni bir tur başlamıştır: aşama o tura göre yeniden hesaplanır */
    if (sr.sonrakiTevzi) {
      const xml = await oku(sr.sonrakiTevzi);
      const tv = xml ? KH.tevziCoz(xml) : null;
      if (tv && tv.konutMu) {
        sr = KH.surec(evrakListesi, d.birimAdi, { yeniTur: sr.sonrakiTevzi.gun });
        okunan.tevzi = tv;
        s.notlar.push('Son karardan sonra yeni bir konut haczi dosyası tevzi edilmiş (' + tarihDuz(sr.evrak.tevzi && sr.evrak.tevzi.tarih) + ')');
      } else if (!tv) s.notlar.push('Son karardan sonra gelen tevzi formu okunamadı; elle bakın');
    }
    /* Kararlar yeniden eskiye; üçten fazlası yalnız evrak listesindeki bilgiyle yazılır */
    const kararlar = sr.kararlar.slice().reverse();
    for (let i = 0; i < kararlar.length; i++) {
      /* Yalnız karar sorgusunda güncel turun kararından eski kararlar açılmaz: mahkeme ve esas no evrak listesinden, sonuç "OKUNMADI" */
      if (yalniz && (!sr.evrak.karar || kararlar[i].gun < sr.evrak.karar.gun)) { okunan.kararlar.push({ evrak: kararlar[i], coz: null, okunmadi: true }); continue; }
      const xml = i < 3 ? await oku(kararlar[i]) : null;
      okunan.kararlar.push({ evrak: kararlar[i], coz: xml ? KH.kararCoz(KH.udfIcerik(xml)) : null, okunamadi: !xml });
    }
    if (yalniz) {
      s.ozet = KH.ozetle(sr, okunan);
      s.ozet.notlar = s.ozet.notlar.concat(s.notlar);
      return s;
    }
    /* Karar yoksa değişik iş dosyasının mahkemesi ve esas numarası tevzi formundadır */
    if (sr.adim === 3 && sr.evrak.tevzi && !okunan.tevzi) {
      const xml = await oku(sr.evrak.tevzi);
      if (xml) okunan.tevzi = KH.tevziCoz(xml); else s.notlar.push('Tevzi formu okunamadı');
    }
    /* Talimat yazılmış ama talimat dosyası henüz gelmemişse yazının muhatabı okunur */
    if (sr.adim === 6 && sr.evrak.talimatYazisi) {
      const xml = await oku(sr.evrak.talimatYazisi);
      if (xml) okunan.talimatYeri = KH.talimatYeri(KH.udfIcerik(xml));
    }
    s.ozet = KH.ozetle(sr, okunan);
    s.ozet.notlar = s.ozet.notlar.concat(s.notlar);
    return s;
  };

  /* ---------- Talimat dosyasını borçlu adıyla arama ---------- */
  /*
   * Talimat dairesi dosyayı açmış ama ana dosyaya henüz evrak göndermemiş olabilir; o zaman talimat numarası evrak
   * listesinde görünmez. UYAP'ın "Kişi ile Ara" sorgusu borçlunun adıyla avukatın bütün icra dosyalarını listeler;
   * türü "Talimat Dosyası" olanlar adaydır. Aynı borçlunun başka dosyaları ve adaşları da çıkabildiği için her aday,
   * kendi evrak listesindeki talimat yazısıyla (gönderen daire + gönderen dosya no = ana dosya) doğrulanır.
   */
  /* "AD İKİNCİAD SOYAD": önce son sözcük soyadı sayılır, tutmazsa son iki sözcük */
  KH.adSoyadAyir = function (tamAd) {
    const p = metin(tamAd).split(' ').filter(Boolean);
    if (p.length < 2) return [];
    const l = [{ adi: p.slice(0, -1).join(' '), soyadi: p[p.length - 1] }];
    if (p.length >= 3) l.push({ adi: p.slice(0, -2).join(' '), soyadi: p.slice(-2).join(' ') });
    return l;
  };
  /* Arama sonucundaki tarih: { date: { year, month, day } } ya da "gg/aa/yyyy" */
  function aramaTarihi(t) {
    const d = t && t.date;
    return d && d.year ? iki(d.day) + '.' + iki(d.month) + '.' + d.year : tarihDuz(typeof t === 'string' ? t : '');
  }
  /* Dosyada gerçek bir değişik iş kararı var mı (tevzi formundan bilinen, kararı bekleyen dosya sayılmaz) */
  KH.kararVar = function (s) {
    return !!(s && s.ozet && (s.ozet.disler || []).some(function (d) { return d.kararNo || d.evrakTarihi; }));
  };
  /*
   * İsimle aranacak kayıtlar: kararı olan dosyalar, bir kez. Sıra: önce çıkan talimatı başka dosyaya ait görünenler,
   * sonra talimatı yazılmış olanlar (6, 7), sonra 5 ve 4. adımdakiler. "atla" açıksa talimatı bulunmuş ya da güncel
   * yöntemle (v2: kapalı dosyalar ve içerik denetimi dahil) aranmış dosyalar yeniden aranmaz.
   */
  KH.isimListesi = function (kayitlar, sonuclar, atla) {
    const gorulen = {}, oncelik = { 6: 0, 7: 1, 5: 2, 4: 3 };
    const sira = function (s) {
      if (s.isim && /başka dosya|ait olan yok/.test(s.isim.durum)) return -1;
      const p = oncelik[s.ozet.adim];
      return p === undefined ? 9 : p;
    };
    return kayitlar.map(function (x, i) { return { x: x, sira: i + 1 }; }).filter(function (y) {
      const s = sonuclar[y.x.anahtar];
      if (gorulen[y.x.anahtar] || !KH.kararVar(s)) return false;
      if (atla && s.isim && (s.isim.v >= 2 || (s.isim.talimatlar || []).length)) return false;
      gorulen[y.x.anahtar] = true;
      return true;
    }).sort(function (a, b) { return sira(sonuclar[a.x.anahtar]) - sira(sonuclar[b.x.anahtar]) || a.sira - b.sira; });
  };

  KH.talimatAra = async function (bag, k, s) {
    const r = { v: 2, durum: '', talimatlar: [], diger: [], aday: 0, borclu: 0, notlar: [] };
    const d = await bag.dosyaBul(k.daire, k.no);
    if (!d) { r.durum = 'Ana dosya bulunamadı'; return r; }
    const taraflar = await bag.taraflar(d);
    const borclular = taraflar.filter(function (t) { return /BORÇLU/.test(buyuk(t.rol)); });
    const kisiler = borclular.filter(function (t) { return !/KURUM/.test(buyuk(t.kisiKurum)) && KH.adSoyadAyir(t.adi).length; });
    r.borclu = kisiler.length;
    if (!kisiler.length) { r.durum = borclular.length ? 'Borçlu kişi değil; kişi adıyla aranamadı' : 'Taraf bilgisinde borçlu yok'; return r; }
    if (kisiler.length > 3) r.notlar.push(kisiler.length + ' borçludan ilk 3\'ü arandı');
    const bilinen = ((s && s.ozet && s.ozet.talimatlar) || []).map(function (t) { return icraDuz(t.daire) + '|' + t.dosyaNo; });
    /* Türü talimat olmayan dosyalardan yalnız ana dosyadaki ilk talepten sonra, başka dairede açılmış olanların içeriğine bakılır */
    const esik = gunSayi(s && s.ozet && s.ozet.tarihler ? s.ozet.tarihler[0] : '');
    const bakilan = {};
    const anaMi = function (x) { return (dosyaNo(x.dosyaNo) || {}).no === d.dosyaNo && String(x.birimId) === String(d.birimId); };
    let anaGorundu = false, fazla = false;
    /*
     * Bir arama sonucundaki adayların içeriğine bakar. Aday: türü "Talimat Dosyası" olanlar ile başka dairede sonradan
     * açılmış dosyalar. İçeriğinde bu ana dosyadan gelen talimat yazısı varsa bu dosyanın talimatıdır; başka bir dosyadan
     * gelen talimat yazısı varsa borçlunun öteki dosyasının talimatıdır; talimat yazısı yoksa talimat dosyası değildir.
     * Kimlikler son aramaya ait olduğu için sıradaki aramadan önce yapılır.
     */
    const dogrula = async function (liste) {
      const adaylar = liste.filter(function (x) {
        if (!dosyaNo(x.dosyaNo) || anaMi(x)) return false;
        const tur = buyuk(x.dosyaTur);
        if (/TALİMAT/.test(tur)) return true;
        return !/MTS/.test(tur) && String(x.birimId) !== String(d.birimId) && esik > 0 && gunSayi(aramaTarihi(x.dosyaAcilisTarihi)) >= esik;
      }).filter(function (x) { const a = x.birimId + '|' + dosyaNo(x.dosyaNo).no; if (bakilan[a]) return false; bakilan[a] = true; return true; });
      r.aday += adaylar.length;
      if (adaylar.length > 8) fazla = true;
      for (const x of adaylar.slice(0, 8)) {
        const no = dosyaNo(x.dosyaNo).no, daire = metin(x.birimAdi), talimatTuru = /TALİMAT/.test(buyuk(x.dosyaTur));
        const kayit = { daire: daire, dosyaNo: no, acilis: aramaTarihi(x.dosyaAcilisTarihi), dosyaDurum: metin(x.dosyaDurum), yeni: false };
        if (bilinen.indexOf(icraDuz(daire) + '|' + no) !== -1) { r.talimatlar.push(kayit); continue; }
        let ev = null;
        try { ev = await bag.evraklar({ dosyaId: x.dosyaId, dosyaNo: no, birimId: String(x.birimId), birimAdi: daire, birimTuru2: '1101', dosyaDurum: kayit.dosyaDurum || 'Açık' }); }
        catch (hata) { if (hata && DURDURAN.indexOf(hata.kod) !== -1 && hata.message !== 'Evrak listesi alınamadı') throw hata; }
        if (!ev || !ev.length) { if (talimatTuru) r.notlar.push(daire + ' ' + no + ' talimat dosyasının evrak listesi okunamadı; hangi dosyaya ait olduğu doğrulanamadı'); continue; }
        if (ev.some(function (e) { return (dosyaNo(e.gonderenDosyaNo) || {}).no === d.dosyaNo && icraDuz(e.gonderen) === icraDuz(d.birimAdi); })) { kayit.yeni = true; r.talimatlar.push(kayit); continue; }
        const yazi = ev.filter(function (e) { return /TALİMAT\s+GÖNDERME/.test(buyuk(e.tur)) && dosyaNo(e.gonderenDosyaNo); }).sort(function (a, b) { return gunSayi(a.tarih) - gunSayi(b.tarih); })[0];
        if (yazi) r.diger.push({ daire: daire, dosyaNo: no, acilis: kayit.acilis, dosyaDurum: kayit.dosyaDurum, anaDaire: metin(yazi.gonderen), anaNo: dosyaNo(yazi.gonderenDosyaNo).no });
        else if (talimatTuru) r.notlar.push(daire + ' ' + no + ' talimat dosyasında talimat yazısı görünmüyor; hangi dosyaya ait olduğu doğrulanamadı');
      }
    };
    let tutan = null;
    for (const t of kisiler.slice(0, 3)) {
      let liste = null, ayrim = null;
      for (const a of KH.adSoyadAyir(t.adi)) {
        const l = await bag.isimleAra(a.adi, a.soyadi, 0);
        if (l.some(anaMi)) { liste = l; ayrim = a; anaGorundu = true; break; }
        if (!liste || l.length > liste.length) { liste = l; ayrim = a; }
      }
      if (!tutan) tutan = ayrim;
      await dogrula(liste || []);
    }
    /* Açık dosyalarda bu dosyanın talimatı çıkmadıysa kapalı dosyalara da bakılır (talimat iade edilip kapatılmış olabilir) */
    if (!r.talimatlar.length && tutan) await dogrula(await bag.isimleAra(tutan.adi, tutan.soyadi, 1));
    if (!anaGorundu) r.notlar.push('İsimle aramada ana dosya çıkmadı; ad ve soyad ayrımı tutmamış olabilir');
    if (fazla) r.notlar.push('İsimle çok sayıda aday dosya çıktı; ilk 8\'inin içeriğine bakıldı');
    const yeni = r.talimatlar.filter(function (t) { return t.yeni; }).length;
    if (yeni) r.durum = 'Yeni talimat dosyası bulundu' + (r.talimatlar.length > yeni ? '; evrak listesindeki de doğrulandı' : '');
    else if (r.talimatlar.length) r.durum = 'Evrak listesindeki talimat dosyası doğrulandı';
    else if (r.diger.length) r.durum = 'Bu dosyaya ait talimat dosyası yok; borçlunun başka dosyasına ait ' + r.diger.length + ' talimat dosyası var';
    else r.durum = 'Talimat dosyası çıkmadı (açık ve kapalı dosyalarda)';
    return r;
  };

  /* Borçlunun başka dosyasına ait talimat dosyalarının Excel hücresi: "Daire No (Ana Daire Ana No dosyasından)" */
  KH.digerMetni = function (im) {
    return ((im && im.diger) || []).map(function (t) { return t.daire + ' ' + t.dosyaNo + ' (' + t.anaDaire + ' ' + t.anaNo + ' dosyasından)'; }).join('\n');
  };

  /* Panelde isimle arama sonucunun tek satırlık özeti */
  KH.isimOzet = function (im) {
    return im.durum + (im.talimatlar.length ? ' · ' + im.talimatlar.map(function (t) { return t.daire + ' ' + t.dosyaNo + (t.acilis ? ' (' + t.acilis + ')' : ''); }).join(' · ') : '')
      + ((im.diger || []).length ? ' · ' + KH.digerMetni(im).replace(/\n/g, ' · ') : '');
  };

  /* Sorgulanacak kayıtlar: seçilen aralık; kayıtlı sonucu olanlar (istenirse) atlanır, listede iki kez geçen dosya bir kez sorgulanır */
  /* atla işlev de olabilir: kayıtlı sonucu alır, dosya atlanacaksa true döner (KH.sorguGerekli ile) */
  KH.isListesi = function (kayitlar, bas, adet, atla, sonuclar) {
    const gorulen = {};
    const atlanir = typeof atla === 'function' ? atla : function (s) { return atla && !!s; };
    return kayitlar.map(function (x, i) { return { x: x, sira: i + 1 }; }).slice(bas - 1, bas - 1 + adet).filter(function (y) {
      if (atlanir(sonuclar[y.x.anahtar]) || gorulen[y.x.anahtar]) return false;
      gorulen[y.x.anahtar] = true;
      return true;
    });
  };

  /* Panelde tek satırlık özet */
  KH.kisaOzet = function (s) {
    if (!s.ozet) return (s.durum || 'Hata') + (s.mesaj ? ': ' + s.mesaj : '');
    const o = s.ozet, p = [o.adim + '. adım: ' + o.adimAdi];
    o.disler.forEach(function (d) { p.push([d.mahkeme, d.esasNo ? d.esasNo + ' D.İş' : '', d.kararNo ? 'K. ' + d.kararNo : '', d.kararTarihi, d.sonuc].filter(Boolean).join(' ')); });
    o.talimatlar.forEach(function (t) { p.push('Talimat: ' + t.daire + ' ' + t.dosyaNo); });
    if (o.talimatYeri && !o.talimatlar.length) p.push('Talimat yazılan yer: ' + o.talimatYeri);
    return p.join(' · ');
  };

  /* ---------- Banka cevapları ---------- */
  /*
   * Banka haczi (İİK 89/1) yazılarına gelen cevaplar evrak listesinde "Bankadan Gelen Cevap Yazısı" ya da
   * "89/1 Haciz İhbarnamesi Cevabı" türüyle durur; gönderen "Tebligat Yapılacak 3. Taraf <BANKA>". Cevabın metni
   * bankaya göre üç yerde olabilir (1 Aralık 2026'da 16 bankanın 24 cevabında görüldü):
   *   - ek PDF (…HacizCevap….pdf, cevap.pdf, …_signed.pdf)
   *   - ek .eyp paketi (zip; içinde ana_evrak.pdf)
   *   - ana evrakın kendisi (PDF); o durumda ekler yalnız KEP zarfıdır (E-Posta Yazısı.html, gelen_kep_gönderisi.eml)
   * Belge tarama da olabilir (TIFF, JPEG, PNG ya da metin katmanı olmayan PDF): metni OCR ile okunur (1.5.0).
   * Ana evrak HTML ise KEP bildirimidir, cevap eklerdedir. PDF metni portalın pdf.js'iyle çıkarılır; harf aralarına
   * boşluk girdiği ("tebli ğ edilmi ş tir") ve ti/fi bitişik harflerinde i düştüğü ("işlenmiştr") için kalıplar
   * yalnız harf ve rakamdan oluşan sıkıştırılmış metinde aranır.
   *
   * Sınıflandırma temkinlidir: bilinen bir kalıp tutmazsa "ELLE BAKIN" denir; olumsuz sonuç (hesap yok, bakiye yok)
   * yalnız metinde olumlu bir ifade (bloke, haciz işlendi) ya da tabloda tutar yoksa verilir.
   */
  KH.BANKA_SONUC = {
    G: 'TUTAR DOSYAYA GÖNDERİLDİ', A: 'BLOKE / HACİZ UYGULANDI', B: 'HACİZ İŞLENDİ (ÖNCELİKLİ HACİZ YA DA REHİN VAR)', C: 'HESAP VAR, BAKİYE YOK',
    D: 'HESAP / HAK-ALACAK YOK', E: 'ELLE BAKIN', F: 'OKUNAMADI'
  };
  KH.BANKA_BASLIKLAR = ['İcra Dairesi', 'Dosya No', 'Banka', 'Cevap Tarihi', 'Evrak Türü', 'Sonuç', 'Tutar', 'Dayanak', 'Not'];
  const BANKA_GENISLIK = [44, 14, 40, 13, 30, 46, 14, 52, 70];
  const HRF = '[A-ZÇĞİÖŞÜ0-9]';

  KH.bankaEvrakMi = function (e) { return /BANKADAN\s+GELEN\s+CEVAP|89\s*\/\s*1\s+HACİZ\s+İHBARNAMESİ\s+CEVAB/.test(buyuk(e.tur)); };
  /* "Tebligat Yapılacak 3. Taraf AKBANK TÜRK ANONİM ŞİRKETİ" -> "AKBANK" ; "… HALK BANKASI ANONİM ŞİRKETİ GENEL MÜDÜRLÜĞ" -> "TÜRKİYE HALK BANKASI" */
  KH.bankaAdi = function (gonderen) {
    let t = buyuk(gonderen).replace(/^TEBLİGAT YAPILACAK 3\. TARAF\s*/, '');
    t = t.replace(/\s+GENEL MÜDÜRLÜĞ.*$/, '').replace(/\s+(TÜRK\s+)?ANONİM\s+(ŞİRKETİ|ORTAKLIĞI).*$/, '').replace(/\s+A\.?\s?Ş\.?$/, '').replace(/\s+T\.?A\.?[ŞO]\.?$/, '');
    return t.trim() || buyuk(gonderen);
  };
  /* Aynı bankanın birden çok cevabını eşlemek için: adın ilk dört sözcüğü */
  function bankaAnahtari(gonderen) { return buyuk(gonderen).replace(/^TEBLİGAT YAPILACAK 3\. TARAF\s*/, '').split(' ').slice(0, 4).join(' '); }

  /* Cevap metninin aranacağı belgeler, sırayla: ek PDF'ler, ek .eyp paketleri, ek TIFF'ler, ana evrak, öteki resim ekler */
  KH.bankaKaynaklari = function (evrak) {
    const ek = evrak.ekler || [];
    const sec = function (re) { return ek.filter(function (y) { return re.test(y.ad || ''); }).map(function (y) { return { evrakId: y.evrakId, ad: y.ad }; }); };
    return sec(/\.pdf$/i).concat(sec(/\.eyp$/i)).slice(0, 4).concat(sec(/\.tiff?$/i).slice(0, 2), [{ evrakId: evrak.evrakId, ad: 'ana evrak' }], sec(/\.(jpe?g|png|bmp)$/i).slice(0, 2));
  };
  /* Banka cevabına eklenmiş, icra dairesinin kendi yazısı (UYAP'ın ürettiği banka haciz yazısı ya da ihbarname): cevap metni değildir */
  KH.kendiYazimizMi = function (m) {
    const tam = buyuk(m), t = tam.slice(0, 1500);
    if (/UYAP BİLİŞİM SİSTEMİNDEKİ BU DOKÜMANA|VATANDAS\.UYAP\.GOV\.TR/.test(t) && /BANKA HACİZ YAZISI|HACİZ İHBARNAMESİ|HACİZ MÜZEKKERESİ/.test(t)) return true;
    /* 89/1 ihbarnamesinin matbu cümleleri: bankanın cevabında geçmez */
    return /BORCU YALNIZ İCRA DAİRESİNE|ALACAK TUTARI İLE FAİZ VE GİDERLER/.test(tam);
  };
  /* Belgenin ilk baytlarından: taranmış görüntü mü (TIFF, JPEG, PNG, BMP) */
  function resimMi(b) {
    const h = function (i, l) { return l.every(function (v, j) { return b[i + j] === v; }); };
    return b.length > 26 && (h(0, [0x49, 0x49, 0x2A, 0]) || h(0, [0x4D, 0x4D, 0, 0x2A]) || h(0, [0xFF, 0xD8, 0xFF]) || h(0, [0x89, 0x50, 0x4E, 0x47]) || h(0, [0x42, 0x4D]));
  }
  /*
   * Dönen: metin (metin katmanından) ve taramalar (metni olmayan PDF ve resimler, [{ ad, bayt }]). Taramalar burada
   * okunmaz: OCR yavaştır, yalnız metin bulunamazsa ya da metinden sonuç çıkmazsa kullanılır.
   */
  KH.bankaMetni = async function (bag, d, evrak) {
    const denenen = [], taramalar = [];
    const uygun = function (m) { return String(m || '').replace(/\s/g, '').length >= 80 && !KH.kendiYazimizMi(m); };
    for (const a of KH.bankaKaynaklari(evrak)) {
      let m = '';
      const pdfOku = async function (b, ad) {
        let s = '';
        try { s = await bag.pdfMetni(b); } catch (hata) { if (hata && hata.kod === 'PDFYOK') throw hata; }
        /* KEP kapağı ('PTT KEPHS'den bir Elektronik Postanız var') metni kısa olsa da tarama değildir */
        if (String(s || '').replace(/\s/g, '').length < 80 && !/ELEKTRON[İI]K POSTA/.test(buyuk(s))) taramalar.push({ ad: ad, bayt: b });
        return s;
      };
      try {
        const b = await bag.belgeBayt(d, a);
        const bas = String.fromCharCode.apply(null, b.subarray(0, 5));
        if (bas.indexOf('%PDF') === 0) m = await pdfOku(b, a.ad);
        else if (resimMi(b)) taramalar.push({ ad: a.ad, bayt: b });
        else if (bas.indexOf('PK') === 0) {
          /* .eyp paketi: önce ana_evrak.pdf, sonra öteki PDF'ler (büyükten küçüğe, en çok üç belge) */
          const sira = function (x) { return /ana_?evrak/i.test(x.ad) ? 0 : 1; };
          const icerik = zipOku(b), pdfler = icerik.filter(function (x) { return /\.pdf$/i.test(x.ad); }).sort(function (p, q) { return sira(p) - sira(q) || q.hamBoy - p.hamBoy; }).slice(0, 3);
          for (const g of pdfler) { m = await pdfOku(await girdiBayt(g), g.ad); if (uygun(m)) break; }
          if (!uygun(m)) for (const g of icerik.filter(function (x) { return /\.(tiff?|jpe?g|png|bmp)$/i.test(x.ad); }).sort(function (p, q) { return q.hamBoy - p.hamBoy; }).slice(0, 2)) { const r = await girdiBayt(g); if (resimMi(r)) taramalar.push({ ad: g.ad, bayt: r }); }
        }
      } catch (hata) { if (hata && (DURDURAN.indexOf(hata.kod) !== -1 || hata.kod === 'PDFYOK')) throw hata; }
      if (uygun(m)) return { metin: m, kaynak: a.ad, denenen: denenen, taramalar: taramalar };
      denenen.push(a.ad);
    }
    return { metin: '', kaynak: '', denenen: denenen, taramalar: taramalar };
  };

  /*
   * Taranmış cevap. Güven eşikleri UYAP Sorgu Aracı'ndaki tarama ölçümlerinden: 80 ve üstünde metin yazı gibi
   * değerlendirilir; 60-79'da sonuç kesin yazılmaz ("ELLE BAKIN", olası sonuç notta); altındaki sayfa okunmamış sayılır.
   */
  const OCR_YUKSEK = 80, OCR_ORTA = 60, OCR_SAYI = 85;
  /* Okuyucunun yanıtından cevap metni: güveni düşük sayfalar ve icra dairesinin kendi yazısı metne girmez */
  KH.taramaMetni = function (y) {
    const s = ((y && y.sayfalar) || []).map(function (p) { return { metin: String(p.metin || ''), guven: +p.guven || 0, sayilar: p.sayilar || [], harf: (String(p.metin || '').match(/[A-Za-zÇĞİÖŞÜçğıöşü]/g) || []).length }; }).filter(function (p) { return p.harf >= 20; });
    const okunan = s.filter(function (p) { return p.guven >= OCR_ORTA; }), sec = okunan.filter(function (p) { return !KH.kendiYazimizMi(p.metin); });
    const kaynak = sec.length ? sec : s, harf = kaynak.reduce(function (t, p) { return t + p.harf; }, 0);
    /* Satır sonunda tireyle bölünmüş sözcükler birleştirilir */
    return { metin: sec.map(function (p) { return p.metin; }).join('\n').replace(/([A-Za-zÇĞİÖŞÜçğıöşü])[-\u2010\u2011\u2013]\n[ \t]*([a-zçğıöşü])/g, '$1$2'),
      guven: harf ? Math.round(kaynak.reduce(function (t, p) { return t + p.guven * p.harf; }, 0) / harf) : 0,
      sayilar: sec.reduce(function (t, p) { return t.concat(p.sayilar); }, []), kendi: !sec.length && okunan.length > 0 };
  };
  /* OCR metninden sonuç. Rakamı kuşkulu okunan tutar yazılmaz; tutarı tablodan gelen sonuçta "Dayanak" da rakamsız kalır */
  KH.taramaCoz = function (t) {
    const F = function (n) { return { kod: 'F', sonuc: KH.BANKA_SONUC.F, tutar: null, dayanak: '', notlar: [n], tarama: true, guven: t.guven }; };
    if (t.kendi) return F('Taranmış belge icra dairesinin kendi yazısı; bankanın cevabı bulunamadı');
    if (t.metin.replace(/\s/g, '').length < 80) return F('Evrak taranmış, yazısı OCR ile okunamadı' + (t.guven ? ' (güven %' + t.guven + ')' : ''));
    const c = KH.bankaCoz(t.metin), tablo = /^tablo: (?!hesap yok)/.test(c.dayanak);
    c.tarama = true; c.guven = t.guven;
    /* Sözcükteki sayının değeri: "1.250,40TL" -> 1250.4 */
    const deger = function (s) { return tutarSayi(String(s).replace(/[^\d.,]/g, '').replace(/[.,]+$/, '')); };
    const saglam = function (n) { const l = t.sayilar.filter(function (x) { return deger(x[0]) === n; }); return l.length > 0 && l.every(function (x) { return +x[1] >= OCR_SAYI; }); };
    const kuskulu = typeof c.tutar === 'number' && !saglam(c.tutar);
    /* Tablodaki "bakiye 0", sıfırlardan biri bile kuşkulu okunduysa kesin değildir */
    const sifirKuskulu = tablo && c.kod === 'C' && t.sayilar.some(function (x) { return /^\D*0+([.,]0+)?\D*$/.test(x[0]) && +x[1] < OCR_SAYI; });
    if (kuskulu) { c.notlar.push('Tutar taramada net okunamadı, evraktan bakın'); c.tutar = null; if (tablo) c.dayanak = 'hesap tablosu (tarama)'; }
    if (c.kod !== 'E' && (t.guven < OCR_YUKSEK || sifirKuskulu)) {
      c.notlar.unshift('Olası sonuç: ' + c.sonuc + (c.dayanak ? ' (' + c.dayanak + ')' : ''));
      Object.assign(c, { kod: 'E', sonuc: KH.BANKA_SONUC.E, tutar: null, dayanak: '' });
    }
    c.notlar.push('Taranmış evrak OCR ile okundu (güven %' + t.guven + '); aslıyla karşılaştırın');
    if (c.kod === 'E') c.alinti = KH.bankaAlinti(t.metin);
    return c;
  };
  /* Taramaları sırayla okur (en çok üç belge); kesin sonuç veren ilk belgede durur, yoksa en iyisini döndürür */
  KH.taramalariCoz = async function (bag, taramalar) {
    let en = null, hata = '';
    const puan = function (c) { return c.kod === 'F' ? 0 : c.kod === 'E' ? 1 : 2; };
    for (const x of taramalar.slice(0, 3)) {
      let c;
      try { c = KH.taramaCoz(KH.taramaMetni(await bag.taramaOku(x.bayt))); }
      catch (h) { hata = (h && h.message) || String(h); continue; }
      if (!en || puan(c) > puan(en)) en = c;
      if (puan(en) === 2) break;
    }
    /* Okuyucu hiç çalışamadıysa taramaHatasi kalır: dosya sonraki çalıştırmada yeniden denenir */
    return en || { kod: 'F', sonuc: KH.BANKA_SONUC.F, tutar: null, dayanak: '', notlar: ['Evrak taranmış, okunamadı: ' + hata], taramaHatasi: true };
  };
  /* Kayıtlı sonuçta tarama okuyucudan geçmemiş "OKUNAMADI" var mı (1.4.0 ve öncesinin kayıtları ya da okuyucunun çalışmadığı dosyalar) */
  KH.taramaBekliyor = function (b) { return !!(b && b.cevaplar) && b.cevaplar.some(function (c) { return c.kod === 'F' && !c.tarama && !(c.belgeYok); }); };

  function tutarSayi(s) {
    let t = String(s === null || s === undefined ? '' : s).replace(/\s/g, '');
    if (!t) return 0;
    if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    else t = t.replace(/,/g, '');
    const n = parseFloat(t);
    return isFinite(n) ? n : 0;
  }
  function tutarYaz(n) { return (Math.round(n * 100) / 100).toFixed(2).replace('.', ','); }
  /* D: büyük harfli, boşlukları teke inmiş metin. S: yalnız harf ve rakam. yer[i]: S'nin i. harfinin D'deki konumu */
  /* bozuk: bazı PDF'lerde ğ, ı, İ, ş harfleri "?" olarak çıkar ("bulunmad???ndan"); o metinlerde "?" de S'ye alınır ve kalıplar esnek() ile eşleştirilir */
  function metinHazirla(ham) {
    const D = String(ham || '').toLocaleUpperCase('tr').replace(/\s+/g, ' ');
    const bozuk = (D.match(/[A-ZÇÖÜİ]\?(?=[A-ZÇÖÜİ?])/g) || []).length >= 8;
    let S = '';
    const yer = [];
    for (let i = 0; i < D.length; i++) { const c = D.charAt(i); if (/[A-ZÇĞİÖŞÜ0-9]/.test(c) || (bozuk && c === '?')) { S += c; yer.push(i); } }
    return { D: D, S: S, yer: yer, bozuk: bozuk };
  }
  /* "haciz şerhiniz işlenmiştir" -> HACİZŞERHİNİZİŞLENMİŞTİ?R (T ve F'den sonraki i/ı isteğe bağlı) */
  function kalip(ifade) { return buyuk(ifade).replace(/[^A-ZÇĞİÖŞÜ0-9]/g, '').replace(/([TF])([İI])/g, '$1$2?'); }
  /* Kalıp kaynağında Ğ, İ, I, Ş harflerinin yerinde "?" de kabul edilir: İŞLENMİŞTİ?R -> [İ?][Ş?]LENM[İ?][Ş?]T[İ?]?R ; harf kümelerine de "?" eklenir */
  function esnek(kaynak) {
    let c = '', kume = false;
    for (let i = 0; i < kaynak.length; i++) {
      const k = kaynak.charAt(i);
      if (k === '\\') { c += k + kaynak.charAt(++i); continue; }
      if (kume) { if (k === ']') { c += '?]'; kume = false; } else c += k; continue; }
      if (k === '[') { kume = true; c += k; continue; }
      c += /[ĞİIŞ]/.test(k) ? '[' + k + '?]' : k;
    }
    return c;
  }
  function duzenli(kaynak, bozuk, bayrak) { return new RegExp(bozuk ? esnek(kaynak) : kaynak, bayrak || ''); }
  function ifadeBul(S, liste, bozuk) {
    for (const f of liste) {
      const m = duzenli(f instanceof RegExp ? f.source : kalip(f), bozuk).exec(S);
      if (m) return { ifade: f instanceof RegExp ? f.etiket : f, yer: m.index };
    }
    return null;
  }
  function etiketli(kaynak, etiket) { const r = new RegExp(kaynak); r.etiket = etiket; return r; }
  const IFADE = {
    G: ['bloke çözülerek', 'hesaba aktarılmış', 'hesabınıza aktarılmış', 'hesabına aktarılmış', 'hesabınıza gönderilmiş', 'hesabına gönderilmiş', 'hesabınıza havale edilmiş', 'hesabına havale edilmiş'],
    A: ['haciz talebiniz yerine getirilmiştir', 'blokeye alındığını', 'blokeye alınmıştır', 'bloke edilmiştir', 'bloke edildiği', 'bloke konulmuştur', 'bloke konmuştur', 'bloke uygulanmıştır', 'bloke tesis edilmiştir',
      'haczedilmiştir', 'haciz uygulanmıştır', 'haciz tatbik edilmiştir', 'hacziniz tatbik edilmiştir', 'hacziniz uygulanmıştır', 'haciz konulmuştur'],
    B: ['sonra gelmek üzere işlenmiştir', 'haciz şerhiniz işlenmiştir', 'haciz şerhi işlenmiştir', 'hacziniz işlenmiştir', 'haciz kaydı işlenmiştir',
      etiketli('ADINAHACİZŞERHİ' + HRF + '{0,30}?(İŞLENMİŞTİ?R|KONULMUŞTUR|KONMUŞTUR|VERİLMİŞTİ?R)', 'adına haciz şerhi işlenmiştir'), 'sıraya alınmıştır', 'haciz sırasına alınmıştır',
      'hacziniz işleme alınmıştır', 'haciz işleme alınmıştır', 'haciz talebiniz işleme alınmıştır', 'haciz kaydınız işlenmiştir',
      etiketli('SONRAGELMEK(ÜZERE|KAYDIYLA|KAYDIİLE)' + HRF + '{0,90}?(İŞLENMİŞTİ?R|İŞLEMEALINMIŞTIR|KONULMUŞTUR|KONMUŞTUR|UYGULANMIŞTIR|TATBİKEDİLMİŞTİ?R)', 'sonra gelmek üzere haciz işlenmiştir')],
    C: ['bakiye mevcut değildir', 'bakiye bulunmadığından', 'bakiye bulunmamaktadır', 'bakiyesi bulunmamaktadır', 'bakiye yoktur', 'bakiyesi yoktur', 'bakiye olmadığından',
      'bakiyesi olmadığından', 'sıfır bakiyeli', 'bakiyesi 0 sıfır', 'bakiyesi 0 tl', 'bakiyesi 0 00', 'müsait bakiye bulunma', 'müsait bakiyesi bulunma',
      'kullanılabilir bakiye bulunma', 'hesapları olup herhangi bir hakkı', 'hesabı olup herhangi bir hakkı'],
    D: ['hak ve alacak bulunmamaktadır', 'hak ve alacağı bulunmamaktadır', 'hak ve alacağı bulunmadığından', 'hak ve alacağı bulunmadığı', 'hak ya da alacaklarının bulunmadığı',
      'hak ve alacaklarının bulunmadığı', 'hak ve alacak kaydına rastlanılamadığından', 'hak ve alacak kaydına rastlanılmadığından', 'hak ve alacak kaydına rastlanmamıştır',
      'hak ve alacak kaydına rastlanılmamıştır', 'hak ve alacak kaydına rastlanılamamıştır', 'hak ve alacağa rastlanılmaması', 'hak ve alacağa rastlanmaması',
      'hak ve alacağa rastlanmamıştır', 'hak ve alacağa rastlanılmamıştır', 'hesabı bulunmamaktadır', 'hesabının bulunmadığı', 'hesap bulunmamaktadır', 'hesabı bulunmadığı',
      'hesap kaydına rastlanmamıştır', 'hesap kaydına rastlanılmamıştır', 'hesabına rastlanmamıştır', 'hesabına rastlanılmamıştır', 'kaydına rastlanmamıştır',
      'kaydına rastlanılmamıştır', 'kaydına rastlanılamamıştır', 'müşterimiz olmadığı', 'müşterimiz değildir', 'müşterisi değildir',
      /* ek almış biçimler: "hak ve alacağına rastlanılmamıştır", "hak veya alacaklarının bulunmadığı" */
      etiketli('(HAK|MAL)(VE|YADA|VEYA|VEVEYA)ALACA[KĞ]' + HRF + '{0,25}?RASTLAN' + HRF + '{0,6}?M[AI](MIŞTIR|DIĞI|MASI|MAKTADIR)', 'hak ve alacağa rastlanılmamıştır'),
      etiketli('(HAK|MAL)(VE|YADA|VEYA|VEVEYA)ALACA[KĞ]' + HRF + '{0,25}?(BULUNM(AMAKTADIR|ADIĞI|AMIŞTIR|AMASI)|MEVCUTDEĞİLDİR|MEVCUTOLMADIĞI|YOKTUR|TESPİTEDİLE?MEMİŞTİ?R|TESPİTEDİLEMEDİĞİ)', 'hak ve alacağı bulunmamaktadır')]
  };
  /* Her cevapta geçen kalıp cümleler; eşleştirmeden önce konumları bozulmasın diye aynı uzunlukta # ile kapatılır */
  const KALIP_CUMLE = [
    'BANKAREHİNALACAĞI' + HRF + '{0,600}?HACZİNİZİŞLENMİŞTİ?R',
    'BAŞKACA' + HRF + '{0,45}?(RASTLAN' + HRF + '{0,6}?M[AI]MIŞTIR|BULUNMAMAKTADIR)'
  ];
  const DOVIZ = '(TL|TRY|USD|EUR|GBP|CHF|XAU|XAG|ALT|GR)';
  /* Tablo hücresindeki sayı; PDF'ten baştaki sıfır düşmüş olabilir (",63") */
  const SAYI = '(\\d[\\d.,]*|,\\d{1,2})';
  /* Olumlu ifadenin çevresindeki (yoksa metnin tamamındaki) en büyük TL tutarı; "borç tutarı" gibi takip tutarları sayılmaz */
  function tutarBul(D, merkez) {
    const re = /(\d{1,3}(?:\.\d{3})+,\d{1,2}|\d+,\d{1,2}|\d+\.\d{1,2}|\d+)\s*-?\s*(?:TL|TRY|₺)(?![A-ZÇĞİÖŞÜ])/g;
    const l = [];
    let x;
    while ((x = re.exec(D))) {
      const cevre = D.slice(Math.max(0, x.index - 30), x.index + x[0].length + 30).replace(/[^A-ZÇĞİÖŞÜ]/g, '');
      if (/(BORÇ|BORCU|TAKİP|ALACAK|ALACAĞI)(TUTAR|MİKTAR)|MASRAF|HARÇ/.test(cevre)) continue;
      /* "123456 TL numaralı hesap": hesap numarası, tutar değil */
      if (/^\s*(NUMARALI|NOLU|NO\s?['’]?LU|SAYILI)/.test(D.slice(x.index + x[0].length, x.index + x[0].length + 14)) || /^\d{7,}$/.test(x[1])) continue;
      const n = tutarSayi(x[1]);
      if (n > 0) l.push({ n: n, i: x.index });
    }
    /* "… nolu, TÜRK LİRASI VADESİZ 45.87 … bakiyeli hesaplarının": para birimi tutardan önce yazılmış */
    const re2 = /TÜRK LİRASI\s+VADE(?:SİZ|Lİ)\s+(\d{1,3}(?:\.\d{3})+,\d{1,2}|\d+[.,]\d{1,2}|\d+)(?![\d.,])/g;
    while ((x = re2.exec(D))) { const n = tutarSayi(x[1]); if (n > 0) l.push({ n: n, i: x.index }); }
    if (!l.length) return null;
    const yakin = merkez === null || merkez === undefined ? [] : l.filter(function (t) { return t.i >= merkez - 400 && t.i <= merkez + 600; });
    return (yakin.length ? yakin : l).reduce(function (a, t) { return Math.max(a, t.n); }, 0);
  }

  KH.bankaCoz = function (ham) {
    const h = metinHazirla(ham), D = h.D;
    let S = h.S;
    const r = { kod: 'E', sonuc: KH.BANKA_SONUC.E, tutar: null, dayanak: '', notlar: [] };
    const bitir = function (kod, dayanak, tutar) { r.kod = kod; r.sonuc = KH.BANKA_SONUC[kod]; r.dayanak = dayanak; r.tutar = tutar === undefined || tutar === null ? null : Math.round(tutar * 100) / 100; return r; };
    if (S.length < 60) { r.notlar.push('Yazıda okunabilir metin çok az'); return r; }
    /* İhbarnamedeki "… alacağı üzerine haciz konulmuştur" cümlesi banka cevabı sanılmasın */
    if (KH.kendiYazimizMi(ham)) { r.notlar.push('Okunan belge icra dairesinin kendi yazısı; bankanın cevabı bulunamadı'); return r; }
    if (h.bozuk) r.notlar.push('PDF\'te ğ, ı, İ, ş harfleri okunamıyor; sonuç yaklaşık eşleştirmeyle bulundu');
    /* S üzerinde arama: metin bozuksa kalıptaki Ğ, İ, I, Ş yerinde "?" de kabul edilir */
    const ara = function (kaynak, metinS) { const m = duzenli(kaynak, h.bozuk).exec(metinS === undefined ? h.S : metinS); return m ? m.index : -1; };
    const oncelik = ara('MUHTELİFHACİZ|DAHAÖNCEDENHACİZ|ÖNCEKİHACİZ|REHİNHAPİS|REHİNALACAK|TAKYİDAT|HACİZLER(İN)?DENSONRA') >= 0;
    KALIP_CUMLE.forEach(function (kaynak) { S = S.replace(duzenli(kaynak, h.bozuk, 'g'), function (m) { return new Array(m.length + 1).join('#'); }); });
    const dKonum = function (sKonum) { return h.yer[Math.min(sKonum, h.yer.length - 1)] || 0; };
    const varMi = function (l) { return l.some(function (v) { return v === 'VAR'; }); };
    const topla = function (l, alan) { return l.reduce(function (a, s) { return a + s[alan]; }, 0); };
    const EK = '; başka haciz ya da banka rehni var';

    /* Tablo 1 (Halkbank, Ziraat): "… Bakiye … Başka Haciz/Tedbir/İflas … Banka Rehni" */
    if (ara('BŞKHCZTEDB|BAŞKAHACİZTEDBİRİFLAS') >= 0) {
      const satirlar = [];
      let x;
      const reZ = new RegExp(DOVIZ + '\\s+' + SAYI + '\\s+' + SAYI + '\\s+(VAR|YOK)\\s+(?:\\d+\\s+)?(VAR|YOK)', 'g');
      while ((x = reZ.exec(D))) satirlar.push({ doviz: x[1], bakiye: tutarSayi(x[2]), islenen: tutarSayi(x[3]), bayrak: [x[4], x[5]] });
      if (!satirlar.length) {
        const reH = new RegExp(SAYI + '\\s+' + DOVIZ + '\\s+(VAR|YOK)\\s+(VAR|YOK)', 'g');
        while ((x = reH.exec(D))) satirlar.push({ doviz: x[2], bakiye: tutarSayi(x[1]), islenen: 0, bayrak: [x[3], x[4]] });
      }
      if (satirlar.length) {
        const bakiye = topla(satirlar, 'bakiye'), islenen = topla(satirlar, 'islenen');
        const bayrakli = satirlar.some(function (s) { return (s.bakiye > 0 || s.islenen > 0) && varMi(s.bayrak); });
        if (satirlar.some(function (s) { return !/^(TL|TRY)$/.test(s.doviz) && (s.bakiye > 0 || s.islenen > 0); })) r.notlar.push('Döviz ya da altın hesabı var; tutar TL olmayabilir');
        if (bakiye > 0 || islenen > 0) return bitir(bayrakli ? 'B' : 'A', 'tablo: bakiye ' + tutarYaz(bakiye) + (islenen > 0 ? ', işlenen haciz ' + tutarYaz(islenen) : '') + (bayrakli ? EK : ''), islenen > 0 ? islenen : bakiye);
        return bitir('C', 'tablo: ' + satirlar.length + ' hesap, bakiye 0');
      }
    }
    /* Tablo 2 (katılım bankaları): "… Bakiye/Adet  Kur/Birim Fiyat  Doğrudan Haczedilen Tutar/Adet  Başka Haciz  Banka Rehin Alacağı".
       Başlık hücreleri PDF'ten karışık çıkabildiği için ("… Kur/ Birim Doğrudan Haczedilen Başka Haciz …  Fiyat Tutar/ Adet") iki parça ayrı aranır */
    const t2 = ara('KURBİRİM') >= 0 ? ara('DOĞRUDANHACZEDİLEN') : -1;
    if (t2 >= 0) {
      const govde = D.slice(dKonum(t2)), satirlar = [];
      const re2 = new RegExp(SAYI + '\\s+' + SAYI + '\\s+' + SAYI + '\\s+(VAR|YOK|-)\\s+(VAR|YOK|-)', 'g');
      let x;
      while ((x = re2.exec(govde))) { const kur = tutarSayi(x[2]) || 1; satirlar.push({ bakiye: tutarSayi(x[1]) * kur, haczedilen: tutarSayi(x[3]) * kur, bayrak: [x[4], x[5]] }); }
      if (satirlar.length) {
        const bakiye = topla(satirlar, 'bakiye'), hacz = topla(satirlar, 'haczedilen');
        const bayrakli = satirlar.some(function (s) { return s.bakiye > 0 && varMi(s.bayrak); });
        if (hacz > 0) return bitir(bayrakli ? 'B' : 'A', 'tablo: doğrudan haczedilen ' + tutarYaz(hacz) + ', bakiye ' + tutarYaz(bakiye) + (bayrakli ? EK : ''), hacz);
        if (bakiye > 0 && bayrakli) return bitir('B', 'tablo: bakiye ' + tutarYaz(bakiye) + ', doğrudan haczedilen 0' + EK, bakiye);
        if (bakiye > 0) { r.notlar.push('Tabloda bakiye ' + tutarYaz(bakiye) + ' görünüyor ama doğrudan haczedilen tutar 0'); return r; }
        return bitir('C', 'tablo: ' + satirlar.length + ' hesap, bakiye 0');
      }
    }
    /* Tablo 3 (TEB): "… Hesap Bakiyesi … Önce Gelen Haciz  Doğrudan Haczedilen Tutar"; hesap yoksa satır "YOK YOK - YOK" */
    if (ara('ÖNCEGELENHACİZ') >= 0 && ara('DOĞRUDANHACZEDİLENTUTAR') >= 0) {
      const son = duzenli('DOĞRUDANHACZEDİLENTUTAR', h.bozuk, 'g');
      let sonYer = 0, x;
      while ((x = son.exec(h.S))) sonYer = x.index;
      /* Satır: "… Vadesiz TL/… 0.26 TL 0.26 VAR 0.00 TL" = hesap bakiyesi, para cinsi, TL karşılığı, önce gelen haciz, doğrudan haczedilen tutar */
      const govde = D.slice(dKonum(sonYer)), satirlar = [];
      const re3 = new RegExp(SAYI + '\\s+([A-Z]{2,4})\\s+' + SAYI + '\\s+(VAR|YOK)\\s+' + SAYI, 'g');
      while ((x = re3.exec(govde))) satirlar.push({ doviz: x[2], bakiye: tutarSayi(x[3]), once: x[4] === 'VAR', haczedilen: tutarSayi(x[5]) });
      if (satirlar.length) {
        const bakiye = topla(satirlar, 'bakiye'), hacz = topla(satirlar, 'haczedilen');
        const onceli = satirlar.some(function (s) { return (s.bakiye > 0 || s.haczedilen > 0) && s.once; });
        if (satirlar.some(function (s) { return s.bakiye > 0 && !/^(TL|TRY)$/.test(s.doviz); })) r.notlar.push('Döviz ya da altın hesabı var; tutar TL karşılığıdır');
        if (hacz > 0) return bitir(onceli ? 'B' : 'A', 'tablo: doğrudan haczedilen ' + tutarYaz(hacz) + ', bakiye ' + tutarYaz(bakiye) + (onceli ? '; önce gelen haciz var' : ''), hacz);
        if (bakiye > 0 && onceli) return bitir('B', 'tablo: bakiye ' + tutarYaz(bakiye) + ', doğrudan haczedilen 0; önce gelen haciz var', bakiye);
        if (bakiye > 0) { r.notlar.push('Tabloda bakiye ' + tutarYaz(bakiye) + ' görünüyor ama doğrudan haczedilen tutar 0'); return r; }
        return bitir('C', 'tablo: ' + satirlar.length + ' hesap, bakiye 0');
      }
      if (/YOKYOKYOK/.test(h.S.slice(sonYer))) return bitir('D', 'tablo: hesap yok');
      r.notlar.push('Tabloda hesap bilgisi var; tutarlar için yazıya bakın');
      return r;
    }
    /* Tablo 4 (İş Bankası): "… Hesapta Bulunan ve Haczedilen Tutar  Hesaba İşlenen Haciz Tutarı  Gönderilen Tutar(TL)  Başka Haciz(TL)  Banka Rehin Alacağı(TL)  Haciz Sıra No  Müşterek Hesap (E/H)  İşlem Açıklaması".
       Hesap yoksa satırda tutar yerine "-" olur, satır eşleşmez ve sonuç işlem açıklamasındaki ifadeden çıkar */
    const t4 = ara('HESABAİŞLENENHACİZTUTARI');
    if (t4 >= 0) {
      const govde = D.slice(dKonum(t4)), satirlar = [];
      const re4 = new RegExp('(?:([A-ZÇĞİÖŞÜ]{2,4})\\s+)?' + SAYI + '\\s+' + SAYI + '\\s+' + SAYI + '\\s+' + SAYI + '\\s+' + SAYI + '\\s+(\\d+)\\s+[EH]\\s', 'g');
      let x;
      while ((x = re4.exec(govde))) satirlar.push({ doviz: x[1] || '', hesapta: tutarSayi(x[2]), islenen: tutarSayi(x[3]), gonderilen: tutarSayi(x[4]), baska: tutarSayi(x[5]), rehin: tutarSayi(x[6]), sira: +x[7] });
      if (satirlar.length) {
        const hesapta = topla(satirlar, 'hesapta'), islenen = topla(satirlar, 'islenen'), gonderilen = topla(satirlar, 'gonderilen');
        const dolu = function (s) { return s.hesapta > 0 || s.islenen > 0 || s.gonderilen > 0; };
        const bayrakli = satirlar.some(function (s) { return dolu(s) && (s.baska > 0 || s.rehin > 0 || s.sira > 1); });
        if (satirlar.some(function (s) { return dolu(s) && s.doviz && !/^(TL|TRY)$/.test(s.doviz); })) r.notlar.push('Döviz ya da altın hesabı var; tutar TL olmayabilir');
        if (gonderilen > 0) return bitir('G', 'tablo: gönderilen tutar ' + tutarYaz(gonderilen) + (islenen > 0 ? ', işlenen haciz ' + tutarYaz(islenen) : '') + (bayrakli ? EK : ''), gonderilen);
        if (islenen > 0 || hesapta > 0) return bitir(bayrakli ? 'B' : 'A', 'tablo: işlenen haciz ' + tutarYaz(islenen) + ', hesapta ' + tutarYaz(hesapta) + (bayrakli ? EK : ''), islenen > 0 ? islenen : hesapta);
        return bitir('C', 'tablo: ' + satirlar.length + ' hesap, bakiye 0');
      }
    }
    /* Bloke çözülüp icra dosyasına para gönderildiğini bildiren yazı; tutar "Gönderilen Tutar" başlıklı dekont satırından */
    const g = ifadeBul(S, IFADE.G, h.bozuk);
    if (g) {
      const gi = D.search(/GÖNDER[İ?]LEN\s+TUTAR|AKTARILAN\s+TUTAR|HAVALE\s+TUTARI/);
      const gm = gi >= 0 ? /(?:^|[^\d.,])(\d{1,3}(?:\.\d{3})*,\d{2})(?![\d.,])/.exec(D.slice(gi)) : null;
      return bitir('G', g.ifade, gm ? tutarSayi(gm[1]) : tutarBul(D, dKonum(g.yer)));
    }
    const a = ifadeBul(S, IFADE.A, h.bozuk);
    if (a) {
      /* "… hacizlerden sonra gelmek üzere hacziniz uygulanmıştır": haciz var ama sırada; bloke sayılmaz */
      if (/SONRAGELMEK/.test(S.slice(Math.max(0, a.yer - 250), a.yer))) return bitir('B', 'sonra gelmek üzere: ' + a.ifade, tutarBul(D, dKonum(a.yer)));
      if (oncelik) r.notlar.push('Yazıda başka haciz ya da banka rehni de anılıyor');
      return bitir('A', a.ifade, tutarBul(D, dKonum(a.yer)));
    }
    const b = ifadeBul(S, IFADE.B, h.bozuk);
    if (b) return bitir('B', b.ifade, tutarBul(D, dKonum(b.yer)));
    const c = ifadeBul(S, IFADE.C, h.bozuk);
    if (c) return bitir('C', c.ifade);
    const d = ifadeBul(S, IFADE.D, h.bozuk);
    if (d) return bitir('D', d.ifade);
    r.notlar.push('Yazı bilinen kalıplara uymuyor');
    return r;
  };
  /* Sınıflandırılamayan yazının "İlgi" satırından sonraki ilk cümleleri; uzun rakam dizileri (kimlik, hesap no) gizlenir */
  KH.bankaAlinti = function (ham) {
    const t = metin(ham).replace(/\d{9,}/g, '***');
    const i = t.search(/[İI]\s?L\s?G\s?[İI]\s*:|İlgi\s*:|KONU\s*:/);
    return (i >= 0 ? t.slice(i) : t).slice(0, 320);
  };

  /*
   * Bir dosyanın banka cevapları. ayar.sonCevap (varsayılan açık): her bankanın yalnız en son cevabı okunur.
   * ayar.onceki: dosyanın kayıtlı sonucu; aynı bankanın aynı tarihli, okunmuş cevabı yeniden indirilmez.
   */
  KH.bankaSorgula = async function (bag, k, ayar) {
    const r = { daire: k.daire, no: k.no, cevaplar: [], notlar: [], durum: '', toplam: 0 };
    const d = await bag.dosyaBul(k.daire, k.no);
    if (!d) { r.durum = 'Dosya bulunamadı'; return r; }
    r.daire = d.birimAdi; r.dosyaDurum = d.dosyaDurum;
    const hepsi = (await bag.evraklar(d)).filter(KH.bankaEvrakMi).sort(function (p, q) { return gunSayi(q.tarih) - gunSayi(p.tarih); });
    r.toplam = hepsi.length;
    if (!hepsi.length) { r.durum = 'Dosyada banka cevabı yok'; return r; }
    let sec = hepsi;
    const eski = {};
    if (!ayar || ayar.sonCevap !== false) {
      const gorulen = {};
      sec = hepsi.filter(function (e) { const a = bankaAnahtari(e.gonderen); if (gorulen[a]) { (eski[a] = eski[a] || []).push(tarihDuz(e.tarih)); return false; } gorulen[a] = true; return true; });
    }
    const tavan = (ayar && ayar.tavan) || 40;
    if (sec.length > tavan) { r.notlar.push(sec.length + ' cevaptan en yeni ' + tavan + ' tanesi okundu'); sec = sec.slice(0, tavan); }
    for (const e of sec) {
      const c = { banka: KH.bankaAdi(e.gonderen), tur: e.tur, tarih: tarihDuz(e.tarih) };
      const es = ((ayar && ayar.onceki && ayar.onceki.cevaplar) || []).filter(function (x) { return x.banka === c.banka && x.tarih === c.tarih && x.tur === c.tur; });
      if (es.length === 1 && es[0].kod !== 'F') { r.cevaplar.push(es[0]); continue; }
      const m = await KH.bankaMetni(bag, d, e);
      if (m.metin) { Object.assign(c, KH.bankaCoz(m.metin)); if (c.kod === 'E') c.alinti = KH.bankaAlinti(m.metin); }
      else if (!m.taramalar.length) Object.assign(c, { kod: 'F', sonuc: KH.BANKA_SONUC.F, tutar: null, dayanak: '', notlar: ['Yazının metni okunamadı (taranmış görüntü ya da tanınmayan biçim)'], belgeYok: true });
      /* Metin yoksa ya da metinden sonuç çıkmadıysa (cevap ekteki taramada olabilir) taramalar okunur */
      if (m.taramalar.length && (!m.metin || c.kod === 'E')) {
        const t = await KH.taramalariCoz(bag, m.taramalar);
        if (!m.metin || (t.kod !== 'E' && t.kod !== 'F')) { delete c.alinti; Object.assign(c, t); }
      }
      if (!/BANK|KATILIM|FİNANS/.test(buyuk(e.gonderen))) c.notlar = (c.notlar || []).concat(['Gönderen banka görünmüyor (üçüncü kişinin cevabı)']);
      const onceki = eski[bankaAnahtari(e.gonderen)];
      if (onceki) c.notlar = (c.notlar || []).concat(['Aynı bankanın ' + onceki.length + ' eski cevabı okunmadı (' + onceki.slice(0, 4).join(', ') + (onceki.length > 4 ? ', …' : '') + ')']);
      r.cevaplar.push(c);
    }
    return r;
  };

  /* Ana sayfadaki özet hücresi: "12 cevap: bloke 1 (GARANTİ 0,39 TL); haciz işlendi 2 (…); bakiye yok 5; hesap yok 4" */
  KH.bankaOzeti = function (b) {
    if (!b) return '';
    if (!b.cevaplar || !b.cevaplar.length) return b.durum || '';
    const ad = { G: 'para gönderildi', A: 'bloke/haciz', B: 'haciz işlendi', C: 'bakiye yok', D: 'hesap yok', E: 'elle bakın', F: 'okunamadı' };
    const p = ['G', 'A', 'B', 'C', 'D', 'E', 'F'].map(function (kod) {
      const l = b.cevaplar.filter(function (c) { return c.kod === kod; });
      if (!l.length) return '';
      const ayrinti = kod !== 'C' && kod !== 'D'
        ? ' (' + l.map(function (c) { return c.banka + (typeof c.tutar === 'number' ? ' ' + tutarYaz(c.tutar) + ' TL' : ''); }).join(', ') + ')' : '';
      return ad[kod] + ' ' + l.length + ayrinti;
    }).filter(Boolean);
    return b.cevaplar.length + ' cevap: ' + p.join('; ');
  };
  /* "Banka Cevapları" sayfasının satırları: cevap başına bir satır; cevabı olmayan dosya tek satırda durumuyla */
  KH.bankaSatirlari = function (k, b) {
    if (!b) return [];
    if (!b.cevaplar || !b.cevaplar.length) return [[b.daire || k.daire, k.no, '', '', '', b.durum || '', '', '', (b.notlar || []).join('; ')]];
    return b.cevaplar.map(function (c) {
      return [b.daire || k.daire, k.no, c.banka, c.tarih, c.tur, c.sonuc, typeof c.tutar === 'number' ? c.tutar : '', c.dayanak || '',
        (c.notlar || []).concat(c.alinti ? ['Yazıdan: ' + c.alinti] : []).join('; ')];
    });
  };

  /* ---------- Kayıtlı sonuçlar (tarayıcıda; oturum düşerse kaldığı yerden devam) ---------- */
  const DEPO = 'konutHacziSorgu.sonuclar', DEPO_BANKA = 'konutHacziSorgu.banka', DEPO_AYAR = 'konutHacziSorgu.ayar';
  function depoOku(anahtar) { try { return JSON.parse(kok.localStorage.getItem(anahtar || DEPO) || '{}') || {}; } catch (e) { return {}; } }
  function depoYaz(v, anahtar) { try { kok.localStorage.setItem(anahtar || DEPO, JSON.stringify(v)); } catch (e) { /* dolu ya da kapalı */ } }

  /* ---------- Panel ---------- */
  function panel() {
    const d = kok.document;
    if (d.getElementById('kh-kok')) { d.getElementById('kh-kok').style.display = ''; return; }
    const st = d.createElement('style');
    st.textContent = '#kh-kok{position:fixed;left:16px;bottom:16px;z-index:2147483000;width:460px;max-height:82vh;overflow:auto;background:#fff;color:#1d2733;border:1px solid #c9d3de;border-radius:10px;box-shadow:0 8px 28px rgba(0,0,0,.18);font:13px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;padding:14px}'
      + '#kh-kok h2{font-size:15px;margin:0 0 8px;color:#3b3f73}#kh-kok .kh-x{position:absolute;right:10px;top:8px;border:0;background:none;font-size:18px;cursor:pointer;color:#567}'
      + '#kh-kok label{display:block;margin:6px 0}#kh-kok input[type=number]{width:70px}#kh-kok input[type=text]{width:100%;box-sizing:border-box}'
      + '#kh-kok button.kh-b{margin:8px 6px 0 0;padding:6px 12px;border:1px solid #3b3f73;border-radius:6px;background:#3b3f73;color:#fff;cursor:pointer}'
      + '#kh-kok button.kh-b[disabled]{opacity:.45;cursor:default}#kh-kok button.kh-ikincil{background:#fff;color:#3b3f73}'
      + '#kh-kok .kh-d{margin-top:8px;color:#456}#kh-kok ol{padding-left:26px;margin:8px 0 0}#kh-kok li{margin:4px 0}#kh-kok .kh-not{color:#8a5a00;font-size:12px}#kh-kok .kh-hata{color:#b00020}#kh-kok .kh-kucuk{font-size:12px;color:#567}';
    d.head.appendChild(st);
    const k = d.createElement('div');
    k.id = 'kh-kok';
    k.innerHTML = '<button class="kh-x" title="Kapat">×</button><h2>Konut Haczi Sorgu</h2>'
      + '<div>Excel\'deki icra dosyalarının evrak listesine bakar; konut haczi sürecinin adımını, değişik iş kararının sonucunu (onaylandı mı) ve talimat dosya numarasını bulur; banka cevaplarını okur. Yalnız sorgular.</div>'
      + '<div class="kh-kucuk kh-ortam"></div>'
      + '<label>Excel: <input type="file" accept=".xlsx" class="kh-dosya"></label>'
      + '<label class="kh-daire-s" style="display:none">İcra dairesi (Excel\'de yoksa): <input type="text" class="kh-daire" placeholder="İstanbul Anadolu 2. Banka Alacakları İcra Dairesi"></label>'
      + '<label>Başlangıç sırası <input type="number" class="kh-bas" min="1" value="1"> &nbsp; Kaç dosya <input type="number" class="kh-adet" min="1" value="10"></label>'
      + '<label title="Dosya başına arama, evrak listesi ve güncel karar (çoğu dosyada tek belge). Karar bekleyen dosyanın tevzi formu, talimat yazısı ve önceki turların kararları açılmaz. Seçim bu tarayıcıda hatırlanır"><input type="checkbox" class="kh-yalniz"> Yalnız değişik iş kararını sorgula (daha az istek)</label>'
      + '<label><input type="checkbox" class="kh-atla" checked> Kayıtlı sonucu olanları yeniden sorgulama</label>'
      + '<label title="Kayıtlı sonucunda güncel turun kararı henüz gelmemiş görünen dosyalar yeniden sorgulanır; kararı gelmiş olanlara dokunulmaz"><input type="checkbox" class="kh-bekleyen"> …ama kararı henüz gelmemiş olanları yeniden sorgula</label>'
      + '<label>İstekler arası bekleme (sn) <input type="number" class="kh-ara" min="2" value="4"></label>'
      + '<button class="kh-b kh-basla" disabled>Başlat</button><button class="kh-b kh-ikincil kh-dur" disabled>Durdur</button><button class="kh-b kh-indir" disabled>Excel\'i indir</button>'
      + '<button class="kh-b kh-karar" disabled title="Yalnız değişik iş kararlarının dökümü: onaylandı, kaldırıldı, reddedildi ya da bekleniyor; hüküm cümlesiyle birlikte sade bir Excel. Kayıtlı sonuçlardan üretilir, yeniden sorgu yapmaz">Karar listesini indir</button>'
      + '<button class="kh-b kh-ikincil kh-isim" disabled title="Kararı olan dosyalarda talimat dosyasını borçlunun adı ve soyadıyla arar (Kişi ile Ara)">Talimatı isimle ara</button>'
      + '<button class="kh-b kh-ikincil kh-banka" disabled title="Seçilen aralıktaki dosyalarda bankalardan gelen haciz cevaplarını okur: hesap yok, bakiye yok, haciz işlendi ya da bloke">Banka cevaplarını sorgula</button>'
      + '<button class="kh-b kh-ikincil kh-sil" title="Tarayıcıda saklanan sonuçları siler">Kayıtları sil</button>'
      + '<div class="kh-d"></div><ol class="kh-liste"></ol>';
    d.body.appendChild(k);
    const $ = function (c) { return k.querySelector(c); };
    let hucreler = null, kayitlar = [], ad = 'Konut Haczi Sorgu.xlsx', adKarar = 'Konut Haczi Karar Sonuçları.xlsx', durdur = false, calisiyor = false;
    let sonuclar = depoOku(), bankalar = depoOku(DEPO_BANKA);
    KH.sonuclar = sonuclar; KH.bankalar = bankalar;
    const durum = function (m, hata) { $('.kh-d').innerHTML = ''; const s = d.createElement('span'); if (hata) s.className = 'kh-hata'; s.textContent = m; $('.kh-d').appendChild(s); };
    const kayitliSay = function () { return kayitlar.filter(function (x) { return sonuclar[x.anahtar]; }).length; };
    const dugmeler = function (kapali) { ['.kh-basla', '.kh-isim', '.kh-banka'].forEach(function (c) { $(c).disabled = kapali; }); $('.kh-dur').disabled = !kapali; };
    const sorguAyari = function () { return { atla: $('.kh-atla').checked, yalnizKarar: $('.kh-yalniz').checked, bekleyen: $('.kh-bekleyen').checked }; };
    const listele = function () {
      const r = KH.kayitlar(hucreler, $('.kh-daire').value);
      kayitlar = r.kayitlar;
      $('.kh-daire-s').style.display = r.sutunlar.daire ? 'none' : '';
      const eksik = kayitlar.filter(function (x) { return !x.daire; }).length;
      const ks = kayitliSay();
      /* Varsayılan aralık: seçili kutulara göre sorgulanması gereken ilk dosyadan listenin sonuna */
      const kutular = sorguAyari();
      kutular.atla = true;
      const ilkBos = kayitlar.findIndex(function (x) { return KH.sorguGerekli(sonuclar[x.anahtar], kutular); });
      $('.kh-bas').value = ilkBos >= 0 ? ilkBos + 1 : 1;
      $('.kh-adet').value = Math.max(1, kayitlar.length - (ilkBos >= 0 ? ilkBos : 0));
      $('.kh-basla').disabled = !kayitlar.length || eksik > 0 || calisiyor;
      $('.kh-isim').disabled = !kayitlar.length || eksik > 0 || calisiyor;
      $('.kh-banka').disabled = !kayitlar.length || eksik > 0 || calisiyor;
      $('.kh-indir').disabled = !kayitlar.length;
      $('.kh-karar').disabled = !kayitlar.length;
      const bs = kayitlar.filter(function (x) { return bankalar[x.anahtar]; }).length;
      if (!kayitlar.length) durum('Excel\'de "2026/12345" biçiminde dosya numarası bulunamadı.', true);
      else if (eksik) durum(kayitlar.length + ' dosya okundu; icra dairesi sütunu yok. Daire adını yukarıya yazın.', true);
      else durum(kayitlar.length + ' dosya okundu' + (ks ? ', ' + ks + ' tanesinin sonucu bu tarayıcıda kayıtlı' : '') + (bs ? '; ' + bs + ' tanesinin banka cevapları kayıtlı' : '') + '.');
    };
    /* Sonuçlar açılan sayfanın deposunda durur: UYAP'ın kendi sayfasında ve İmza Pro'da ayrı ayrı */
    const yer = KH.ortam(kok.location);
    $('.kh-ortam').textContent = 'Çalışılan yer: ' + yer.ad + ' · sürüm ' + SURUM + (yer.girisSayfasi ? ' · Önce UYAP\'a giriş yapın, sonra yer imine yeniden tıklayın.' : '');
    $('.kh-x').onclick = function () { k.style.display = 'none'; };
    $('.kh-daire').oninput = function () { if (hucreler) listele(); };
    /* Yalnız karar seçimi tarayıcıda hatırlanır; kutular değişince varsayılan aralık yeniden hesaplanır */
    $('.kh-yalniz').checked = !!depoOku(DEPO_AYAR).yalnizKarar;
    $('.kh-yalniz').onchange = $('.kh-bekleyen').onchange = function () {
      depoYaz({ yalnizKarar: $('.kh-yalniz').checked }, DEPO_AYAR);
      if (hucreler && !calisiyor) listele();
    };
    $('.kh-dosya').onchange = async function (e) {
      const f = e.target.files[0];
      if (!f) return;
      try {
        hucreler = await KH.excelHucreler(new Uint8Array(await f.arrayBuffer()));
        ad = f.name.replace(/\.xlsx$/i, '') + ' - Konut Haczi Sorgu.xlsx';
        adKarar = f.name.replace(/\.xlsx$/i, '') + ' - Karar Sonuçları.xlsx';
        listele();
      } catch (hata) { durum('Excel okunamadı: ' + hata.message, true); }
    };
    $('.kh-dur').onclick = function () { durdur = true; durum('Durduruluyor; süren istek bitince duracak.'); };
    $('.kh-sil').onclick = function () {
      if (calisiyor) return;
      Object.keys(sonuclar).forEach(function (a) { delete sonuclar[a]; });
      Object.keys(bankalar).forEach(function (a) { delete bankalar[a]; });
      depoYaz(sonuclar); depoYaz(bankalar, DEPO_BANKA);
      $('.kh-liste').innerHTML = '';
      if (hucreler) listele(); else durum('Kayıtlı sonuçlar silindi.');
    };
    const kaydet = function (blob, dosyaAdi) {
      const a = d.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = dosyaAdi; d.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    };
    $('.kh-indir').onclick = async function () {
      /* Banka cevabı sorgulanmışsa ikinci sayfa eklenir: dosya başına (listede yinelenenler bir kez) cevapların dökümü */
      const gorulen = {};
      let bankaSatirlari = null;
      kayitlar.forEach(function (x) {
        if (gorulen[x.anahtar] || !bankalar[x.anahtar]) return;
        gorulen[x.anahtar] = true;
        bankaSatirlari = (bankaSatirlari || []).concat(KH.bankaSatirlari(x, bankalar[x.anahtar]));
      });
      kaydet(await KH.excelYaz(kayitlar.map(function (x) { return KH.satir(x, sonuclar[x.anahtar], bankalar[x.anahtar]); }), bankaSatirlari || undefined), ad);
    };
    /* Karar listesi: kayıtlı sonuçlardan, karar başına bir satır ve özet sayfası; istek gitmez */
    $('.kh-karar').onclick = async function () {
      kaydet(await KH.kararExcel(kayitlar, sonuclar), adKarar);
      durum('Karar listesi indirildi. Dosya başına güncel karar: ' + KH.kararSayimMetni(KH.kararSayim(kayitlar, sonuclar)) + '.');
    };
    const yaz = function (sira, x, s) {
      const li = d.createElement('li');
      li.value = sira;
      const b = d.createElement('div');
      b.textContent = x.no + ': ' + KH.kisaOzet(s);
      if (!s.ozet) b.className = 'kh-hata';
      li.appendChild(b);
      const n = (s.ozet ? s.ozet.notlar : s.notlar) || [];
      if (n.length) { const e = d.createElement('div'); e.className = 'kh-not'; e.textContent = n.join('; '); li.appendChild(e); }
      $('.kh-liste').appendChild(li);
      li.scrollIntoView({ block: 'nearest' });
    };
    $('.kh-basla').onclick = async function () {
      const bas = Math.max(1, +$('.kh-bas').value || 1), adet = Math.max(1, +$('.kh-adet').value || 10), ayar = sorguAyari();
      const is = KH.isListesi(kayitlar, bas, adet, function (s) { return !KH.sorguGerekli(s, ayar); }, sonuclar);
      if (!is.length) { durum('Sorgulanacak dosya yok (seçilen aralıktaki dosyaların sonucu kayıtlı' + (ayar.bekleyen ? ', kararı bekleyen de yok' : '') + ').', true); return; }
      durdur = false; calisiyor = true;
      dugmeler(true); $('.kh-liste').innerHTML = '';
      let ileti = '';
      const bag = KH.baglanti({ aralik: Math.max(2, +$('.kh-ara').value || 4) * 1000, bildir: function (m) { durum(ileti + ' ' + m, true); } });
      let i = 0, yapilan = 0, durdu = '';
      const seri = KH.hataSayaci();
      for (const y of is) {
        if (durdur) break;
        i++;
        ileti = i + '/' + is.length + ': ' + y.x.no + (ayar.yalnizKarar ? ' kararı sorgulanıyor…' : ' sorgulanıyor…');
        durum(ileti);
        let s;
        try {
          s = await KH.dosyaSorgula(bag, y.x, { yalnizKarar: ayar.yalnizKarar });
          /* Yalnız karar sorgusu, dosyanın daha önce isimle bulunmuş talimat dosyalarını silmez */
          const eski = sonuclar[y.x.anahtar];
          if (ayar.yalnizKarar && eski && eski.isim && s.ozet) s.isim = eski.isim;
        }
        catch (hata) {
          if (DURDURAN.indexOf(hata.kod) !== -1) { durdu = KH.durmaMesaji(hata); break; }
          s = { daire: y.x.daire, no: y.x.no, notlar: [], ozet: null, durum: hata.kod === 'ATLA' ? 'Atlandı' : 'Hata', mesaj: hata.message, gecici: hata.kod !== 'ATLA' };
        }
        s.zaman = new Date().toISOString();
        /* Geçici hatalar kaydedilmez: sonraki çalıştırmada yeniden sorgulanır */
        if (!s.gecici) { sonuclar[y.x.anahtar] = s; depoYaz(sonuclar); }
        yapilan++;
        yaz(y.sira, y.x, s);
        if (seri(s.gecici)) { durdu = KH.seriMesaji(s.mesaj); break; }
      }
      calisiyor = false;
      dugmeler(false);
      if (durdu) durum(durdu, true);
      else durum((durdur ? 'Durduruldu: ' : 'Bitti: ') + yapilan + ' dosya sorgulandı' + (ayar.yalnizKarar ? ' (yalnız karar)' : '') + '; listedeki ' + kayitlar.length + ' satırın ' + kayitliSay() + ' tanesinin sonucu hazır. Güncel karar: ' + KH.kararSayimMetni(KH.kararSayim(kayitlar, sonuclar)) + '. "Excel\'i indir" ya da "Karar listesini indir" ile alın.');
    };
    /* Banka cevapları: seçilen aralıktaki dosyalarda bankalardan gelen haciz cevaplarını okur; sonuç ayrı depoda (bankalar) tutulur */
    $('.kh-banka').onclick = async function () {
      const bas = Math.max(1, +$('.kh-bas').value || 1), adet = Math.max(1, +$('.kh-adet').value || 10);
      const atla = $('.kh-atla').checked;
      /* Taranmış cevabı okunamamış kayıtlı dosyalar yeniden sorgulanır; öteki cevapları kayıttan alınır */
      const is = KH.isListesi(kayitlar, bas, adet, function (b) { return atla && !!b && !KH.taramaBekliyor(b); }, bankalar);
      if (!is.length) { durum('Sorgulanacak dosya yok: seçilen aralıktaki dosyaların banka cevapları kayıtlı. Başlangıç sırasını ve dosya sayısını değiştirin ya da kutunun işaretini kaldırın.', true); return; }
      durdur = false; calisiyor = true;
      dugmeler(true); $('.kh-liste').innerHTML = '';
      let ileti = '';
      const bag = KH.baglanti({ aralik: Math.max(2, +$('.kh-ara').value || 4) * 1000, bildir: function (m) { durum(ileti + ' ' + m, true); } });
      let i = 0, yapilan = 0, olumlu = 0, durdu = '';
      const seri = KH.hataSayaci();
      for (const y of is) {
        if (durdur) break;
        i++;
        ileti = i + '/' + is.length + ': ' + y.x.no + ' banka cevapları okunuyor…';
        durum(ileti);
        let b;
        try { b = await KH.bankaSorgula(bag, y.x, { onceki: atla ? bankalar[y.x.anahtar] : null }); }
        catch (hata) {
          if (DURDURAN.indexOf(hata.kod) !== -1) { durdu = KH.durmaMesaji(hata, 'Banka cevaplarını sorgula'); break; }
          if (hata.kod === 'PDFYOK') { durdu = hata.message + '.'; break; }
          b = { daire: y.x.daire, no: y.x.no, cevaplar: [], notlar: [], durum: (hata.kod === 'ATLA' ? 'Atlandı: ' : 'Hata: ') + hata.message, gecici: hata.kod !== 'ATLA' };
        }
        b.zaman = new Date().toISOString();
        if (!b.gecici) { bankalar[y.x.anahtar] = b; depoYaz(bankalar, DEPO_BANKA); }
        if (b.cevaplar.some(function (c) { return c.kod === 'G' || c.kod === 'A' || c.kod === 'B'; })) olumlu++;
        yapilan++;
        const li = d.createElement('li');
        li.value = y.sira;
        const e = d.createElement('div');
        e.textContent = y.x.no + ': ' + KH.bankaOzeti(b);
        if (b.gecici) e.className = 'kh-hata';
        li.appendChild(e);
        const n = (b.notlar || []).concat(b.cevaplar.filter(function (c) { return c.kod === 'E' || c.kod === 'F'; }).map(function (c) { return c.banka + ': ' + (c.notlar || []).join(', '); }));
        if (n.length) { const t = d.createElement('div'); t.className = 'kh-not'; t.textContent = n.join('; '); li.appendChild(t); }
        $('.kh-liste').appendChild(li);
        li.scrollIntoView({ block: 'nearest' });
        if (seri(b.gecici)) { durdu = KH.seriMesaji(b.durum); break; }
      }
      calisiyor = false;
      dugmeler(false);
      if (durdu) durum(durdu, true);
      else durum((durdur ? 'Durduruldu: ' : 'Bitti: ') + yapilan + ' dosyanın banka cevapları okundu; ' + olumlu + ' dosyada gönderilen para, bloke ya da işlenmiş haciz var. "Excel\'i indir" ile alın (ikinci sayfa: Banka Cevapları).');
    };
    /* İkinci geçiş: kararı olan dosyalarda talimat dosyasını borçlu adıyla arar; sonuç aynı kayda (isim) yazılır */
    $('.kh-isim').onclick = async function () {
      const is = KH.isimListesi(kayitlar, sonuclar, $('.kh-atla').checked);
      if (!is.length) { durum('İsimle aranacak dosya yok: kararı olan dosyaların hepsi aranmış ya da liste henüz sorgulanmamış.', true); return; }
      durdur = false; calisiyor = true;
      dugmeler(true); $('.kh-liste').innerHTML = '';
      let ileti = '';
      const bag = KH.baglanti({ aralik: Math.max(2, +$('.kh-ara').value || 4) * 1000, bildir: function (m) { durum(ileti + ' ' + m, true); } });
      let i = 0, yapilan = 0, bulunan = 0, durdu = '';
      const seri = KH.hataSayaci();
      for (const y of is) {
        if (durdur) break;
        i++;
        ileti = i + '/' + is.length + ': ' + y.x.no + ' isimle aranıyor…';
        durum(ileti);
        let im;
        try { im = await KH.talimatAra(bag, y.x, sonuclar[y.x.anahtar]); }
        catch (hata) {
          if (DURDURAN.indexOf(hata.kod) !== -1) { durdu = KH.durmaMesaji(hata, 'Talimatı isimle ara'); break; }
          im = { durum: (hata.kod === 'ATLA' ? 'Atlandı: ' : 'Hata: ') + hata.message, talimatlar: [], notlar: [], gecici: hata.kod !== 'ATLA' };
        }
        im.zaman = new Date().toISOString();
        if (!im.gecici) { sonuclar[y.x.anahtar].isim = im; depoYaz(sonuclar); }
        if (im.talimatlar.some(function (t) { return t.yeni; })) bulunan++;
        yapilan++;
        const li = d.createElement('li');
        li.value = y.sira;
        const b = d.createElement('div');
        b.textContent = y.x.no + ': ' + KH.isimOzet(im);
        if (im.gecici) b.className = 'kh-hata';
        li.appendChild(b);
        if (im.notlar.length) { const e = d.createElement('div'); e.className = 'kh-not'; e.textContent = im.notlar.join('; '); li.appendChild(e); }
        $('.kh-liste').appendChild(li);
        li.scrollIntoView({ block: 'nearest' });
        if (seri(im.gecici)) { durdu = KH.seriMesaji(im.durum); break; }
      }
      calisiyor = false;
      dugmeler(false);
      if (durdu) durum(durdu, true);
      else durum((durdur ? 'Durduruldu: ' : 'Bitti: ') + yapilan + ' dosya isimle arandı; ' + bulunan + ' dosyada evrak listesinde olmayan talimat dosyası bulundu. "Excel\'i indir" ile alın.');
    };
  }

  KH.surum = SURUM;
  KH.panel = panel;
  if (typeof module !== 'undefined' && module.exports) module.exports = KH;
  else {
    kok.KonutHacziSorgu = KH;
    if (kok.document && !kok.__khTest) panel();
  }
})(typeof window !== 'undefined' ? window : globalThis);
