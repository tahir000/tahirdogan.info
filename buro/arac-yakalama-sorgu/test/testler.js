/* Araç Yakalama Sorgu testleri: sahte portal ve uydurma verilerle. Tarayıcıda test.html, komut satırında "node testler.js" */
(function () {
  'use strict';
  const tarayici = typeof document !== 'undefined';
  const A = tarayici ? window.AracYakalamaSorgu : require('../bot.js');
  const I = A._ic, sonuc = [];
  function esit(ad, a, b) { sonuc.push({ ad: ad, ok: JSON.stringify(a) === JSON.stringify(b), a: a, b: b }); }

  const PARK = { parkaCekilmeTarihi: '5.3.2030 14:07:00', veriGirisTarihi: '06.03.2030 09:00:00', parkaCekilmeNedeni: 'Yakalama', yakalandigiYer: 'Örnek Caddesi', otoparkIl: 'ÖRNEKİL', otoparkIlce: 'Örnekilçe', otoparkAdi: 'Örnek Yediemin', otoparkAdres: 'Örnek Mah. 1', otoparkTelefon: '0000', teslimDurumu: 'Otoparkta' };
  const SERH = { ekleyenBirim: 'Örnekköy 1. İcra Dairesi', evrakSayisi: '2030-001234 İcra', eklemeTarihi: '01/02/2030', takyidatAdi: 'Yakalama', kurumAd: 'Adalet Bakanlığı' };
  function mah(park, serhler, ek) { return { hasError: false, sorguSonucDVO: Object.assign({ mahrumiyetBilgileri: { hatakod: 0, output: serhler || [SERH] }, otoparkBilgileri: park, otoparkSorguHatali: false }, ek || {}) }; }

  /* ---- Yanıt okuma ---- */
  const v = I.mahrumiyetCoz(mah([PARK]), '2030/1234');
  esit('Otopark kaydı var: yakalandı, tarih düzeltilir', [v.sonuc, v.kayit.tarih, v.kayit.ad, v.kayit.teslim], ['YAKALANDI', '05.03.2030 14:07', 'Örnek Yediemin', 'Otoparkta']);
  esit('Yakalama şerhi bu dosyadan', v.serh, 'Bu dosyadan: 01.02.2030');
  esit('Otopark kaydı yok: yakalanmadı', I.mahrumiyetCoz(mah([]), '2030/1234').sonuc, 'YAKALANMADI');
  esit('Otopark alanı null ve hata yok: yakalanmadı', I.mahrumiyetCoz(mah(null), '2030/1234').sonuc, 'YAKALANMADI');
  esit('Otopark servisi hatalı: alınamadı, yakalanmadı sayılmaz', I.mahrumiyetCoz(mah([], null, { otoparkSorguHatali: true }), '2030/1234').sonuc, 'ALINAMADI');
  esit('Yanıtta otopark bölümü hiç yok: alınamadı', I.mahrumiyetCoz({ hasError: false, sorguSonucDVO: { mahrumiyetBilgileri: { output: [] } } }, '2030/1234').sonuc, 'ALINAMADI');
  esit('hasError, metin ve boş yanıt: alınamadı', [Object.assign(mah([]), { hasError: true }), { sorguSonucDVO: 'Servis hatası' }, null].map(function (x) { return I.mahrumiyetCoz(x, '2030/1234').sonuc; }), ['ALINAMADI', 'ALINAMADI', 'ALINAMADI']);
  const eski = I.mahrumiyetCoz(mah([Object.assign({}, PARK, { parkaCekilmeTarihi: '10.01.2029 10:00:00' })]), '2030/1234');
  esit('Şerhten önceki otopark kaydı: elle bakılır', eski.sonuc, 'ESKI');
  const cok = I.mahrumiyetCoz(mah([Object.assign({}, PARK, { parkaCekilmeTarihi: '10.01.2029 10:00:00', otoparkAdi: 'Eski' }), PARK]), '2030/1234');
  esit('Birden çok kayıt: en yenisi, notla', [cok.sonuc, cok.kayit.ad, /2 otopark kaydı/.test(cok.not)], ['YAKALANDI', 'Örnek Yediemin', true]);
  esit('Aynı sayıyla başlayan başka dosyanın şerhi bizim değil', /^Başka dosyadan/.test(I.mahrumiyetCoz(mah([], [Object.assign({}, SERH, { evrakSayisi: '2030/12345' })]), '2030/1234').serh), true);
  esit('Yalnız haciz şerhi: yakalama görünmüyor', I.mahrumiyetCoz(mah([], [Object.assign({}, SERH, { takyidatAdi: 'Haciz' })]), '2030/1234').serh, 'Görünmüyor');
  esit('Dosya sonucu sırası', [['YAKALANMADI', 'YAKALANDI'], ['YAKALANMADI', 'ALINAMADI'], ['YAKALANMADI'], []].map(function (l) { return I.dosyaSonucu(l.map(function (s) { return { sonuc: s }; })); }), ['YAKALANDI', 'ALINAMADI', 'YAKALANMADI', 'ARAC_YOK']);
  esit('Plaka eşleşmesi (yıldızlı ve boşluklu)', [I.plakaUyar('34 ABC 123', '34ABC123'), I.plakaUyar('34ABC123', '34***123'), I.plakaUyar('34ABC123', '34*23'), I.plakaUyar('34ABC123', '34ABC124'), I.plakaUyar('', '34ABC123')], [true, true, true, false, false]);
  esit('UYAP adresi tanınır, benzeri tanınmaz', [I.uyapMi('avukat.uyap.gov.tr'), I.uyapMi('uyap.gov.tr.ornek.com')], [true, false]);

  /* ---- Liste ---- */
  const l1 = I.isleriCikar([['Rapor'], ['Sıra', 'İcra Dairesi', 'Dosya No', 'Borçlu', 'Plaka', 'Yakalama Talebi'],
    [1, 'Örnekköy 1. İcra Dairesi', '2030/1234', 'Ayşe Örneksoy', '34 ABC 123', new Date(Date.UTC(2030, 0, 5))], [2, 'Örnekköy 2. İcra Dairesi', '2030/55', 'Örnek A.Ş.', '', ''], [3, 'Örnekköy 2. İcra Dairesi', '2030/56', 'Örnek A.Ş.', '', 'HAYIR'], [4, 'Örnekköy 1. İcra Müdürlüğü', '2030/1234', 'Ali Örnek', '', 'EVET'], [5, '', '2030/77', '', '', 'EVET']]);
  esit('Yalnız yakalama talebi olan satırlar; aynı dosya birleşir', [l1.isler.map(function (i) { return i.dosyaNo; }), l1.isler[0].borclular.length, l1.isler[0].plakalar, l1.talepsiz, l1.dairesiz], [['2030/1234'], 2, ['34ABC123'], 2, 1]);
  const l2 = I.isleriCikar([['Büro Dosya No', 'Birim', 'Esas No', 'Yakalama Avansı'], ['2020/1', 'Örnekköy 1. İcra Dairesi', '2030/9', ''], ['2020/2', 'Örnekköy 1. İcra Dairesi', '2030/10', 100]]);
  esit('Büro numarası alınmaz, avans sütunu süzgeç sayılmaz', [l2.isler.map(function (i) { return i.dosyaNo; }), l2.talepSutunu], [['2030/9', '2030/10'], '']);
  esit('Başlıksız liste, daire ve numara aynı hücrede', I.isleriCikar([['Örnekköy 5. İcra Dairesi 2030/123'], ['Örnekköy 6. İcra Dairesi - 2030/0124']]).isler.map(function (i) { return i.daire + '#' + i.dosyaNo; }), ['Örnekköy 5. İcra Dairesi#2030/123', 'Örnekköy 6. İcra Dairesi#2030/124']);
  esit('Başlıksız iki sütun', I.isleriCikar([['Örnekköy 5. İcra Dairesi', '2030/123']]).isler.map(function (i) { return i.daire + '#' + i.dosyaNo; }), ['Örnekköy 5. İcra Dairesi#2030/123']);
  esit('Numarasız liste hata verir', !!I.isleriCikar([['Ad'], ['Ayşe']]).hata, true);

  /* ---- Sahte portal ---- */
  function portal(o) {
    o = Object.assign({ hak: 5, borclular: 1, araclar: 2, mahDuser: false, kapali: false, mah: function () { return mah([]); } }, o || {});
    const p = { istekler: [], hak: o.hak, saat: 0, beklenen: [] };
    const yanit = function (d, durum) { return { ok: !durum || durum < 400, status: durum || 200, headers: { get: function () { return null; } }, text: async function () { return typeof d === 'string' ? d : JSON.stringify(d); } }; };
    p.fetch = async function (url, s) {
      const uc = url.split('/').pop(), g = JSON.parse(s.body);
      p.istekler.push({ url: url, uc: uc, govde: g, basliklar: s.headers });
      if (o.bozuk) { const b = o.bozuk(uc, p.istekler.length); if (b !== undefined) { if (b === 'KOPUK') throw new Error('ağ'); return yanit(b.d, b.durum); } }
      if (uc === 'avukat_mahkemeleri_sorgula.ajx') return yanit([{ birimId: 11, birimAdi: 'Örnekköy 1. İcra Dairesi' }, { birimId: 12, birimAdi: 'Örnekköy 2. İcra Dairesi' }]);
      if (uc === 'search_phrase_detayli.ajx') return yanit([(g.dosyaDurumKod === (o.kapali ? 1 : 0)) && !o.yok ? [{ dosyaNo: g.dosyaYil + '/' + g.dosyaSira, dosyaId: 'd' + g.dosyaSira, dosyaTurKod: 35, dosyaDurum: o.kapali ? 'Kapalı' : 'Açık' }] : []]);
      if (uc === 'dosya_borclu_list.ajx') return yanit(Array.from({ length: o.borclular }, function (_, i) { return { kisiKurumId: i + 1, turu: 0, kisiTumDVO: { adi: ['AYŞE', 'ALİ', 'CAN'][i], soyadi: 'ÖRNEKSOY' } }; }));
      if (uc === 'ws_sorgu_bakiyesi.ajx') return yanit(o.bakiyeYok ? {} : { sorguKalanIslemSayisi: p.hak });
      if (uc === 'borclu_bilgileri_goruntule_egm_brd.ajx') { p.hak--; return yanit(o.araclar ? { sorguSonucDVO: { aracBilgileri: { aracSayisi: o.araclar, aracList: Array.from({ length: o.araclar }, function (_, i) { return { plaka: '34***12' + i, plakaSifreli: 'gizli' + g.kisiKurumId + i, marka: 'ÖRNEK', model: '2020' }; }) } } } : { hasError: true, sorguSonucDVO: 'Kişiye ait araç kaydı yok.' }); }
      if (uc === 'borclu_bilgileri_goruntule_arac_mahrumiyet_brd.ajx') { if (o.mahDuser) p.hak--; return yanit(o.mah(g)); }
      throw new Error('beklenmeyen uç: ' + uc);
    };
    p.baglanti = I.baglantiKur({ fetch: p.fetch, konum: o.konum || { hostname: 'avukat.uyap.gov.tr', host: 'avukat.uyap.gov.tr' }, taban: o.taban, simdi: function () { return p.saat; }, bekle: async function (ms) { p.beklenen.push(ms); p.saat += ms; } });
    p.say = function (uc) { return p.istekler.filter(function (i) { return i.uc.indexOf(uc) !== -1; }).length; };
    return p;
  }
  const is = function (no, ek) { return Object.assign({ daire: 'Örnekköy 1. İcra Dairesi', dosyaNo: no, borclular: [], plakalar: [], anahtar: 'ÖRNEKKÖY1|' + no }, ek || {}); };
  const ayar = I.ayarDuzelt({});

  async function calistir() {
    let p = portal({ mah: function (g) { return mah(g.plaka === 'gizli11' ? [PARK] : []); } });
    p.saat = 1000;
    let r = await p.baglanti.sorgula(is('2030/1234'), ayar);
    esit('İki araçtan biri yakalanmış', [r.sonuc, r.araclar.map(function (a) { return a.sonuc; })], ['YAKALANDI', ['YAKALANMADI', 'YAKALANDI']]);
    const m = p.istekler.filter(function (i) { return /mahrumiyet/.test(i.uc); })[0];
    esit('Mahrumiyet isteği portalın gövdesiyle ve kök yoldan gider', [m.url, m.govde], ['/borclu_bilgileri_goruntule_arac_mahrumiyet_brd.ajx', { plaka: 'gizli10', dosyaId: 'd1234', kisiKurumId: 1 }]);
    esit('Doğrudan UYAP\'ta İmza Pro başlığı gitmez', 'X-Dosya-No' in m.basliklar, false);
    esit('Şifreli plaka sonuca yazılmaz', JSON.stringify(r).indexOf('gizli') === -1, true);
    esit('Mahrumiyet sorgusunun hakka etkisi ölçüldü', p.baglanti.mahrumiyetDusuyor(), false);
    esit('Her istekten önce en az 5 sn beklenir', p.beklenen.length === p.istekler.length - 1 && p.beklenen.every(function (b) { return b === 5000; }), true);

    p = portal({ konum: { hostname: 'ornek.test', host: 'ornek.test' }, taban: '/on/' });
    await p.baglanti.sorgula(is('2030/1'), ayar);
    esit('İmza Pro\'da önek ve denetim başlıkları kullanılır', [p.istekler[2].url, p.istekler[2].basliklar['X-Dosya-No']], ['/on/dosya_borclu_list.ajx', encodeURIComponent('2030/1')]);

    p = portal({ hak: 0 }); r = await p.baglanti.sorgula(is('2030/2'), ayar);
    esit('Hak bitmişse EGM sorgusu hiç gitmez', [r.sonuc, p.say('egm'), p.say('mahrumiyet')], ['HAK', 0, 0]);
    p = portal({ hak: 2, borclular: 3 }); r = await p.baglanti.sorgula(is('2030/2'), ayar);
    esit('Hak bütün borçlulara yetmezse dosyaya yakalanmadı denmez', [r.sonuc, p.say('egm'), p.hak], ['HAK', 2, 0]);
    p = portal({ hak: 3, mahDuser: true, araclar: 6 }); r = await p.baglanti.sorgula(is('2030/2'), ayar);
    esit('Mahrumiyet haktan düşüyorsa hak sıfırın altına inmez', [p.hak, p.say('mahrumiyet'), r.sonuc], [0, 2, 'ALINAMADI']);
    p = portal({ bakiyeYok: true }); let hata = ''; try { await p.baglanti.sorgula(is('2030/2'), ayar); } catch (e) { hata = e.message; }
    esit('Hak okunamazsa sorgu yapılmaz', [/okunamadı/.test(hata), p.say('egm')], [true, 0]);

    p = portal({ araclar: 0 }); esit('Araç kaydı yok', (await p.baglanti.sorgula(is('2030/3'), ayar)).sonuc, 'ARAC_YOK');
    p = portal({ kapali: true }); esit('Kapalı dosya', (await p.baglanti.sorgula(is('2030/3'), ayar)).sonuc, 'KAPALI');
    p = portal({ yok: true }); esit('Bulunamayan dosya', (await p.baglanti.sorgula(is('2030/3'), ayar)).sonuc, 'BULUNAMADI');
    p = portal(); esit('Bilinmeyen daire', (await p.baglanti.sorgula(is('2030/3', { daire: 'Başkayer 9. İcra Dairesi' }), ayar)).sonuc, 'ELLE');
    p = portal({ araclar: 4 }); r = await p.baglanti.sorgula(is('2030/3', { plakalar: ['34ABC122'] }), ayar);
    esit('Listede plaka varsa yalnız o araca bakılır', [r.araclar.length, r.araclar[0].plaka], [1, '34***122']);
    p = portal({ araclar: 12 }); r = await p.baglanti.sorgula(is('2030/3'), ayar);
    esit('Araç sınırı aşılırsa yakalanmadı denmez, not düşülür', [r.sonuc, r.araclar.length, /12 araç/.test(r.not)], ['ALINAMADI', 10, true]);
    p = portal({ borclular: 2 }); r = await p.baglanti.sorgula(is('2030/3', { borclular: ['Ali Örneksoy'] }), ayar);
    esit('Çok borçluda listedeki borçlu seçilir', [p.say('egm'), r.araclar[0].borclu], [1, 'ALİ ÖRNEKSOY']);

    /* ---- Motor ---- */
    let saat = new Date(2030, 2, 10, 10, 0).getTime();
    const kur = function (p2, kayitlar) { return I.motorKur({ baglanti: p2.baglanti, kayitlar: kayitlar, simdi: function () { return saat; }, kaydet: function (k) { kayitlar.__say = undefined; delete kayitlar.__say; kayitlar = k; } }); };
    const kayitlar = {};
    p = portal({ mah: function (g) { return mah(g.dosyaId === 'd1' ? [PARK] : []); } });
    let mo = kur(p, kayitlar); mo.yukle([is('2030/1'), is('2030/2')]); await mo.baslat();
    esit('Motor listeyi bitirir', [mo.durum().sayim, mo.durum().nedenKod, mo.durum().bekleyen], [{ YAKALANDI: 1, YAKALANMADI: 1 }, 'BITTI', 0]);
    const s = mo.sayfalar();
    esit('Excel sayfaları', [s.map(function (x) { return x.ad; }), s[0].satirlar.length, s[1].satirlar.length, s[0].satirlar[1].length === s[0].satirlar[0].length, s[0].genislikler.length === s[0].satirlar[0].length], [['Yakalananlar', 'Tüm Dosyalar', 'Özet'], 3, 5, true, true]);
    esit('Özet toplamı', s[2].satirlar.slice(-1)[0], ['TOPLAM', 2]);
    saat += 86400000;
    esit('Ertesi gün yalnız yakalanmayan yeniden sorgulanır', mo.durum().bekleyen, 1);
    mo.ayarla({ yakalananAtla: false }); esit('Kutu kaldırılırsa yakalanan da sorgulanır', mo.durum().bekleyen, 2);

    const durdur = async function (ad, bozuk, kod) {
      const k = {}, q = portal({ bozuk: bozuk }), x = kur(q, k);
      x.yukle([is('2030/1'), is('2030/2')]); await x.baslat();
      esit(ad, [x.durum().nedenKod, Object.keys(k).length], [kod, 0]);
      return q;
    };
    await durdur('Oturum düşünce durur, sonuç yazmaz', function (uc) { if (/mahrumiyet/.test(uc)) return { d: '<root><error>nosessionobject</error></root>', durum: 200 }; }, 'OTURUM');
    await durdur('401 oturum sayılır', function (uc) { if (/borclu_list/.test(uc)) return { d: '{}', durum: 401 }; }, 'OTURUM');
    await durdur('Erişim kısıtında durur', function (uc) { if (/egm/.test(uc)) return { d: '{}', durum: 403 }; }, 'KISIT');
    await durdur('Güvenlik doğrulamasında durur', function (uc) { if (/egm/.test(uc)) return { d: { errorCode: 'PRTL_GNL_100063' } }; }, 'CAPTCHA');
    const q504 = await durdur('504 bulunamadı sayılmaz, iki kez denenip durur', function (uc) { if (/phrase/.test(uc)) return { d: 'x', durum: 504 }; }, 'BAGLANTI');
    esit('504\'te toplam üç deneme', q504.say('phrase'), 3);
    await durdur('Bağlantı koparsa durur', function (uc) { if (/egm/.test(uc)) return 'KOPUK'; }, 'BAGLANTI');
    await durdur('Meşgul hesapta durur', function (uc) { if (/egm/.test(uc)) return { d: { errorCode: 'PRTL_GNL_10001-61' } }; }, 'MESGUL');

    const k3 = {}, p3 = portal({ bozuk: function (uc) { if (/egm/.test(uc)) return { d: { errorCode: 'X1', error: 'Örnek hata' } }; } }), m3 = kur(p3, k3);
    m3.yukle([1, 2, 3, 4].map(function (n) { return is('2030/' + n); })); await m3.baslat();
    esit('Art arda üç hatada durur', [m3.durum().nedenKod, m3.durum().sayim], ['HATA', { HATA: 3, BEKLIYOR: 1 }]);
    esit('Hatalı dosya aynı gün yeniden sıraya girer', m3.durum().bekleyen, 4);
    const p4 = portal(), m4 = kur(p4, {}); m4.ayarla({ enCokDosya: 1 }); m4.yukle([is('2030/1'), is('2030/2')]); await m4.baslat();
    esit('Dosya sınırında durur', [m4.durum().nedenKod, m4.durum().bekleyen], ['SINIR', 1]);
    esit('Bekleme 3 saniyenin altına inmez', I.ayarDuzelt({ aralikSn: 0 }).aralikSn, 3);

    /* ---- Excel gidiş dönüş ve panel (yalnız tarayıcıda) ---- */
    const bayt = await I.excel.ExcelYazici.bayt(s, {});
    esit('Excel üretilir (zip)', [bayt[0], bayt[1]], [0x50, 0x4B]);
    if (tarayici) {
      const liste = await I.excel.ExcelYazici.bayt([{ ad: 'Boş', satirlar: [['x']] }, { ad: 'Liste', satirlar: [['İcra Dairesi', 'Dosya No', 'Yakalama Talebi'], ['Örnekköy 1. İcra Dairesi', '2030/1', 'EVET'], ['Örnekköy 1. İcra Dairesi', '2030/2', 'HAYIR']] }], {});
      const c = await I.listeOku(liste, 'liste.xlsx');
      esit('Excel listesi okunur, dolu sayfa seçilir', [c.sayfa, c.isler.length, c.talepsiz], ['Liste', 1, 1]);
      const geri = await I.excel.ExcelOkuyucu.oku(bayt, 'sonuc.xlsx');
      esit('Sonuç Excel\'i geri okunur', [geri.length, geri[0].satirlar[1][6]], [3, 'YAKALANDI']);
      const eskiKayit = localStorage.getItem('aracYakalamaSorgu.kayit');
      I.panelKur(portal().baglanti);
      esit('Panel kurulur; liste yokken Başlat kapalı', [!!document.querySelector('.ays h2'), Array.from(document.querySelectorAll('.ays button')).filter(function (b) { return b.textContent === 'Başlat'; })[0].disabled], [true, true]);
      esit('Panel açılışta kayıt değiştirmez', localStorage.getItem('aracYakalamaSorgu.kayit'), eskiKayit);
      if (!/[?&]panel/.test(location.search)) document.querySelector('.ays-yuzen').remove();
    }
  }

  calistir().catch(function (e) { sonuc.push({ ad: 'Testler yarıda kaldı: ' + (e && e.stack || e), ok: false }); }).then(function () {
    const kalan = sonuc.filter(function (x) { return !x.ok; });
    const ozet = kalan.length ? kalan.length + ' test KALDI (' + sonuc.length + ' testten)' : sonuc.length + ' testin hepsi geçti';
    if (!tarayici) {
      kalan.forEach(function (x) { console.log('KALDI: ' + x.ad + '\n  çıkan:    ' + JSON.stringify(x.a) + '\n  beklenen: ' + JSON.stringify(x.b)); });
      console.log(ozet); process.exitCode = kalan.length ? 1 : 0; return;
    }
    document.getElementById('ozet').textContent = ozet; document.getElementById('ozet').className = kalan.length ? 'hata' : 'ok';
    sonuc.forEach(function (x) {
      const li = document.createElement('li'); li.textContent = (x.ok ? 'Geçti: ' : 'KALDI: ') + x.ad; li.className = x.ok ? 'ok' : 'hata';
      if (!x.ok) { const pre = document.createElement('pre'); pre.textContent = 'çıkan:    ' + JSON.stringify(x.a) + '\nbeklenen: ' + JSON.stringify(x.b); li.appendChild(pre); }
      document.getElementById('sonuc').appendChild(li);
    });
  });
})();
