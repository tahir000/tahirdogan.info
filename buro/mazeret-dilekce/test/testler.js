/*
 * Mazeret Dilekçesi testleri. test.html açılınca çalışır; sonuç sayfaya ve sekme
 * başlığına yazılır ("TEST 40/40" gibi). Örneklerdeki bilgiler uydurmadır.
 */
(async function (kok) {
  'use strict';
  const M = kok.Mazeret, U = kok.Udf, Z = kok.Zip, X = kok.Ornekler;
  const cikti = [];
  let gecen = 0, kalan = 0;

  function eq(gelen, beklenen, ad) {
    const a = JSON.stringify(gelen), b = JSON.stringify(beklenen);
    if (a === b) { gecen++; cikti.push('ok    ' + ad); }
    else { kalan++; cikti.push('HATA  ' + ad + '\n        beklenen: ' + b + '\n        gelen:    ' + a); }
  }
  function ok(kosul, ad) { eq(!!kosul, true, ad); }
  function bul(liste, no, birim) { return liste.find(function (k) { return k.no === no && (!birim || k.birim.indexOf(birim) >= 0); }); }

  try {
    /* 1) Yardımcılar */
    eq(['09:35', '10:28', '09:00', '10:40', '11:10', '10:50', '12:00', '10:13', '16:06'].map(M.saatEki),
      ["09:35'te", "10:28'de", "09:00'da", "10:40'ta", "11:10'da", "10:50'de", "12:00'de", "10:13'te", "16:06'da"], 'saat ekleri');
    eq([M.mahkemeKisa('İstanbul Anadolu 71. Asliye Ceza Mahkemesi'), M.mahkemeKisa('İstanbul 4. Asliye Ticaret Mahkemesi'), M.mahkemeKisa('İstanbul 33. İcra Ceza Mahkemesi')],
      ['Anadolu 71. ACM', '4. ATM', '33. İcra Ceza'], 'mahkeme kısaltması');
    eq([M.kisaAd('Ayşe Deneme'), M.kisaAd('ÖRN'), M.kisaAd('DYİ')], ['A. Deneme', 'ÖRN', 'DYİ'], 'klasör için kısa ad');
    eq(M.aciklamaBol('MAZERET - DENİZ (VEKİLLİKTEN ÇEKİLDİK).'), { bas: 'MAZERET - DENİZ', not: 'VEKİLLİKTEN ÇEKİLDİK' }, 'açıklama ve not ayrılır');
    eq([M.tarihCoz(X.seri(12, 3, 2030, 9, 35)), M.tarihCoz('13.03.2030 11:00')],
      [{ gun: 12, ay: 3, yil: 2030, saat: 9, dk: 35 }, { gun: 13, ay: 3, yil: 2030, saat: 11, dk: 0 }], 'Excel seri tarihi ve metin tarih');

    /* 2) Haftalık liste */
    const xlsx = await X.xlsx(X.haftalikSatirlar());
    const kayitlar = M.haftalikListe(M.excelSatirlari(xlsx));
    eq(kayitlar.length, 8, 'başlık ve boş satır dışında 8 duruşma');
    const k101 = bul(kayitlar, '2030/101');
    eq([k101.birim, k101.tarih, k101.saat, k101.kod, k101.karsi, k101.aciklama],
      ['İstanbul 4. Asliye Ticaret Mahkemesi', '12.03.2030', '09:35', 'DYİ', ['Kadir Denemeoğlu'], 'MAZERET - DENİZ'], 'satır alanları; başlıksız açıklama sütunu okunur');
    eq(bul(kayitlar, '2030/202').karsi, ['Selma Örneksoy', 'Test Kalıp Ltd.'], 'birden çok karşı taraf virgülle ayrılır');
    eq(bul(kayitlar, '2030/55').saat, '11:00', 'metin olarak yazılmış tarih ve saat');
    eq(M.mazeretler(kayitlar, 'DENİZ').map(function (k) { return k.no; }), ['2030/101', '2029/707', '2030/202', '2030/444', '2030/515', '2030/616'], 'yalnız DENİZ\'e yazılan mazeretler (küçük harf de)');
    eq(M.mazeretler(kayitlar, '').length, 7, 'filtre yoksa tüm mazeretler');
    eq(M.mazeretler(kayitlar, 'kemal, deniz').length, 7, 'virgülle birden çok kişi');
    eq(M.mazeretler(kayitlar, 'DEN').length, 0, 'ad tam kelime olarak aranır');

    /* 3) İmza Pro listesi */
    const liste1 = M.listeCoz(X.gun1Satirlari().join('\n'));
    eq(liste1.map(function (k) { return k.no; }), ['2030/101', '2030/444', '2030/202', '2030/444'], 'listedeki dört kayıt');
    eq(liste1.map(function (k) { return k.birim; }), ['İstanbul 4. Asliye Ticaret Mahkemesi', 'İstanbul 2. Asliye Ticaret Mahkemesi', 'İstanbul 33. İcra Ceza Mahkemesi', 'İstanbul Anadolu 71. Asliye Ceza Mahkemesi'], 'satırlara bölünmüş birim adları');
    eq(liste1[2].taraflar, [{ ad: 'SELMA ÖRNEKSOY', sifat: 'SANIK' }, { ad: 'ÖRNEK ENERJİ PERAKENDE SATIŞ ANONİM ŞİRKETİ', sifat: 'ŞİKAYETÇİ' }, { ad: 'TEST KALIP LİMİTED ŞİRKETİ', sifat: 'SANIK' }], 'taraflar ve sıfatları');
    eq([liste1[0].tarih, liste1[0].saat, liste1[0].islem], ['12.03.2030', '09:35', 'Duruşma'], 'tarih, saat, işlem');
    const liste2 = M.listeCoz(X.gun2Satirlari().join('\n'));
    eq([liste2.length, liste2[0].islem, liste2[0].taraflar.length], [1, 'Ön İnceleme', 3], 'ön inceleme kaydı');

    /* PDF'ten okuma */
    const pdf1 = await X.pdf(X.gun1Satirlari()), pdf2 = await X.pdf(X.gun2Satirlari());
    const o1 = await M.listeOku(pdf1);
    eq([o1.kayitlar.length, o1.tarihler], [4, ['12.03.2030']], 'PDF listesi okunur');
    eq(o1.kayitlar[3].taraflar, liste1[3].taraflar, 'PDF\'ten okunan taraflar metinle aynı');

    /* 4) Eşleştirme: aynı esas no iki mahkemede */
    const k444 = bul(kayitlar, '2030/444', 'Anadolu');
    eq(M.eslestir(k444, liste1).birim, 'İstanbul Anadolu 71. Asliye Ceza Mahkemesi', 'aynı numaradan doğru mahkeme seçilir');
    eq(M.eslestir(bul(kayitlar, '2030/444', '2. Asliye'), liste1).birim, 'İstanbul 2. Asliye Ticaret Mahkemesi', 'diğer mahkemedeki aynı numara');
    eq(M.eslestir(bul(kayitlar, '2029/707'), liste1), null, 'listede olmayan dosya eşleşmez');

    /* 5) Taslaklar */
    const ayar = X.ayar();
    const imza = liste1.concat(liste2);
    const t101 = M.taslak(k101, imza, ayar, true);
    eq([t101.muvSifat, t101.muvAd, t101.karsilar, t101.vekil, t101.uyarilar], ['DAVACI', 'DENEME YOL İŞLETME ANONİM ŞİRKETİ', [{ sifat: 'DAVALI', ad: 'KADİR DENEMEOĞLU' }], 'Av. Deniz ÖRNEK', []], 'davacı müvekkil, davalı karşı taraf');
    eq(t101.klasor, '12.03 - 4. ATM 2030-101 (DYİ)', 'klasör adı');
    const t444 = M.taslak(k444, imza, ayar, true);
    eq([t444.muvSifat, t444.muvAd, t444.karsilar], ['KATILAN', 'AYŞE DENEME', [{ sifat: 'SANIK', ad: 'MERT SINAMALI' }]], 'katılan müvekkil; tanık karşı taraf sayılmaz');
    const t202 = M.taslak(bul(kayitlar, '2030/202'), imza, ayar, true);
    eq([t202.muvSifat, t202.karsilar.map(function (k) { return k.ad; })], ['ŞİKAYETÇİ', ['SELMA ÖRNEKSOY', 'TEST KALIP LİMİTED ŞİRKETİ']], 'şikayetçi müvekkil, iki sanık');
    const t515 = M.taslak(bul(kayitlar, '2030/515'), imza, ayar, true);
    eq([t515.muvSifat, t515.karsilar, t515.durusma], ['DAVALI', [{ sifat: 'DAVACI', ad: 'ÖRNEK BANKASI ANONİM ŞİRKETİ' }], 'ön inceleme duruşmasına'], 'davalı müvekkil; aynı sıfattaki diğer davalı yazılmaz; ön inceleme');
    const t707 = M.taslak(bul(kayitlar, '2029/707'), imza, ayar, true);
    eq([t707.vekil, t707.muvSifat, t707.karsilar[0].sifat, t707.ek === M.CEKILME, t707.not], ['Av. Deniz ÖRNEK [KONTROL]', '[KONTROL]', '[KONTROL]', true, 'VEKİLLİKTEN ÇEKİLDİK, TEBLİĞ İADE'], 'listede yoksa [KONTROL]; çekilme notu paragraf olur');
    const t616 = M.taslak(bul(kayitlar, '2030/616'), [], ayar, false);
    eq([t616.muvSifat, t616.muvAd, t616.karsilar], ['ŞİKAYETÇİ', 'ÖRNEK ENERJİ PERAKENDE SATIŞ ANONİM ŞİRKETİ', [{ sifat: 'SANIK', ad: 'HASAN SINAYAN' }]], 'liste yokken icra ceza: ayarlardaki unvan, şikayetçi / sanık');

    /* 6) Dilekçe metni ve UDF */
    const m202 = M.dilekceMetni(t202, ayar);
    ok(m202.indexOf('İSTANBUL 33. İCRA CEZA MAHKEMESİ SAYIN HAKİMLİĞİNE\n') === 0, 'başlık');
    ok(m202.indexOf('SANIK\t\t: 1- SELMA ÖRNEKSOY\n\t\t  2- TEST KALIP LİMİTED ŞİRKETİ\n') >= 0, 'aynı sıfattaki taraflar numaralanır');
    ok(m202.indexOf("12/03/2030 tarihinde, saat 10:28'de görülecek Sayın Mahkemeniz duruşmasına;") >= 0, 'gerekçede tarih ve saat');
    ok(/talep ederiz\. 05\/03\/2030\n\n\nŞİKAYETÇİ VEKİLİ\nAv\. Deniz ÖRNEK\n\nEK: 12\/03\/2030 tarihli duruşma listesi$/.test(m202), 'imza ve ek');
    ok(M.dilekceMetni(t515, ayar).indexOf('Mahkemeniz ön inceleme duruşmasına;') >= 0, 'ön inceleme ifadesi');
    const m707 = M.dilekceMetni(t707, ayar);
    ok(m707.indexOf('katılamayacağımızı bildiririz. \n\nAyrıca belirtmek isteriz ki;') >= 0 && m707.indexOf('doğmuştur. İşbu belirtilen') >= 0, 'ek paragraf gerekçe ile talep arasına girer');
    const ozel = Object.assign({}, ayar, { gerekce: '{TARIH} {SAAT} {DURUSMA} deneme.', talep: 'Talep.' });
    ok(M.dilekceMetni(t515, ozel).indexOf("13/03/2030 09:00'da ön inceleme duruşmasına deneme. Talep. 05/03/2030") >= 0, 'ayarlardaki gerekçe ve talep kullanılır');

    const xml = M.udfXml(M.paragraflar(t202, ayar));
    eq(U.denetle(xml), [], 'UDF denetimden geçer');
    const geri = await U.oku(await U.paketle(xml));
    eq(geri.metin, m202 + '\n', 'paketlenen UDF geri okununca aynı metin');
    ok(/<paragraph Alignment="1"><content bold="true" startOffset="0"/.test(xml), 'başlık ortalı ve kalın');
    ok(/<paragraph Alignment="2"><content bold="true" startOffset="\d+" length="\d+" \/><\/paragraph><paragraph Alignment="2">/.test(xml), 'imza sağa yaslı');
    ok(xml.indexOf('<content bold="true" underline="true" startOffset="') > 0, 'altı çizili başlıklar');
    const tuzak = Object.assign({}, t101, { muvAd: 'A & B <C> ]]> D' });
    const xmlT = M.udfXml(M.paragraflar(tuzak, ayar));
    eq([U.denetle(xmlT), (await U.oku(await U.paketle(xmlT))).metin.indexOf('A & B <C> ]]> D') > 0], [[], true], 'özel karakterler bozulmaz');

    /* 7) Uçtan uca */
    const s = await M.hazirla(xlsx, [{ ad: 'gun1.pdf', bayt: pdf1 }, { ad: 'gun2.pdf', bayt: pdf2 }], ayar);
    eq([s.kayitlar.length, s.taslaklar.length, s.listeler.map(function (l) { return l.tarihler[0] + ':' + l.adet; }), Object.keys(s.gunler).sort()],
      [8, 6, ['12.03.2030:4', '13.03.2030:1'], ['12.03.2030', '13.03.2030']], 'hazırlık: 6 mazeret, 2 liste');
    eq(s.uyarilar, [], 'genel uyarı yok');
    eq(s.taslaklar.map(function (t) { return t.klasor; }), [
      '12.03 - 4. ATM 2030-101 (DYİ)', '12.03 - 19. İş 2029-707 (FBX)', '12.03 - 33. İcra Ceza 2030-202 (ÖRN)',
      '12.03 - Anadolu 71. ACM 2030-444 (A. Deneme)', '13.03 - Anadolu 9. AHM 2030-515 (DYİ)', '14.03 - 12. İcra Ceza 2030-616 (ÖRN)'], 'klasör adları');
    const t14 = s.taslaklar[5];
    ok(t14.uyarilar.some(function (u) { return u.indexOf('14.03.2030 için imza listesi yok') === 0; }), 'listesi olmayan gün için uyarı');
    s.taslaklar[0].dahil = false;
    const p = await M.paketle(s, ayar);
    eq([p.adet, p.sorunlar], [9, []], '5 dilekçe ve 4 liste (seçilmeyen ve listesiz gün hariç)');
    const z = Z.unzip(p.zip);
    eq(z.adlar.slice().sort(), [
      '12.03 - 19. İş 2029-707 (FBX)/Duruşma Listesi.pdf', '12.03 - 19. İş 2029-707 (FBX)/Mazeret Dilekçesi.udf',
      '12.03 - 33. İcra Ceza 2030-202 (ÖRN)/Duruşma Listesi.pdf', '12.03 - 33. İcra Ceza 2030-202 (ÖRN)/Mazeret Dilekçesi.udf',
      '12.03 - Anadolu 71. ACM 2030-444 (A. Deneme)/Duruşma Listesi.pdf', '12.03 - Anadolu 71. ACM 2030-444 (A. Deneme)/Mazeret Dilekçesi.udf',
      '13.03 - Anadolu 9. AHM 2030-515 (DYİ)/Duruşma Listesi.pdf', '13.03 - Anadolu 9. AHM 2030-515 (DYİ)/Mazeret Dilekçesi.udf',
      '14.03 - 12. İcra Ceza 2030-616 (ÖRN)/Mazeret Dilekçesi.udf'].sort(), 'zip içeriği');
    const icPdf = z.al('13.03 - Anadolu 9. AHM 2030-515 (DYİ)/Duruşma Listesi.pdf');
    eq([icPdf.length, icPdf[icPdf.length - 7]], [pdf2.length, pdf2[pdf2.length - 7]], 'o günün listesi aynen konur');
    const icUdf = await U.oku(z.al('13.03 - Anadolu 9. AHM 2030-515 (DYİ)/Mazeret Dilekçesi.udf'));
    ok(icUdf.metin.indexOf('DAVALI\t\t: DENEME YOL İŞLETME ANONİM ŞİRKETİ\n') > 0 && icUdf.metin.indexOf('DAVALI VEKİLİ\n') > 0, 'zip\'teki dilekçe doğru');
    const bos = await M.hazirla(xlsx, [{ ad: 'bos.pdf', bayt: new TextEncoder().encode('%PDF-1.4\n%%EOF') }], ayar);
    ok(bos.uyarilar.length === 1 && bos.taslaklar.length === 6, 'okunamayan PDF uyarı verir, iş durmaz');
  } catch (e) {
    kalan++;
    cikti.push('HATA  beklenmeyen: ' + (e && e.stack ? e.stack : e));
  }

  const ozet = 'TEST ' + gecen + '/' + (gecen + kalan);
  if (typeof document !== 'undefined') {
    document.title = ozet + (kalan ? ' HATA' : '');
    document.getElementById('sonuc').textContent = ozet + '\n\n' + cikti.join('\n');
  } else {
    console.log(cikti.join('\n') + '\n' + ozet);
    if (kalan) process.exitCode = 1;
  }
})(typeof window !== 'undefined' ? window : globalThis);
