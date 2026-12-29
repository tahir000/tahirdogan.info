/* Konut Haczi Sorgu testleri: uydurma evrak listeleri ve metinlerle (kişisel veri yok) */
(async function () {
  'use strict';
  const KH = window.KonutHacziSorgu;
  const sonuc = [];
  function esit(ad, a, b) { sonuc.push({ ad: ad, ok: JSON.stringify(a) === JSON.stringify(b), a: a, b: b }); }

  /* ---------- Evrak listesi ve aşama ---------- */
  const E = {
    talep: { tur: 'Avukat Portal Haciz Talebi', aciklama: 'Taşınır Haciz Talebi, ', tarih: '10/01/2030', gonderen: 'Av. ÖRNEK AVUKAT' },
    maas: { tur: 'Avukat Portal Haciz Talebi', aciklama: 'Maaş Haczi Talebi, ', tarih: '11/01/2030', gonderen: 'Av. ÖRNEK AVUKAT' },
    yazi: { tur: 'İcra Mahkemesine Gönderilen Yazılar', tarih: '12/01/2030', gonderen: 'Örnek 1. İcra Dairesi' },
    tevzi: { tur: 'Hukuk Mahkemesi Tevzi Formu', aciklama: 'Tevzi Formu', tarih: '14/01/2030', gonderen: 'Örnek Hukuk Mahkemeleri Tevzi Bürosu', gonderenDosyaNo: '2030/5000' },
    karar: { tur: 'Değişik İş Kararı', tarih: '14/01/2030', gonderen: 'Örnek 3. İcra Hukuk Mahkemesi', gonderenDosyaNo: '2030/77' },
    talep2: { tur: 'Avukat Portal Haciz Talebi', aciklama: 'Taşınır Haciz Talimatı Talebi, ', tarih: '20/01/2030', gonderen: 'Av. ÖRNEK AVUKAT' },
    talimat: { tur: 'İcra Dairesi Talimat Gönderme Yazısı', tarih: '25/01/2030', gonderen: 'Örnek 1. İcra Dairesi' },
    gelen: { tur: 'Dosya Açıldıktan Sisteme Katılan Gelen Talimat Dosyası Evrakı', aciklama: 'talimat ', tarih: '28/01/2030', gonderen: 'Başka İl İcra Dairesi', gonderenDosyaNo: '2030/321' },
    tensip: { tur: 'Tensip zaptı', aciklama: 'Karar/Kabul', tarih: '12/01/2030' }
  };
  esit('Evrak türleri', [E.talep, E.maas, E.yazi, E.tevzi, E.karar, E.talep2, E.talimat, E.gelen, E.tensip].map(KH.evrakSinifi),
    ['talep', null, 'mahkemeYazisi', 'tevzi', 'karar', 'talep', 'talimatYazisi', 'talimatDosyasi', null]);

  /* Talimat dairesinin cevabı başka tür adıyla da gelir; bizim dairenin kendi talimat evrakı talimat dosyası sayılmaz */
  const genel = { tur: 'Genel Talimat Evrakı', aciklama: '[Vekil ÖRNEK AVUKAT]', tarih: '29/01/2030', gonderen: 'Başka İl İcra Dairesi', gonderenDosyaNo: '2030/321' };
  const bizimki = { tur: 'Genel Talimat Evrakı', tarih: '29/01/2030', gonderen: 'Örnek 1. İcra Dairesi', gonderenDosyaNo: '2030/1234' };
  esit('Talimat cevabı: "Genel Talimat Evrakı" da talimat dosyasıdır, kendi dairemizin evrakı değildir',
    [KH.evrakSinifi(genel, 'Örnek 1. İcra Dairesi'), KH.evrakSinifi(bizimki, 'Örnek 1. İcra Dairesi'), KH.evrakSinifi({ tur: 'Mal Beyanı Bildirim', gonderen: 'Başka İl İcra Dairesi', gonderenDosyaNo: '2030/5' })], ['talimatDosyasi', null, null]);

  const zincir = [E.talep, E.maas, E.tensip, E.yazi, E.tevzi, E.karar, E.talep2, E.talimat, E.gelen];
  esit('Aynı talimat dosyasından gelen iki evrak tek satırdır', KH.ozetle(KH.surec(zincir.concat([genel]), 'Örnek 1. İcra Dairesi'), {}).talimatlar, [{ daire: 'Başka İl İcra Dairesi', dosyaNo: '2030/321', tarih: '28.01.2030' }]);
  const adim = function (n) { return KH.surec(zincir.slice(0, n)).adim; };
  esit('Aşama: evrak eklendikçe 0 → 7', [adim(0), adim(1), adim(4), adim(5), adim(6), adim(7), adim(8), adim(9)], [0, 1, 2, 3, 4, 5, 6, 7]);
  esit('Yalnız maaş haczi talebi olan dosya 0. adımdadır', KH.surec([E.maas, E.tensip]).adim, 0);
  esit('Evrak sırası karışık gelse de aşama aynıdır', KH.surec(zincir.slice().reverse()).adim, 7);

  const tam = KH.surec(zincir);
  esit('Sürecin evrak tarihleri', KH.ozetle(tam, {}).tarihler, ['10.01.2030', '12.01.2030', '14.01.2030', '14.01.2030', '20.01.2030', '25.01.2030', '28.01.2030']);
  esit('Talimat dosyası evrak listesinden: daire ve numara', KH.ozetle(tam, {}).talimatlar, [{ daire: 'Başka İl İcra Dairesi', dosyaNo: '2030/321', tarih: '28.01.2030' }]);

  /* İkinci tur: önceki süreç bitmiş, yeni adres için mahkemeye yeniden yazılmış */
  const yeniTalep = { tur: 'Avukat Portal Haciz Talebi', aciklama: 'Taşınır Haciz Talebi, ', tarih: '01/03/2030' };
  const yeniYazi = { tur: 'İcra Mahkemesine Gönderilen Yazılar', tarih: '02/03/2030' };
  const ikinci = KH.surec(zincir.concat([yeniTalep, yeniYazi]));
  esit('İkinci tur: aşama son mahkeme yazısına göre (2), eski karar ve talimat listede kalır', [ikinci.adim, ikinci.kararlar.length, ikinci.talimatDosyalari.length, /önceki/.test(ikinci.notlar.join(' '))], [2, 1, 1, true]);
  esit('Talimattan sonra gelen yeni talep notta görünür', /yeni taşınır haciz talebi var \(01\.03\.2030\)/.test(KH.surec(zincir.concat([yeniTalep])).notlar.join(' ')), true);
  const yenilenen = KH.surec(zincir.concat([yeniTalep, { tur: 'İcra Dairesi Talimat Gönderme Yazısı', tarih: '05/03/2030' }]));
  esit('Talep üzerine talimat yeniden yazılmışsa not düşülmez', [yenilenen.adim, yenilenen.notlar], [7, []]);
  /* Doğrudan talimat: mahkeme aşaması olmadan talimat yazan daireler */
  const tEk = 'Kararla İlişkili Tensip - Genel Haciz Talebi-Taşınır Haciz Talimatı Talebi, ', hEk = 'Kararla İlişkili Tensip - Genel Haciz Talebi-Taşınır Haciz Talebi, ';
  const tensip = function (tarih, sonuc, ek) { return { tur: 'Tensip zaptı', aciklama: sonuc, tarih: tarih, ekTurleri: ek }; };
  const talimatTalebi = { tur: 'Avukat Portal Haciz Talebi', aciklama: 'Taşınır Haciz Talimatı Talebi, ', tarih: '07/10/2030' };
  const dogrudan = KH.surec([talimatTalebi, tensip('08/10/2030', 'Karar/Kabul', tEk), { tur: 'İcra Dairesi Talimat Gönderme Yazısı', tarih: '08/10/2030' },
    { tur: 'Genel Talimat Cevabı Evrakı', tarih: '12/10/2030', gonderen: 'Başka İl İcra Dairesi', gonderenDosyaNo: '2030/1141' }], 'Örnek 1. İcra Dairesi');
  esit('Karar alınmadan doğrudan yazılan talimat: 7. adım, notta belirtilir', [dogrudan.adim, dogrudan.evrak.karar, /doğrudan yazılmış/.test(dogrudan.notlar.join(' ')), KH.ozetle(dogrudan, {}).tarihler],
    [7, null, true, ['07.10.2030', '', '', '', '', '08.10.2030', '12.10.2030']]);
  esit('Tevzi formu mahkeme yazısı yoksa sürece sayılmaz (başka davanın formu olabilir)', KH.surec([E.talep, E.tevzi]).adim, 1);
  esit('Karardan önceki eski talimat yeni süreci ilerletmez', KH.surec([{ tur: 'İcra Dairesi Talimat Gönderme Yazısı', tarih: '01/01/2030' }, E.talep, E.yazi, E.tevzi, E.karar]).adim, 4);

  /* Son karardan sonra gelen tevzi formu: mahkeme yazısı görünmeden başlayan yeni tur */
  const gecTevzi = { tur: 'Hukuk Mahkemesi Tevzi Formu', aciklama: 'Tevzi Formu', tarih: '01/04/2030', gonderen: 'Örnek Hukuk Mahkemeleri Tevzi Bürosu', gonderenDosyaNo: '2030/9000' };
  const aday = KH.surec(zincir.concat([gecTevzi]));
  const yeniTur = KH.surec(zincir.concat([gecTevzi]), '', { yeniTur: aday.sonrakiTevzi.gun });
  esit('Son karardan sonraki tevzi formu aday olarak işaretlenir; doğrulanmadıkça aşama değişmez', [aday.adim, aday.sonrakiTevzi.tarih, tam.sonrakiTevzi, KH.surec(zincir.concat([gecTevzi, { tur: 'İcra Mahkemesine Gönderilen Yazılar', tarih: '02/04/2030' }])).sonrakiTevzi], [7, '01/04/2030', null, null]);
  esit('Tevzi konut haczine aitse yeni tur 3. adımdadır, eski karar ve talimat listede kalır', [yeniTur.adim, yeniTur.evrak.mahkemeYazisi, yeniTur.evrak.karar, yeniTur.kararlar.length, yeniTur.talimatDosyalari.length, /önceki/.test(yeniTur.notlar.join(' '))], [3, null, null, 1, 1, true]);

  /* Tensip: talebin kabulü ya da reddi */
  const bekle = KH.surec([E.talep]);
  const kabul = KH.surec([E.talep, tensip('11/01/2030', 'Karar/Kabul', hEk)]);
  const red = KH.surec([E.talep, tensip('11/01/2030', 'Karar/ Red', hEk)]);
  esit('1. adım: tensip yok / kabul / red', [bekle.siradaki, /mahkemesine yazı yazması/.test(kabul.siradaki), red.adim, red.adimAdi, /reddetmiş \(11\.01\.2030/.test(red.siradaki)],
    ['İcra dairesinin talebi tensip etmesi bekleniyor', true, 1, 'Haciz talebi reddedildi', true]);
  esit('Başka talebin (maaş haczi) tensibi taşınır haciz talebine sayılmaz', KH.surec([E.talep, tensip('11/01/2030', 'Karar/Red', 'Kararla İlişkili Tensip - Genel Haciz Talebi-Maaş Haczi Talebi, ')]).siradaki, 'İcra dairesinin talebi tensip etmesi bekleniyor');
  const red5 = KH.surec(zincir.slice(0, 7).concat([tensip('21/01/2030', 'Karar/Red', tEk)]));
  esit('5. adım: karar sonrası talep reddedilmişse', [red5.adim, red5.adimAdi, KH.ozetle(red5, {}).adimAdi], [5, 'Karar sonrası talep reddedildi', 'Karar sonrası talep reddedildi']);
  /* Önce talimat talebi reddedilmiş, sonra haciz talebi atılıp mahkemeye yazılmış */
  const yeniden = KH.surec([talimatTalebi, tensip('07/10/2030', 'Karar/Red', tEk), { tur: 'Avukat Portal Haciz Talebi', aciklama: 'Taşınır Haciz Talebi, ', tarih: '23/11/2030' }, tensip('24/11/2030', 'Karar/Kabul', hEk), { tur: 'İcra Mahkemesine Gönderilen Yazılar', tarih: '24/11/2030' }]);
  esit('Reddedilen talepten sonra yeni taleple mahkemeye yazılmışsa 2. adım', [yeniden.adim, yeniden.adimAdi, KH.ozetle(yeniden, {}).tarihler[0]], [2, undefined, '23.11.2030']);

  /* ---------- Değişik iş kararı ---------- */
  const kararA = 'T.C. Örnek 3. İCRA HUKUK MAHKEMESİ Esas-Karar No: 2030/77 D.İş - 2030/91\n\n\tT.C.\n\tÖrnek\n\t3. İCRA HUKUK MAHKEMESİ\n\nDEĞİŞİK İŞ KARAR\n\n'
    + 'ESAS NO\t: 2030/77 D.İş\nKARAR NO\t: 2030/91\nHAKİM\t: Ad SOYAD  000001\nKATİP\t: Ad SOYAD  000002\nALACAKLI\t: ÖRNEK BANKA A.Ş.\nBORÇLU\t: ÖRNEK BORÇLU\n'
    + 'İCRA DOSYA NO\t: Örnek 1. İcra Müdürlüğü  2030/1234 Esas\nKONU\t: İcra Müdürünün Konutta Haciz Kararının Onaylanması (İİK.m.79/a)\nTALEP TARİHİ\t: 13/01/2030\nKARAR TARİHİ\t: 14/01/2030\n'
    + 'GEREĞİ DÜŞÜNÜLDÜ:\nİİK\'nın 79/a maddesine göre "Mahkeme … haciz yapılması talep edilen yerin konut olduğunun anlaşılması halinde kararın onaylanmasına kesin olarak karar verir. '
    + 'Konut olmadığının anlaşılması halinde ise mahkeme, konutta haciz yapılmasına dair kararı kesin olarak kaldırır." hükmü eklenmiştir.\n'
    + 'KARAR:\n1-Haciz yapılması talep edilen adresin konut olduğu anlaşıldığından icra müdürlüğünün konut haczi kararının ONAYLANMASINA,\n2-Kararın bir örneğinin icra müdürlüğüne gönderilmesine,\nDair KESİN olarak karar verildi. 14/01/2030\nKatip 000002\n';
  const ka = KH.kararCoz(kararA);
  esit('Karar (KARAR: başlıklı biçim)', [ka.esasNo, ka.kararNo, ka.icraNo, ka.talepTarihi, ka.kararTarihi, ka.sonuc, ka.kesin, ka.konutMu],
    ['2030/77', '2030/91', '2030/1234', '13.01.2030', '14.01.2030', 'ONAYLANDI', true, true]);
  esit('Karar: mahkeme adı ve konu', [ka.mahkeme, ka.konu], ['ÖRNEK 3. İCRA HUKUK MAHKEMESİ', 'İcra Müdürünün Konutta Haciz Kararının Onaylanması (İİK.m.79/a)']);

  const kararB = 'T.C.\nÖRNEK\n38. İCRA HUKUK MAHKEMESİ\t\tDEĞİŞİK İŞ KARARI\n\nESAS NO\t: 2030/3496 D.İş\nKARAR NO\t: 2030/3509\nÖrnek 7. İcra Dairesi\t: 2030/9268\n\nHAKİM\t: Ad SOYAD 000001\n'
    + 'TALEP TARİHİ\t: 23/10/2030\nKARAR TARİHİ\t: 02/11/2030\n\tÖrnek 7. İcra Dairesinin talebi doğrultusunda İİK 79/a maddesi kapsamında konutta haciz yapılması talebinin kabulüne ilişkin icra müdürlük kararının onaylanması talep edilmiş olmakla dosya incelendi.\n'
    + '\tGEREĞİ DÜŞÜNÜLDÜ:\n\tAlacaklı vekilinin talebi üzerine, haciz yapılması talep edilen yerin konut olduğunun dosya kapsamı itibariyle anlaşıldığından, İİK\'nun 79/a maddesi uyarınca İCRA MÜDÜRLÜĞÜ KARARININ ONAYLANMASINA,\n\tKararın bir suretinin İcra Müdürlüğüne gönderilmesine,\n\tDosya üzerinden yapılan inceleme sonucu KESİN olarak karar verildi. 02/11/2030\n';
  const kb = KH.kararCoz(kararB);
  esit('Karar (GEREĞİ DÜŞÜNÜLDÜ biçimi)', [kb.esasNo, kb.kararNo, kb.icraNo, kb.kararTarihi, kb.sonuc, kb.mahkeme], ['2030/3496', '2030/3509', '2030/9268', '02.11.2030', 'ONAYLANDI', 'ÖRNEK 38. İCRA HUKUK MAHKEMESİ']);

  const kc = KH.kararCoz(kararA.replace(/KARAR:\n[\s\S]*$/, 'KARAR:\n1-Haciz yapılması talep edilen adresin konut olmadığı anlaşıldığından icra müdürlüğünün konutta haciz kararının KALDIRILMASINA,\nDair KESİN olarak karar verildi.'));
  esit('Karar: konut değilse "kaldırıldı" (gerekçedeki kanun metni sonucu etkilemez)', kc.sonuc, 'KALDIRILDI');
  const kd = KH.kararCoz(kararA.replace(/KARAR:\n[\s\S]*$/, 'KARAR:\n1-Talebin REDDİNE,\nDair karar verildi.'));
  esit('Karar: ret', kd.sonuc, 'REDDEDİLDİ');
  esit('Karar okunamazsa alanlar boş kalır', [KH.kararCoz('').esasNo, KH.kararCoz('').sonuc], ['', '']);

  /* Hüküm cümlesi, kısmi karar ve gerekçe (karar listesi için) */
  const hukumle = function (hukum) { return KH.kararCoz(kararA.replace(/KARAR:\n[\s\S]*$/, 'KARAR:\n' + hukum)); };
  esit('Karar: sonucun dayandığı hüküm cümlesi (madde numarası ve sondaki virgül olmadan)', [ka.hukum, kb.hukum, ka.gerekce],
    ['Haciz yapılması talep edilen adresin konut olduğu anlaşıldığından icra müdürlüğünün konut haczi kararının ONAYLANMASINA',
      'Alacaklı vekilinin talebi üzerine, haciz yapılması talep edilen yerin konut olduğunun dosya kapsamı itibariyle anlaşıldığından, İİK\'nun 79/a maddesi uyarınca İCRA MÜDÜRLÜĞÜ KARARININ ONAYLANMASINA', '']);
  const kKismi = hukumle('1-Örnek Mahallesi 1. Sokak No:1 adresi yönünden icra müdürlüğü kararının ONAYLANMASINA,\n2-Örnek Mahallesi 2. Sokak No:2 adresi konut olmadığından bu adres yönünden kararın KALDIRILMASINA,\nDair KESİN olarak karar verildi.');
  esit('Karar: hükümde hem onay hem kaldırma varsa "kısmen onaylandı", iki cümle de alınır', [kKismi.sonuc, kKismi.hukum, kKismi.belirsiz],
    ['KISMEN ONAYLANDI', 'Örnek Mahallesi 1. Sokak No:1 adresi yönünden icra müdürlüğü kararının ONAYLANMASINA | Örnek Mahallesi 2. Sokak No:2 adresi konut olmadığından bu adres yönünden kararın KALDIRILMASINA', undefined]);
  esit('Karar: yalnız "talebin kabulüne" onaydır; "kısmen kabulüne" kısmi onaydır', [hukumle('Talebin KABULÜNE,\nDair karar verildi.').sonuc, hukumle('Talebin kabulüne karar verildi.').hukum, hukumle('1-Talebin KISMEN KABULÜNE,\nDair karar verildi.').sonuc],
    ['ONAYLANDI', 'Talebin kabulüne', 'KISMEN ONAYLANDI']);
  const kYetki = hukumle('1-Mahkememizin YETKİSİZLİĞİNE,\n2-Talebin bu nedenle usulden REDDİNE,\nDair karar verildi.');
  esit('Karar: yetkisizlik ve görevsizlik ayrı sonuçtur', [kYetki.sonuc, kYetki.hukum, hukumle('Mahkememizin GÖREVSİZLİĞİNE karar verildi.').sonuc, hukumle('Talep hakkında KARAR VERİLMESİNE YER OLMADIĞINA,').sonuc],
    ['YETKİSİZLİK', 'Mahkememizin YETKİSİZLİĞİNE', 'GÖREVSİZLİK', 'KARAR VERİLMESİNE YER OLMADIĞINA']);
  /* Başlıksız karar: gerekçe ile hüküm iç içe, kanun metni tırnaksız aktarılmış */
  const basliksizKarar = function (hukum) {
    return 'ESAS NO\t: 2030/77 D.İş\nKARAR NO\t: 2030/91\nKARAR TARİHİ\t: 14/01/2030\n\tGEREĞİ DÜŞÜNÜLDÜ:\n\tİİK 79/a maddesine göre konut olduğunun anlaşılması halinde kararın onaylanmasına, konut olmadığının anlaşılması halinde kaldırılmasına karar verilir.\n\t' + hukum + '\n\tKESİN olarak karar verildi.\n';
  };
  const kbKaldir = KH.kararCoz(basliksizKarar('Adresin işyeri olduğu anlaşıldığından konutta haciz kararının KALDIRILMASINA,'));
  const kbOnay = KH.kararCoz(basliksizKarar('Adresin konut olduğu anlaşıldığından kararın ONAYLANMASINA,'));
  const kbKucuk = KH.kararCoz(basliksizKarar('Adresin konut olduğu anlaşıldığından icra müdürlüğü kararının onaylanmasına,'));
  esit('Başlıksız karar: gerekçedeki küçük harfli kanun aktarması büyük harfli hükmü bozmaz', [kbKaldir.sonuc, kbKaldir.belirsiz, kbKaldir.konutDegil, kbOnay.sonuc, kbOnay.belirsiz], ['KALDIRILDI', undefined, true, 'ONAYLANDI', undefined]);
  esit('Başlıksız karar: hüküm de küçük harfliyse son ifade esas alınır ve elle bakılması istenir', [kbKucuk.sonuc, kbKucuk.belirsiz, kbKucuk.hukum], ['ONAYLANDI', true, 'Adresin konut olduğu anlaşıldığından icra müdürlüğü kararının onaylanmasına']);
  const kTirnak = KH.kararCoz(basliksizKarar('Adresin konut olduğu anlaşıldığından icra müdürlüğü kararının onaylanmasına,').replace('konut olduğunun anlaşılması halinde kararın onaylanmasına, konut olmadığının anlaşılması halinde kaldırılmasına karar verilir.', '"konut olduğunun anlaşılması halinde kararın onaylanmasına, konut olmadığının anlaşılması halinde kaldırılmasına karar verilir."'));
  esit('Başlıksız karar: tırnak içindeki kanun metni sonuç aranırken yok sayılır', [kTirnak.sonuc, kTirnak.belirsiz], ['ONAYLANDI', undefined]);
  /* Gerekçe: kanun aktarması atılır, somut olay değerlendirmesi kalır; kimlik numarası gizlenir */
  const kcGerekce = KH.kararCoz(kararA.replace('hükmü eklenmiştir.\n', 'hükmü eklenmiştir. Somut olayda 12345678901 kimlik numaralı borçlunun adreste oturduğu belgelenmemiştir.\n').replace(/KARAR:\n[\s\S]*$/, 'KARAR:\n1-Borçlunun adreste oturduğu belgelenmediğinden konutta haciz kararının KALDIRILMASINA,\nDair KESİN olarak karar verildi.'));
  esit('Karar: onaylanmayan kararda gerekçenin sonu ayrılır, kimlik numarası gizlenir, kanun metni alınmaz', [kcGerekce.sonuc, kcGerekce.gerekce, kcGerekce.konutDegil, kc.konutDegil],
    ['KALDIRILDI', 'İİK\'nın 79/a maddesine göre hükmü eklenmiştir. Somut olayda *********** kimlik numaralı borçlunun adreste oturduğu belgelenmemiştir.', false, true]);
  const uzunGerekce = KH.kararCoz(kararA.replace('hükmü eklenmiştir.\n', 'hükmü eklenmiştir. ' + new Array(30).join('Dosya kapsamı incelenmiştir. ') + 'Adresin işyeri olduğu anlaşılmıştır.\n').replace(/KARAR:\n[\s\S]*$/, 'KARAR:\n1-Talebin REDDİNE,'));
  esit('Karar: uzun gerekçenin yalnız sonu alınır, cümle başından başlar', [uzunGerekce.gerekce.length <= 351, /^…Dosya kapsamı incelenmiştir\./.test(uzunGerekce.gerekce), /Adresin işyeri olduğu anlaşılmıştır\.$/.test(uzunGerekce.gerekce)], [true, true, true]);
  esit('Özet notu: kaldırma sebebi yalnız karardan anlaşılıyorsa "konut sayılmamış" yazılır', [
    KH.ozetle(KH.surec([E.talep, E.yazi, E.tevzi, E.karar]), { kararlar: [{ evrak: E.karar, coz: kc }] }).notlar,
    KH.ozetle(KH.surec([E.talep, E.yazi, E.tevzi, E.karar]), { kararlar: [{ evrak: E.karar, coz: kcGerekce }] }).notlar,
    KH.ozetle(KH.surec([E.talep, E.yazi, E.tevzi, E.karar]), { kararlar: [{ evrak: E.karar, coz: kKismi }] }).notlar,
    KH.ozetle(KH.surec([E.talep, E.yazi, E.tevzi, E.karar]), { kararlar: [{ evrak: E.karar, coz: kbKucuk }] }).notlar.length],
  [['Mahkeme konutta haciz kararını kaldırmış (2030/77): adres konut sayılmamış'], ['Mahkeme konutta haciz kararını kaldırmış (2030/77); sebebi için hükme ve gerekçeye bakın'],
    ['Mahkeme kararı kısmen onaylamış (2030/77); neyin onaylandığına hükümden bakın'], 1]);

  /* ---------- Tevzi formu ve talimat yazısı ---------- */
  const tevziXml = '<?xml version="1.0"?><template><content><![CDATA[TEVZİ FORMU (acilisTuru)\nTEVZİ EDİLEN MAHKEME\t:ilIlceMahkemeAdi\nESAS NO\t:kayitNo\nTEVZİ NO\t: tevziNo\nDAVA TÜRÜ\t:davaTuru\nAÇILIŞ TARİHİ \t: acilisTarihi\n]]></content>'
    + '<data><acilisTuru>Hukuk Değişik İş Dosyası</acilisTuru><ilIlceMahkemeAdi>Örnek 3. İcra Hukuk Mahkemesi</ilIlceMahkemeAdi><kayitNo>2030/77</kayitNo><icraMudurlugu>Örnek 1. İcra Dairesi</icraMudurlugu>'
    + '<tevziNo>2030/5000</tevziNo><davaTuru>İcra Müdürünün Konutta Haciz Kararının Onaylanması (İİK M.79/a)</davaTuru><acilisTarihi>14/01/2030 10:17</acilisTarihi></data></template>';
  const tv = KH.tevziCoz(tevziXml);
  esit('Tevzi formu (şablon verisi)', [tv.mahkeme, tv.esasNo, tv.tevziNo, tv.acilisTarihi, tv.konutMu], ['Örnek 3. İcra Hukuk Mahkemesi', '2030/77', '2030/5000', '14.01.2030', true]);
  const tv2 = KH.tevziCoz('<template><content><![CDATA[TEVZİ FORMU (Hukuk Değişik İş Dosyası)\nTEVZİ EDİLEN MAHKEME\t:Örnek 38. İcra Hukuk Mahkemesi\nESAS NO\t:2030/3496\nTEVZİ NO\t: 2030/388030\nDAVA TÜRÜ\t:İcra Müdürünün Konutta Haciz Kararının Onaylanması (İİK M.79/a)\nAÇILIŞ TARİHİ \t: 23/10/2030  10:17\n]]></content></template>');
  esit('Tevzi formu (düz yazı)', [tv2.mahkeme, tv2.esasNo, tv2.acilisTarihi], ['Örnek 38. İcra Hukuk Mahkemesi', '2030/3496', '23.10.2030']);

  esit('Talimat yazısının muhatabı', [
    KH.talimatYeri('\tT.C.\n\tÖRNEK\t28/06/2030\n1. İCRA DAİRESİ\n\t2030/1234 ESAS\n\t\t\t\nİCRA TEVZİ BÜROSU\'NE\n\tMERKEZ / BAŞKA İL\n\nİLGİ\t:  / Talimat Dosyası\nALACAKLI\t: ÖRNEK BANKA'),
    KH.talimatYeri('T.C.\nÖRNEK\n1. İCRA DAİRESİ\n2030/1234 ESAS\n30/10/2030\nİCRA DAİRESİ\nİLÇE / BAŞKA İL\n\nALACAKLI : ÖRNEK')
  ], ['MERKEZ / BAŞKA İL (İCRA TEVZİ BÜROSU)', 'İLÇE / BAŞKA İL (İCRA DAİRESİ)']);

  /* ---------- Özet ve Excel satırı ---------- */
  const oz = KH.ozetle(tam, { kararlar: [{ evrak: E.karar, coz: ka }] });
  esit('Özet: değişik iş dosyası (mahkeme evrak listesinden, numaralar ve hüküm cümlesi karardan)', oz.disler, [{ mahkeme: 'Örnek 3. İcra Hukuk Mahkemesi', esasNo: '2030/77', kararNo: '2030/91', kararTarihi: '14.01.2030', sonuc: 'ONAYLANDI', evrakTarihi: '14.01.2030',
    hukum: 'Haciz yapılması talep edilen adresin konut olduğu anlaşıldığından icra müdürlüğünün konut haczi kararının ONAYLANMASINA' }]);
  esit('Karardaki icra dosya no ana dosyadan farklıysa notta görünür', [/ana dosyadan farklı/.test(KH.ozetle(tam, { kararlar: [{ evrak: E.karar, coz: ka }], anaNo: '2030/9999' }).notlar.join(' ')), KH.ozetle(tam, { kararlar: [{ evrak: E.karar, coz: ka }], anaNo: '2030/1234' }).notlar], [true, []]);
  const k0 = { daire: 'Örnek 1. İcra Dairesi', no: '2030/1234' };
  const st = KH.satir(k0, { ozet: oz, dosyaDurum: 'Açık' });
  esit('Excel satırı: sütun sayısı başlıklarla aynı', [st.length, KH.satir(k0, null).length, KH.satir(k0, { durum: 'Dosya bulunamadı', mesaj: 'x', notlar: [] }).length], [KH.BASLIKLAR.length, KH.BASLIKLAR.length, KH.BASLIKLAR.length]);
  esit('Excel satırı: aşama, D.İş, talimat', [st[3], st[5], st[6], st[7], st[8], st[9], st[10], st[11]],
    ['7 - Talimat dosyası açıldı', 'Örnek 3. İcra Hukuk Mahkemesi', '2030/77 D.İş', '2030/91', '14.01.2030', 'ONAYLANDI', 'Başka İl İcra Dairesi', '2030/321']);
  const oz3 = KH.ozetle(KH.surec(zincir.slice(0, 5)), { tevzi: tv });
  esit('3. adım: değişik iş dosyası tevzi formundan, karar bekleniyor', [oz3.adim, oz3.disler[0].mahkeme, oz3.disler[0].esasNo, oz3.disler[0].sonuc], [3, 'Örnek 3. İcra Hukuk Mahkemesi', '2030/77', 'KARAR BEKLENİYOR']);
  const ozOkunmadi = KH.ozetle(tam, { kararlar: [{ evrak: E.karar, coz: null, okunamadi: true }] });
  esit('Karar okunamazsa mahkeme ve esas no evrak listesinden', [ozOkunmadi.disler[0].mahkeme, ozOkunmadi.disler[0].esasNo, /okunamadı/.test(ozOkunmadi.notlar.join(' '))], ['Örnek 3. İcra Hukuk Mahkemesi', '2030/77', true]);

  /* ---------- Karar listesi (sade Excel) ---------- */
  const kSatir = function (s) { return KH.kararSatirlari(k0, s); };
  const ksOnay = kSatir({ ozet: oz, dosyaDurum: 'Açık' });
  esit('Karar listesi: sütun sayısı başlıklarla aynı (kararlı, sorgulanmamış, bulunamamış)', [ksOnay[0].length, kSatir(null)[0].length, kSatir({ durum: 'Dosya bulunamadı', mesaj: 'x', notlar: [] })[0].length], [KH.KARAR_BASLIKLAR.length, KH.KARAR_BASLIKLAR.length, KH.KARAR_BASLIKLAR.length]);
  esit('Karar listesi: onaylanan karar tek satır, güncel süreç', [ksOnay.length, ksOnay[0].slice(3, 10), ksOnay[0][11]],
    [1, ['Örnek 3. İcra Hukuk Mahkemesi', '2030/77 D.İş', '2030/91', '14.01.2030', 'ONAYLANDI', 'Güncel', 'Haciz yapılması talep edilen adresin konut olduğu anlaşıldığından icra müdürlüğünün konut haczi kararının ONAYLANMASINA'], '']);
  esit('Karar listesi: sorgulanmamış ve bulunamamış dosya', [kSatir(null)[0].slice(7, 9), kSatir({ durum: 'Dosya bulunamadı', mesaj: 'x', notlar: [] })[0].slice(7), kSatir({ durum: 'Atlandı', mesaj: 'İcra dairesi UYAP listesinde bulunamadı', notlar: [] })[0][7]],
    [['SORGULANMADI', ''], ['DOSYA BULUNAMADI', '', '', '', 'x'], 'ATLANDI']);
  const ks2 = kSatir({ ozet: KH.ozetle(KH.surec(zincir.slice(0, 4)), {}), dosyaDurum: 'Açık' });
  esit('Karar listesi: karar aşamasına gelmemiş dosya "karar yok" ve aşamasıyla', [ks2.length, ks2[0][7], ks2[0][8], ks2[0][11]], [1, 'KARAR YOK', 'Güncel', '2 - İcra mahkemesine yazı yazıldı: Tevzi bürosunun dosyayı icra hukuk mahkemesine tevzi etmesi bekleniyor']);
  const ks3 = kSatir({ ozet: oz3 });
  esit('Karar listesi: tevzi edilmiş dosya "karar bekleniyor", D.İş numarasıyla', [ks3.length, ks3[0].slice(3, 9)], [1, ['Örnek 3. İcra Hukuk Mahkemesi', '2030/77 D.İş', '', '', 'KARAR BEKLENİYOR', 'Güncel']]);
  /* İki tur: önceki turda kaldırılmış, yeni adres için yeniden yazılmış ve onaylanmış */
  const karar2 = { tur: 'Değişik İş Kararı', tarih: '10/03/2030', gonderen: 'Örnek 5. İcra Hukuk Mahkemesi', gonderenDosyaNo: '2030/400' };
  const ikiTur = KH.surec([E.talep, E.yazi, E.tevzi, E.karar, yeniTalep, yeniYazi, karar2]);
  const ksIki = kSatir({ ozet: KH.ozetle(ikiTur, { kararlar: [{ evrak: karar2, coz: Object.assign({}, ka, { esasNo: '2030/400', kararNo: '2030/410', kararTarihi: '10.03.2030' }) }, { evrak: E.karar, coz: kc }] }), dosyaDurum: 'Kapalı' });
  esit('Karar listesi: iki turda karar başına satır, güncel ve önceki ayrılır, dosya notu ilk satırda', [ksIki.map(function (r) { return r[4] + ' ' + r[7] + ' ' + r[8]; }), /Dosya durumu: Kapalı/.test(ksIki[0][11]), ksIki[1][11]],
    [['2030/400 D.İş ONAYLANDI Güncel', '2030/77 D.İş KALDIRILDI Önceki'], true, '']);
  /* Yeni tur başlamış, kararı henüz yok: önceki karar "önceki" kalır, dosya "karar yok" satırıyla başlar */
  const ksYeni = kSatir({ ozet: KH.ozetle(ikinci, { kararlar: [{ evrak: E.karar, coz: ka }] }) });
  esit('Karar listesi: yeni turun kararı yoksa önceki karar güncel sayılmaz', ksYeni.map(function (r) { return r[7] + ' ' + r[8]; }), ['KARAR YOK Güncel', 'ONAYLANDI Önceki']);
  esit('Karar listesi: sonucu okunamayan karar ve eski sürümün kaydı (hüküm alanı yok)', [kSatir({ ozet: ozOkunmadi })[0].slice(7, 10), kSatir({ ozet: { adim: 4, adimAdi: 'x', siradaki: 'y', notlar: [], tarihler: ['', '', '', '14.01.2030', '', '', ''], disler: [{ mahkeme: 'M', esasNo: '2030/1', kararNo: '2030/2', kararTarihi: '14.01.2030', sonuc: 'KALDIRILDI', evrakTarihi: '14.01.2030' }] } })[0].slice(7, 11)],
    [['SONUÇ OKUNAMADI', 'Güncel', ''], ['KALDIRILDI', 'Güncel', '', '']]);
  const kListe = [{ daire: 'D', no: '2030/1', anahtar: 'a' }, { daire: 'D', no: '2030/2', anahtar: 'b' }, { daire: 'D', no: '2030/3', anahtar: 'c' }, { daire: 'D', no: '2030/1', anahtar: 'a' }, { daire: 'D', no: '2030/4', anahtar: 'd' }, { daire: 'D', no: '2030/5', anahtar: 'e' }];
  const kSonuc = { a: { ozet: oz }, b: { ozet: KH.ozetle(ikiTur, { kararlar: [{ evrak: karar2, coz: kc }, { evrak: E.karar, coz: ka }] }) }, c: { ozet: oz3 }, e: { ozet: KH.ozetle(ikinci, { kararlar: [{ evrak: E.karar, coz: ka }] }) } };
  const sayim = KH.kararSayim(kListe, kSonuc);
  esit('Karar sayımı: dosya başına güncel turun sonucu; yinelenen dosya bir kez, önceki turun onayı sayılmaz', [sayim, KH.kararSayimMetni(sayim)],
    [[['ONAYLANDI', 1], ['KALDIRILDI', 1], ['KARAR BEKLENİYOR', 1], ['KARAR YOK', 1], ['SORGULANMADI', 1]], 'ONAYLANDI 1 · KALDIRILDI 1 · KARAR BEKLENİYOR 1 · KARAR YOK 1 · SORGULANMADI 1']);
  const kKitap = new Uint8Array(await (await KH.kararExcel(kListe, kSonuc)).arrayBuffer());
  const kS1 = await KH.excelHucreler(kKitap), kS2 = await KH.excelHucreler(kKitap, 2);
  esit('Karar Excel\'i: karar başına satır (yinelenen dosya bir kez), başlıklar ve hüküm sütunu', [Object.keys(kS1).length, kS1[1].H, kS1[1].J, kS1[2].B, kS1[2].H, kS1[2].I, /ONAYLANMASINA$/.test(kS1[2].J), kS1[3].H, kS1[4].H + ' ' + kS1[4].I],
    [8, 'Karar Sonucu', 'Hüküm (karardan)', '2030/1', 'ONAYLANDI', 'Güncel', true, 'KALDIRILDI', 'ONAYLANDI Önceki']);
  esit('Karar Excel\'i: özet sayfası sonuç başına dosya sayısını sayı olarak verir', [kS2[1].A, kS2[2].A, kS2[2].B, kS2[7].A, kS2[7].B], ['Karar Sonucu (güncel tur)', 'ONAYLANDI', 1, 'TOPLAM', 5]);

  /* ---------- İcra dairesi adı ---------- */
  const liste = ['Örnek Anadolu 1. Banka Alacakları İcra Dairesi', 'Örnek Anadolu 2. Banka Alacakları İcra Dairesi', 'Örnek Anadolu 2. İcra Dairesi'].map(function (a) { return { ad: a, duz: KH.icraDuz(a) }; });
  esit('Daire adı: yazım farkı (müdürlüğü, noktasız)', (KH.enYakin(liste, KH.icraDuz('ÖRNEK ANADOLU 2.BANKA ALACAKLARI İCRA MÜDÜRLÜĞÜ')) || {}).ad, 'Örnek Anadolu 2. Banka Alacakları İcra Dairesi');
  esit('Daire adı: harf hatası aynı numaralı daireye gider', (KH.enYakin(liste, KH.icraDuz('Örnek Anadolu 2. Banka Alacaklari İcra Dairesi')) || {}).ad, 'Örnek Anadolu 2. Banka Alacakları İcra Dairesi');
  esit('Daire adı: numarası listede olmayan daire eşleşmez', KH.enYakin(liste, KH.icraDuz('Örnek Anadolu 3. Banka Alacakları İcra Dairesi')), null);

  /* ---------- Excel ---------- */
  const basliksiz = { 1: { A: 'Örnek 1. İcra Dairesi', B: '2030/1234', C: 'Taşınır Haciz Talebi,' }, 2: { A: 'Örnek 1. İcra Dairesi', B: '2030/00056', C: 'Taşınır Haciz Talebi,' }, 3: { A: 'not', B: 'numara değil' } };
  const kb1 = KH.kayitlar(basliksiz, '');
  esit('Excel: başlıksız liste, sütunlar içerikten bulunur', [kb1.sutunlar, kb1.kayitlar.map(function (x) { return x.satir + ' ' + x.daire + ' ' + x.no; })],
    [{ no: 'B', daire: 'A' }, ['1 Örnek 1. İcra Dairesi 2030/1234', '2 Örnek 1. İcra Dairesi 2030/56']]);
  const baslikli = { 1: { A: 'Sıra', B: 'Borçlu', C: 'Dosya No', D: 'İcra Müdürlüğü' }, 2: { A: 1, B: 'X', C: '2030/9 E.', D: 'Örnek 2. İcra Müdürlüğü' }, 3: { A: 2, B: 'Y', C: '2030/10', D: 'Örnek 2. İcra Müdürlüğü' } };
  esit('Excel: başlıklı liste, başlık satırı kayıt sayılmaz', KH.kayitlar(baslikli, '').kayitlar.map(function (x) { return x.satir + ' ' + x.no; }), ['2 2030/9', '3 2030/10']);
  const dairesiz = KH.kayitlar({ 1: { A: '2030/1' }, 2: { A: '2030/2' } }, 'Örnek 5. İcra Dairesi');
  esit('Excel: daire sütunu yoksa panele yazılan daire kullanılır', [dairesiz.sutunlar.daire, dairesiz.kayitlar[1].daire], [null, 'Örnek 5. İcra Dairesi']);

  /* Listede iki kez geçen dosya (ör. önce haciz, sonra talimat talebi satırı) bir çalıştırmada bir kez sorgulanır */
  const ciftli = KH.kayitlar({ 1: { A: 'Örnek 1. İcra Dairesi', B: '2030/1' }, 2: { A: 'Örnek 1. İcra Dairesi', B: '2030/2' }, 3: { A: 'Örnek 1. İcra Dairesi', B: '2030/1' }, 4: { A: 'Örnek 2. İcra Dairesi', B: '2030/1' } }, '').kayitlar;
  const siralar = function (l) { return l.map(function (y) { return y.sira; }); };
  const kayitli = {}; kayitli[ciftli[1].anahtar] = { ozet: null };
  esit('İş listesi: yinelenen dosya bir kez, kayıtlı sonuç istenirse atlanır, aralık uygulanır',
    [siralar(KH.isListesi(ciftli, 1, 10, true, {})), siralar(KH.isListesi(ciftli, 1, 10, true, kayitli)), siralar(KH.isListesi(ciftli, 1, 10, false, kayitli)), siralar(KH.isListesi(ciftli, 3, 2, true, {}))],
    [[1, 2, 4], [1, 4], [1, 2, 4], [3, 4]]);

  const blob = await KH.excelYaz([st, KH.satir(k0, null)]);
  const geri = await KH.excelHucreler(new Uint8Array(await blob.arrayBuffer()));
  esit('Excel: yazılan dosya yeniden okunabiliyor', [geri[1].A, geri[1].U, geri[1].V, geri[1].W, geri[1].X, geri[2].B, geri[2].D, geri[2].L, geri[3].X], ['İcra Dairesi', 'İsimle Arama', 'Borçlunun Diğer Talimat Dosyaları', 'Banka Cevapları', 'Not', '2030/1234', '7 - Talimat dosyası açıldı', '2030/321', 'Sorgulanmadı']);
  esit('Excel: listedeki öteki hücreler "Listedeki Bilgi" sütununa taşınır', [kb1.kayitlar[0].bilgi, KH.satir(kb1.kayitlar[0], null)[2], KH.kayitlar(baslikli, '').kayitlar[0].bilgi, KH.BASLIKLAR[2]], ['Taşınır Haciz Talebi', 'Taşınır Haciz Talebi', '1 | X', 'Listedeki Bilgi']);

  /* ---------- UYAP taklidiyle uçtan uca ---------- */
  async function udf(icerik, veri) {
    const xml = '<?xml version="1.0" encoding="UTF-8"?><template><content><![CDATA[' + icerik + ']]></content>' + (veri || '') + '</template>';
    return new Uint8Array(await KH.zipYaz([await KH.girdiYap('content.xml', xml)]).arrayBuffer());
  }
  const belgeler = { k1: await udf(kararA), t1: await udf('TEVZİ FORMU', tevziXml.slice(tevziXml.indexOf('<data>'), tevziXml.indexOf('</template>'))), g1: await udf('\tT.C.\n\tÖRNEK\n1. İCRA DAİRESİ\n\t2030/1234 ESAS\n\nİCRA TEVZİ BÜROSU\'NE\n\tMERKEZ / BAŞKA İL\n\nİLGİ\t: Talimat') };
  function taklit(evrakListesi, ayar) {
    ayar = ayar || {};
    const gunluk = [], adresler = [], basliklar = [];
    let bozuk = ayar.bozukIstek || 0;
    const yanit = function (govde, durum) { return { status: durum || 200, text: async function () { return typeof govde === 'string' ? govde : JSON.stringify(govde); }, arrayBuffer: async function () { return govde.buffer.slice(govde.byteOffset, govde.byteOffset + govde.byteLength); } }; };
    const getir = async function (url, s) {
      gunluk.push(url.replace(/\?.*$/, ''));
      adresler.push(url.replace(/\?.*$/, '')); basliklar.push(Object.keys((s && s.headers) || {}).filter(function (h) { return /^X-/.test(h); }).join(','));
      if (ayar.oturumYok) return yanit('<root><error>nosessionobject</error></root>', 401);
      if (ayar.hataKodu) return yanit({ errorCode: ayar.hataKodu, error: 'Örnek hata' });
      if (bozuk > 0) { bozuk--; return yanit('[Fiddler] ReadResponse() failed', 504); }
      const g = s.body ? JSON.parse(s.body) : {};
      if (/avukat_mahkemeleri_sorgula/.test(url)) return yanit([{ birimAdi: 'Örnek 1. İcra Dairesi', birimId: 11 }, { birimAdi: 'Örnek 2. İcra Dairesi', birimId: 12 }]);
      if (/dosya_taraf_bilgileri_brd/.test(url)) return yanit(ayar.taraflar || [{ adi: 'ÖRNEK BORÇLU', rol: 'Borçlu', kisiKurum: 'Kişi' }, { adi: 'ÖRNEK BANKA A.Ş.', rol: 'Alacaklı', kisiKurum: 'Kurum' }]);
      if (/search_phrase_taraf_detayli/.test(url)) { gunluk.push('isim:' + g.adi + '|' + g.soyadi + '|' + g.dosyaDurumKod); return yanit([ayar.isim ? ayar.isim(g) : [], 0]); }
      if (/list_dosya_evraklar/.test(url) && ayar.talimatEvrak && ayar.talimatEvrak[g.dosyaId]) return yanit({ tumEvraklar: ayar.talimatEvrak[g.dosyaId], pageTotal: 1 });
      if (/search_phrase_detayli/.test(url)) {
        if (ayar.aramaBozuk) return yanit({ beklenmeyen: true });
        const acik = g.dosyaDurumKod === 0;
        if (g.dosyaSira === '1234' && acik === !ayar.kapali) return yanit([[{ dosyaId: 'D1', dosyaNo: '2030/1234', dosyaDurum: ayar.kapali ? 'Kapalı' : 'Açık', dosyaTurKod: 35 }], 1]);
        return yanit([[], 0]);
      }
      if (/list_dosya_evraklar/.test(url)) return yanit({ tumEvraklar: { '2030/1234(İcra Dosyası)': evrakListesi, '2030/999(Başka Dosya)': [{ evrakId: 'x', tur: 'Değişik İş Kararı', sistemeGonderildigiTarih: '01/01/2030' }] }, pageTotal: 1 });
      const m = url.match(/evrakId=([^&]+)/);
      if (m && ayar.esZamanli > 0) { ayar.esZamanli--; return yanit(new TextEncoder().encode('Eş zamanlı olarak birden fazla sorgulama yapamazsınız!')); }
      if (m) return yanit(belgeler[decodeURIComponent(m[1])] || new Uint8Array([37, 80, 68, 70]));
      return yanit({}, 404);
    };
    /* ayar.konum verilirse yol öneki verilmez: bot önekleri ve başlıkları açıldığı adrese göre kendisi seçer */
    return { bag: KH.baglanti({ fetch: getir, onek: ayar.konum ? null : '/', konum: ayar.konum, aralik: 0, uyu: async function () {}, yenidenDeneme: [1, 1], pdfMetni: ayar.pdfMetni, ocr: ayar.ocr }), gunluk: gunluk, adresler: adresler, basliklar: basliklar };
  }
  const uyapEvrak = function (e, id) { return { evrakId: id, tur: e.tur, aciklama: e.aciklama, sistemeGonderildigiTarih: e.tarih, onaylandigiTarih: e.tarih, gonderenYerKisi: e.gonderen, gonderenDosyaNo: e.gonderenDosyaNo, ekEvrakListesi: e.ekler ? e.ekler.map(function (y, i) { return { evrakId: y.evrakId, sira: i + 1, ekTuru: y.ad }; }) : e.ekTurleri ? [{ evrakId: 'ek', sira: 1, ekTuru: e.ekTurleri }] : [] }; };
  const s0 = await KH.dosyaSorgula(taklit([uyapEvrak(E.talep, 'a'), uyapEvrak(tensip('11/01/2030', 'Karar/Red', hEk), 'r')]).bag, { daire: 'Örnek 1. İcra Dairesi', no: '2030/1234' });
  esit('Uçtan uca: tensip zaptının eki evrak listesinden okunur (talep reddedilmiş)', [s0.ozet.adim, s0.ozet.adimAdi], [1, 'Haciz talebi reddedildi']);
  const tumListe = [uyapEvrak(E.talep, 'a'), uyapEvrak(E.maas, 'b'), uyapEvrak(E.yazi, 'c'), uyapEvrak(E.tevzi, 't1'), uyapEvrak(E.karar, 'k1'), uyapEvrak(E.talep2, 'd'), uyapEvrak(E.talimat, 'g1'), uyapEvrak(E.gelen, 'e')];

  const t1 = taklit(tumListe);
  const s1 = await KH.dosyaSorgula(t1.bag, k0);
  esit('Uçtan uca (tam süreç): aşama, D.İş, talimat', [s1.ozet.adim, s1.ozet.disler[0].esasNo, s1.ozet.disler[0].kararNo, s1.ozet.disler[0].sonuc, s1.ozet.talimatlar[0].dosyaNo, s1.ozet.notlar], [7, '2030/77', '2030/91', 'ONAYLANDI', '2030/321', []]);
  esit('Uçtan uca: yalnız karar okunur (arama, liste ve tek evrak)', t1.gunluk.filter(function (u) { return /view_document/.test(u); }).length, 1);
  esit('Uçtan uca: karar listesi satırı sorgu sonucundan çıkar (ek istek gitmez)', [KH.kararSatirlari(k0, s1)[0].slice(4, 9), /ONAYLANMASINA$/.test(KH.kararSatirlari(k0, s1)[0][9]), t1.gunluk.length], [['2030/77 D.İş', '2030/91', '14.01.2030', 'ONAYLANDI', 'Güncel'], true, 4]);
  belgeler.kKismi = await udf(kararA.replace(/KARAR:\n[\s\S]*$/, 'KARAR:\n1-Birinci adres yönünden kararın ONAYLANMASINA,\n2-İkinci adres yönünden kararın KALDIRILMASINA,\nDair KESİN olarak karar verildi.'));
  const sK = await KH.dosyaSorgula(taklit(tumListe.slice(0, 4).concat([uyapEvrak(E.karar, 'kKismi')])).bag, k0);
  esit('Uçtan uca: kısmen onaylanan karar aşama Excel\'inde ve karar listesinde aynı sonuçla görünür', [sK.ozet.adim, KH.satir(k0, sK)[9], KH.kararSatirlari(k0, sK)[0][7], KH.kararSatirlari(k0, sK)[0][9], sK.ozet.notlar],
    [4, 'KISMEN ONAYLANDI', 'KISMEN ONAYLANDI', 'Birinci adres yönünden kararın ONAYLANMASINA | İkinci adres yönünden kararın KALDIRILMASINA', ['Mahkeme kararı kısmen onaylamış (2030/77); neyin onaylandığına hükümden bakın']]);

  belgeler.t9 = await udf('TEVZİ FORMU', '<data><ilIlceMahkemeAdi>Örnek 9. İcra Hukuk Mahkemesi</ilIlceMahkemeAdi><kayitNo>2030/900</kayitNo><davaTuru>İcra Müdürünün Konutta Haciz Kararının Onaylanması (İİK M.79/a)</davaTuru></data>');
  belgeler.t8 = await udf('TEVZİ FORMU', '<data><ilIlceMahkemeAdi>Örnek 2. Asliye Ticaret Mahkemesi</ilIlceMahkemeAdi><kayitNo>2030/400</kayitNo><davaTuru>İtirazın İptali</davaTuru></data>');
  const sY = await KH.dosyaSorgula(taklit(tumListe.concat([uyapEvrak(gecTevzi, 't9')])).bag, k0);
  esit('Uçtan uca: son karardan sonra konut haczi tevzi edilmişse yeni D.İş dosyası en üstte, karar bekleniyor', [sY.ozet.adim, sY.ozet.disler.map(function (d) { return d.esasNo + ' ' + d.sonuc; }), /yeni bir konut haczi dosyası tevzi edilmiş \(01\.04\.2030\)/.test(sY.ozet.notlar.join(' '))], [3, ['2030/900 KARAR BEKLENİYOR', '2030/77 ONAYLANDI'], true]);
  const sB = await KH.dosyaSorgula(taklit(tumListe.concat([uyapEvrak(gecTevzi, 't8')])).bag, k0);
  esit('Uçtan uca: sonradan gelen tevzi başka bir davaya aitse aşama değişmez', [sB.ozet.adim, sB.ozet.disler.length, sB.ozet.notlar], [7, 1, []]);

  const t2 = taklit(tumListe.slice(0, 4));
  const s2 = await KH.dosyaSorgula(t2.bag, k0);
  esit('Uçtan uca (3. adım): değişik iş dosyası tevzi formundan', [s2.ozet.adim, s2.ozet.disler[0].mahkeme, s2.ozet.disler[0].esasNo], [3, 'Örnek 3. İcra Hukuk Mahkemesi', '2030/77']);

  const t3 = taklit(tumListe.slice(0, 7));
  const s3 = await KH.dosyaSorgula(t3.bag, k0);
  esit('Uçtan uca (6. adım): talimat yazılan yer yazıdan', [s3.ozet.adim, s3.ozet.talimatYeri], [6, 'MERKEZ / BAŞKA İL (İCRA TEVZİ BÜROSU)']);

  const t4 = taklit(tumListe, { kapali: true });
  const s4 = await KH.dosyaSorgula(t4.bag, k0);
  esit('Açıkta bulunmayan dosya kapalılarda aranır', [s4.dosyaDurum, s4.ozet.adim, /Dosya durumu: Kapalı/.test(KH.satir(k0, s4)[23])], ['Kapalı', 7, true]);

  const s5 = await KH.dosyaSorgula(taklit(tumListe).bag, { daire: 'Örnek 1. İcra Dairesi', no: '2030/4321' });
  esit('UYAP\'ta olmayan dosya', [s5.ozet, s5.durum], [null, 'Dosya bulunamadı']);

  const t6 = taklit(tumListe, { bozukIstek: 2 });
  const s6 = await KH.dosyaSorgula(t6.bag, k0);
  esit('UYAP iki kez 504 verirse yeniden denenir ve sonuç alınır', s6.ozet.adim, 7);
  let kod7 = '';
  try { await KH.dosyaSorgula(taklit(tumListe, { bozukIstek: 50 }).bag, k0); } catch (h) { kod7 = h.kod; }
  esit('UYAP hiç yanıt vermezse dosya "yok" sayılmaz, bot durur', kod7, 'BAGLANTI');
  let kod8 = '';
  try { await KH.dosyaSorgula(taklit(tumListe, { aramaBozuk: true }).bag, k0); } catch (h) { kod8 = h.kod; }
  esit('Arama beklenmeyen yanıt verirse dosya "yok" sayılmaz', kod8, 'BAGLANTI');
  let kod9 = '';
  try { await KH.dosyaSorgula(taklit(tumListe).bag, { daire: 'Örnek 9. İcra Dairesi', no: '2030/1234' }); } catch (h) { kod9 = h.kod; }
  esit('Listede olmayan icra dairesi atlanır', kod9, 'ATLA');

  /* ---------- Çalışılan yer: UYAP Avukat Portal'ın kendi sayfası ya da İmza Pro köprüsü ---------- */
  const uyapKonum = { hostname: 'avukat.uyap.gov.tr', host: 'avukat.uyap.gov.tr', origin: 'https://avukat.uyap.gov.tr', pathname: '/main/avukat/index' };
  const kopruKonum = { hostname: '10.0.0.5', host: '10.0.0.5:3000', origin: 'http://10.0.0.5:3000', pathname: '/' };
  esit('Ortam: avukat.uyap.gov.tr doğrudan sayılır, giriş sayfası tanınır; başka adres İmza Pro\'dur',
    [KH.ortam(uyapKonum), KH.ortam({ hostname: 'AVUKAT.UYAP.GOV.TR', pathname: '/giris' }).girisSayfasi, KH.ortam(kopruKonum), KH.ortam({ hostname: 'sahteuyap.gov.tr.ornek.com' }).uyap, KH.ortam(null).uyap],
    [{ uyap: true, ad: 'UYAP Avukat Portal (doğrudan)', girisSayfasi: false }, true, { uyap: false, ad: 'İmza Pro', girisSayfasi: false }, false, false]);
  const tek = function (l) { return l.filter(function (x, i) { return l.indexOf(x) === i; }); };
  const tU = taklit(tumListe, { konum: uyapKonum });
  const sU = await KH.dosyaSorgula(tU.bag, k0);
  esit('UYAP\'ta doğrudan: istekler kök yola gider, köprü başlığı eklenmez, sonuç aynıdır',
    [tU.adresler, tek(tU.basliklar), sU.ozet.adim, sU.ozet.disler[0].sonuc, sU.ozet.talimatlar[0].dosyaNo],
    [['/avukat_mahkemeleri_sorgula.ajx', '/search_phrase_detayli.ajx', '/list_dosya_evraklar.ajx', '/view_document_brd.uyap'], [''], 7, 'ONAYLANDI', '2030/321']);
  const tI = taklit(tumListe, { konum: kopruKonum });
  const sI = await KH.dosyaSorgula(tI.bag, k0);
  esit('İmza Pro\'da: istekler köprü önekiyle gider, dosya istekleri köprü başlıklarını taşır',
    [tek(tI.adresler.map(function (a) { return a.replace(/[^\/]+$/, ''); })), tI.basliklar[0], tI.basliklar[1], tI.basliklar[3], sI.ozet.adim],
    [['/10.0.0.5:3000/'], '', 'X-Dosya-No,X-Birim-Turu2,X-Birim-Id,X-Birim-Adi,X-Borclu,X-Dosya-Durum', 'X-Dosya-No,X-Birim-Turu2,X-Birim-Id,X-Birim-Adi,X-Borclu,X-Dosya-Durum', 7]);
  const durdu = async function (ayar) { try { await KH.dosyaSorgula(taklit(tumListe, Object.assign({ konum: uyapKonum }, ayar)).bag, k0); return 'durmadı'; } catch (h) { return h.kod || h.message; } };
  esit('UYAP\'ta doğrudan: oturum yoksa (401, nosessionobject), güvenlik kodu ya da oturum hatası gelirse bot durur',
    [await durdu({ oturumYok: true }), await durdu({ hataKodu: 'PRTL_GNL_100063' }), await durdu({ hataKodu: 'PRTL_GNL_100026' }), await durdu({ hataKodu: 'ORNEK_HATA' })],
    ['OTURUM', 'CAPTCHA', 'OTURUM', 'Örnek hata (ORNEK_HATA)']);
  const hataKodlu = function (kod, mesaj) { const h = new Error(mesaj); h.kod = kod; return h; };
  esit('Durma mesajı: oturumda yeniden giriş, güvenlik kodunda elle sorgu, kısıtta bekleme, bağlantıda biraz sonra',
    [KH.durmaMesaji(hataKodlu('OTURUM', 'Oturum kapanmış')), KH.durmaMesaji(hataKodlu('CAPTCHA', 'UYAP güvenlik doğrulaması istedi'), 'Banka cevaplarını sorgula'), /bir süre bekleyip kaldığı yerden/.test(KH.durmaMesaji(hataKodlu('KISIT', 'UYAP erişimi kısıtladı'))), /biraz sonra "Talimatı isimle ara" ile/.test(KH.durmaMesaji(hataKodlu('BAGLANTI', 'UYAP yanıt vermiyor'), 'Talimatı isimle ara'))],
    ['Oturum kapanmış. Bot durdu; yeniden giriş yapıp kaldığı yerden devam edin (sonuçlar kayıtlı).',
      'UYAP güvenlik doğrulaması istedi. Bot durdu; UYAP ekranında elle bir dosya sorgulayın, çıkan güvenlik kodunu girin; sonra "Banka cevaplarını sorgula" ile kaldığı yerden devam edin (sonuçlar kayıtlı).', true, true]);
  const seri = KH.hataSayaci(), seriSonuc = [true, true, false, true, true, true, true, true].map(function (g) { return seri(g); });
  esit('Art arda beş dosyada geçici hata gelirse bot durur; hatasız dosya sayacı sıfırlar', [seriSonuc, /^Art arda 5 dosyada hata alındı \(son hata: Örnek hata\)/.test(KH.seriMesaji('Örnek  hata'))], [[false, false, false, false, false, false, false, true], true]);

  /* ---------- Yalnız değişik iş kararı sorgusu (daha az istek) ---------- */
  const belgeSay = function (t) { return t.gunluk.filter(function (u) { return /view_document/.test(u); }).length; };
  const yalniz = { yalnizKarar: true };
  const y1t = taklit(tumListe);
  const y1 = await KH.dosyaSorgula(y1t.bag, k0, yalniz);
  esit('Yalnız karar (tam süreç): karar ve talimat numarası tam sorgudaki gibi, kayıt işaretli', [y1.yalnizKarar, y1.ozet.adim, y1.ozet.disler[0].sonuc, y1.ozet.disler[0].kararNo, y1.ozet.talimatlar[0].dosyaNo, belgeSay(y1t), y1t.gunluk.length], [true, 7, 'ONAYLANDI', '2030/91', '2030/321', 1, 4]);
  const y2t = taklit(tumListe.slice(0, 4));
  const y2 = await KH.dosyaSorgula(y2t.bag, k0, yalniz);
  esit('Yalnız karar (3. adım): tevzi formu açılmaz, dosya "karar bekleniyor" görünür', [y2.ozet.adim, y2.ozet.disler.length, belgeSay(y2t), belgeSay(t2), KH.kararSatirlari(k0, y2)[0].slice(7, 9)], [3, 0, 0, 1, ['KARAR BEKLENİYOR', 'Güncel']]);
  const y3t = taklit(tumListe.slice(0, 7));
  const y3 = await KH.dosyaSorgula(y3t.bag, k0, yalniz);
  esit('Yalnız karar (6. adım): talimat yazısı açılmaz, yalnız karar okunur; Excel notunda belirtilir', [y3.ozet.adim, y3.ozet.talimatYeri, y3.ozet.disler[0].sonuc, belgeSay(y3t), belgeSay(t3), /Yalnız karar sorgulandı/.test(KH.satir(k0, y3)[23]), /Yalnız karar sorgulandı/.test(KH.satir(k0, s3)[23])], [6, '', 'ONAYLANDI', 1, 2, true, false]);
  belgeler.k2 = await udf(kararA.replace(/2030\/77/g, '2030/400').replace(/2030\/91/g, '2030/410').replace(/14\/01\/2030/g, '10/03/2030')
    .replace(/KARAR:\n[\s\S]*$/, 'KARAR:\n1-Haciz yapılması talep edilen adresin konut olmadığı anlaşıldığından icra müdürlüğünün konutta haciz kararının KALDIRILMASINA,\nDair KESİN olarak karar verildi.'));
  const ikiTurListe = [uyapEvrak(E.talep, 'a'), uyapEvrak(E.yazi, 'c'), uyapEvrak(E.tevzi, 't1'), uyapEvrak(E.karar, 'k1'), uyapEvrak(yeniTalep, 'n1'), uyapEvrak(yeniYazi, 'n2'), uyapEvrak(karar2, 'k2')];
  const y4t = taklit(ikiTurListe), f4t = taklit(ikiTurListe);
  const y4 = await KH.dosyaSorgula(y4t.bag, k0, yalniz);
  await KH.dosyaSorgula(f4t.bag, k0);
  esit('Yalnız karar (iki tur): yalnız güncel turun kararı açılır, önceki turun kararı "OKUNMADI" kalır', [belgeSay(y4t), belgeSay(f4t), KH.kararSatirlari(k0, y4).map(function (r) { return r.slice(3, 9).join('|'); }), /KALDIRILDI[\s\S]*OKUNMADI/.test(KH.satir(k0, y4)[9])],
    [1, 2, ['Örnek 5. İcra Hukuk Mahkemesi|2030/400 D.İş|2030/410|10.03.2030|KALDIRILDI|Güncel', 'Örnek 3. İcra Hukuk Mahkemesi|2030/77 D.İş|||OKUNMADI|Önceki'], true]);
  const y5t = taklit(tumListe.concat([uyapEvrak(yeniTalep, 'n1'), uyapEvrak(yeniYazi, 'n2')]));
  const y5 = await KH.dosyaSorgula(y5t.bag, k0, yalniz);
  esit('Yalnız karar (yeni tur, kararı gelmemiş): hiçbir belge açılmaz; güncel satır "KARAR YOK", eski karar "OKUNMADI"', [y5.ozet.adim, belgeSay(y5t), KH.kararSatirlari(k0, y5).map(function (r) { return r[7] + ' ' + r[8]; })], [2, 0, ['KARAR YOK Güncel', 'OKUNMADI Önceki']]);
  const y6t = taklit(tumListe.concat([uyapEvrak(gecTevzi, 't9')]));
  const y6 = await KH.dosyaSorgula(y6t.bag, k0, yalniz);
  esit('Yalnız karar: son karardan sonra gelen tevzi formu yine okunur (yeni tur başlamışsa güncel karar o değildir)', [y6.ozet.adim, belgeSay(y6t), y6.ozet.disler.map(function (d) { return d.esasNo + ' ' + d.sonuc; })], [3, 1, ['2030/900 KARAR BEKLENİYOR', '2030/77 OKUNMADI']]);
  const y7 = await KH.dosyaSorgula(taklit(tumListe).bag, { daire: 'Örnek 1. İcra Dairesi', no: '2030/4321' }, yalniz);
  esit('Yalnız karar: bulunamayan dosya işaretlenmez (tam sorgu onu yeniden aramaz)', [y7.durum, y7.yalnizKarar === undefined, KH.sorguGerekli(y7, { atla: true })], ['Dosya bulunamadı', true, false]);

  esit('Kararı bekleyen dosya: tevzi edilmiş, yeni turu başlamış ya da talebi yeni atılmış dosya bekler', [KH.kararBekliyor(y2), KH.kararBekliyor(s2), KH.kararBekliyor(y5), KH.kararBekliyor(y6), KH.kararBekliyor({ ozet: KH.ozetle(bekle, {}) })], [true, true, true, true, true]);
  esit('Kararı bekleyen dosya: kararı gelmiş, bulunamamış ya da talimatı doğrudan yazılmış dosya beklemez', [KH.kararBekliyor(y1), KH.kararBekliyor(y4), KH.kararBekliyor(s5), KH.kararBekliyor(null), KH.kararBekliyor({ ozet: KH.ozetle(dogrudan, {}) })], [false, false, false, false, false]);
  const sg = function (s, a) { return KH.sorguGerekli(s, a); };
  esit('Sorgu gerekli mi: kayıt yoksa ya da "yeniden sorgulama" kapalıysa her zaman', [sg(null, { atla: true }), sg(undefined, { atla: true, yalnizKarar: true }), sg(y1, {}), sg(y1, { atla: false, yalnizKarar: true })], [true, true, true, true]);
  esit('Sorgu gerekli mi: tam sorgu yalnız karar kaydını yeniler; yalnız karar sorgusu tam kaydı yenilemez', [sg(y1, { atla: true }), sg(y1, { atla: true, yalnizKarar: true }), sg(s1, { atla: true, yalnizKarar: true }), sg(s1, { atla: true })], [true, false, false, false]);
  esit('Sorgu gerekli mi: "kararı gelmemiş olanlar" seçiliyse yalnız bekleyenler yeniden sorgulanır', [sg(y2, { atla: true, yalnizKarar: true, bekleyen: true }), sg(y1, { atla: true, yalnizKarar: true, bekleyen: true }), sg(y2, { atla: true, yalnizKarar: true }), sg(s2, { atla: true, bekleyen: true }), sg(s1, { atla: true, bekleyen: true })], [true, false, false, true, false]);
  const kayitli2 = {}; kayitli2[ciftli[0].anahtar] = y1; kayitli2[ciftli[1].anahtar] = y2;
  esit('İş listesi: atlama ölçütü işlev olabilir (kararı gelmiş dosya atlanır, bekleyen ve yeni dosya kalır)', siralar(KH.isListesi(ciftli, 1, 10, function (s) { return !KH.sorguGerekli(s, { atla: true, yalnizKarar: true, bekleyen: true }); }, kayitli2)), [2, 4]);
  esit('Karar listesi: tevzi formu okunmamış 3. adım dosyası "KARAR BEKLENİYOR" sayılır', [kSatir({ ozet: KH.ozetle(KH.surec(zincir.slice(0, 5)), {}) })[0].slice(7, 9), KH.kararSayim([kListe[0], kListe[1]], { a: y2, b: y4 })], [['KARAR BEKLENİYOR', 'Güncel'], [['KALDIRILDI', 1], ['KARAR BEKLENİYOR', 1]]]);

  /* ---------- Talimat dosyasını borçlu adıyla arama ---------- */
  esit('Ad ve soyad ayrımı: önce son sözcük, sonra son iki sözcük', [KH.adSoyadAyir('ÖRNEK BORÇLU'), KH.adSoyadAyir('AD İKİNCİ SOYAD'), KH.adSoyadAyir('TEK')],
    [[{ adi: 'ÖRNEK', soyadi: 'BORÇLU' }], [{ adi: 'AD İKİNCİ', soyadi: 'SOYAD' }, { adi: 'AD', soyadi: 'İKİNCİ SOYAD' }], []]);
  const sKarar = function (adim, talimatlar) { return { ozet: { adim: adim, adimAdi: KH.ADIMLAR[adim], siradaki: '', disler: [{ mahkeme: 'Örnek 3. İcra Hukuk Mahkemesi', esasNo: '2030/77', kararNo: '2030/91', kararTarihi: '14.01.2030', sonuc: 'ONAYLANDI', evrakTarihi: '14.01.2030' }], talimatlar: talimatlar || [], talimatYeri: '', tarihler: ['', '', '', '', '', '', ''], notlar: [] } }; };
  const sTevzi = { ozet: { adim: 3, disler: [{ mahkeme: 'x', esasNo: '2030/1', kararNo: '', kararTarihi: '', sonuc: 'KARAR BEKLENİYOR', evrakTarihi: '' }], talimatlar: [] } };
  esit('Kararı olan dosya: gerçek karar sayılır, tevzi formundan bilinen ve kararsız dosya sayılmaz', [KH.kararVar(sKarar(4)), KH.kararVar(sTevzi), KH.kararVar({ ozet: { adim: 1, disler: [] } }), KH.kararVar(null)], [true, false, false, false]);
  const kay5 = [1, 2, 3, 4, 5, 6].map(function (n) { return { daire: 'Örnek 1. İcra Dairesi', no: '2030/' + n, anahtar: 'D|2030/' + n }; }).concat([{ daire: 'Örnek 1. İcra Dairesi', no: '2030/2', anahtar: 'D|2030/2' }]);
  const son5 = { 'D|2030/1': sKarar(4), 'D|2030/2': sKarar(7), 'D|2030/3': sTevzi, 'D|2030/4': sKarar(6), 'D|2030/5': Object.assign(sKarar(6), { isim: { v: 2, durum: 'Talimat dosyası çıkmadı (açık ve kapalı dosyalarda)', talimatlar: [], notlar: [] } }), 'D|2030/6': sKarar(5) };
  esit('İsimle arama sırası: önce 6. ve 7. adım, sonra 5 ve 4; kararsız, aranmış ve yinelenen satırlar atlanır',
    [KH.isimListesi(kay5, son5, true).map(function (y) { return y.sira; }), KH.isimListesi(kay5, son5, false).map(function (y) { return y.sira; })], [[4, 2, 6, 1], [4, 5, 2, 6, 1]]);
  /* Eski yöntemle aranıp talimatı bulunamayanlar yeniden aranır (başka dosyaya ait çıkanlar en önce); talimatı bulunmuş olanlar aranmaz */
  const eski = function (adim, durum, talimatlar) { return Object.assign(sKarar(adim), { isim: { durum: durum, talimatlar: talimatlar || [], notlar: [] } }); };
  const son6 = { 'D|2030/1': eski(4, 'Talimat dosyası çıkmadı'), 'D|2030/2': eski(6, 'Yeni talimat dosyası bulundu', [{ daire: 'x', dosyaNo: '2030/9', yeni: true }]), 'D|2030/4': eski(4, 'İsimle 1 talimat dosyası çıktı; bu dosyaya ait olan yok'), 'D|2030/6': eski(6, 'Talimat dosyası çıkmadı') };
  esit('Eski yöntemle talimatı bulunamayan dosyalar yeniden aranır; bulunanlar aranmaz', KH.isimListesi(kay5, son6, true).map(function (y) { return y.sira; }), [4, 6, 1]);

  const ana = { dosyaId: 'D1', dosyaNo: '2030/1234', dosyaTur: 'İcra Dosyası', dosyaTurKod: 35, dosyaDurum: 'Açık', birimAdi: 'Örnek 1. İcra Dairesi', birimId: '11' };
  const tal1 = { dosyaId: 'T1', dosyaNo: '2030/321', dosyaTur: 'Talimat Dosyası', dosyaTurKod: 1, dosyaDurum: 'Açık', birimAdi: 'Başka İl İcra Dairesi', birimId: '77', dosyaAcilisTarihi: { date: { year: 2030, month: 1, day: 27 }, time: { hour: 10, minute: 0 } } };
  const tal2 = { dosyaId: 'T2', dosyaNo: '2030/999', dosyaTur: 'Talimat Dosyası', dosyaTurKod: 1, dosyaDurum: 'Açık', birimAdi: 'Üçüncü İl İcra Dairesi', birimId: '78', dosyaAcilisTarihi: { date: { year: 2030, month: 2, day: 3 } } };
  const yazi = function (daire, no) { return [{ evrakId: 'y', tur: 'İcra Dairesi Talimat Gönderme Yazısı', sistemeGonderildigiTarih: '25/01/2030', gonderenYerKisi: daire, gonderenDosyaNo: no }]; };
  const talimatEvrak = { T1: { '2030/321(Talimat Dosyası)': yazi('Örnek 1. İcra Dairesi', '2030/1234') }, T2: { '2030/999(Talimat Dosyası)': yazi('Örnek 1. İcra Dairesi', '2030/5555') } };
  const acikta = function (l) { return function (g) { return g.dosyaDurumKod === 0 ? l : []; }; };

  const tA = taklit(tumListe, { isim: acikta([tal2, tal1, ana]), talimatEvrak: talimatEvrak });
  const imA = await KH.talimatAra(tA.bag, k0, sKarar(6));
  esit('İsimle arama: bu dosyaya ait talimat dosyası talimat yazısıyla doğrulanır; borçlunun başka dosyasınınki ayrı tutulur',
    [imA.durum, imA.talimatlar, imA.diger, imA.aday, imA.notlar], ['Yeni talimat dosyası bulundu', [{ daire: 'Başka İl İcra Dairesi', dosyaNo: '2030/321', acilis: '27.01.2030', dosyaDurum: 'Açık', yeni: true }],
      [{ daire: 'Üçüncü İl İcra Dairesi', dosyaNo: '2030/999', acilis: '03.02.2030', dosyaDurum: 'Açık', anaDaire: 'Örnek 1. İcra Dairesi', anaNo: '2030/5555' }], 2, []]);
  esit('İsimle arama: ad ve soyad ayrı gönderilir; talimat açıkta bulununca kapalılara bakılmaz', tA.gunluk.filter(function (u) { return /^isim:/.test(u); }), ['isim:ÖRNEK|BORÇLU|0']);
  const satA = KH.satir(k0, Object.assign(sKarar(6), { isim: imA }));
  esit('Excel: 6. adımdaki dosyada isimle bulunan talimat aşamayı 7 yapar; daire, numara ve borçlunun diğer talimatı yazılır', [satA[3], satA[10], satA[11], satA[19], satA[20], satA[21]],
    ['7 - Talimat dosyası açıldı', 'Başka İl İcra Dairesi', '2030/321', '27.01.2030', 'Yeni talimat dosyası bulundu', 'Üçüncü İl İcra Dairesi 2030/999 (Örnek 1. İcra Dairesi 2030/5555 dosyasından)']);

  const tB = taklit(tumListe, { isim: acikta([tal1, ana]), talimatEvrak: talimatEvrak });
  const sB7 = sKarar(7, [{ daire: 'Başka İl İcra Dairesi', dosyaNo: '2030/321', tarih: '28.01.2030' }]);
  const imB = await KH.talimatAra(tB.bag, k0, sB7);
  esit('İsimle arama: evrak listesinden bilinen talimat yeniden okunmadan doğrulanır', [imB.durum, imB.talimatlar[0].yeni, tB.gunluk.filter(function (u) { return /list_dosya_evraklar/.test(u); }).length, KH.talimatBirlesik(Object.assign(sB7, { isim: imB })).length],
    ['Evrak listesindeki talimat dosyası doğrulandı', false, 0, 1]);

  const imC = await KH.talimatAra(taklit(tumListe, { taraflar: [{ adi: 'ÖRNEK ŞİRKET LTD. ŞTİ.', rol: 'Borçlu', kisiKurum: 'Kurum' }] }).bag, k0, sKarar(6));
  esit('İsimle arama: borçlu kurumsa aranmaz', [imC.durum, imC.borclu], ['Borçlu kişi değil; kişi adıyla aranamadı', 0]);

  const tD = taklit(tumListe, { taraflar: [{ adi: 'AD İKİNCİ SOYAD', rol: 'Borçlu', kisiKurum: 'Kişi' }], isim: function (g) { return g.dosyaDurumKod === 0 && g.soyadi === 'İKİNCİ SOYAD' ? [ana, tal1] : []; }, talimatEvrak: talimatEvrak });
  const imD = await KH.talimatAra(tD.bag, k0, sKarar(6));
  esit('İsimle arama: son sözcük soyadı tutmazsa son iki sözcük denenir', [imD.talimatlar.length, imD.notlar, tD.gunluk.filter(function (u) { return /^isim:/.test(u); })], [1, [], ['isim:AD İKİNCİ|SOYAD|0', 'isim:AD|İKİNCİ SOYAD|0']]);

  const tE = taklit(tumListe, { isim: acikta([ana]) });
  const imE = await KH.talimatAra(tE.bag, k0, sKarar(6));
  const tE4 = taklit(tumListe, { isim: acikta([ana]) });
  const imE4 = await KH.talimatAra(tE4.bag, k0, sKarar(4));
  esit('İsimle arama: açıkta çıkmazsa her adımda kapalı dosyalara da bakılır',
    [imE.durum, imE.v, tE.gunluk.filter(function (u) { return /^isim:/.test(u); }), imE4.durum, tE4.gunluk.filter(function (u) { return /^isim:/.test(u); }).length], ['Talimat dosyası çıkmadı (açık ve kapalı dosyalarda)', 2, ['isim:ÖRNEK|BORÇLU|0', 'isim:ÖRNEK|BORÇLU|1'], 'Talimat dosyası çıkmadı (açık ve kapalı dosyalarda)', 2]);
  const imF = await KH.talimatAra(taklit(tumListe, { isim: acikta([ana, tal2]), talimatEvrak: talimatEvrak }).bag, k0, sKarar(4));
  const satF = KH.satir(k0, Object.assign(sKarar(4), { isim: imF }));
  esit('İsimle arama: çıkan talimat borçlunun başka dosyasına aitse bu dosyanın talimatı sayılmaz, ayrı sütuna yazılır', [imF.durum, imF.talimatlar, satF[3], satF[10], satF[21]],
    ['Bu dosyaya ait talimat dosyası yok; borçlunun başka dosyasına ait 1 talimat dosyası var', [], '4 - Değişik iş kararı geldi', '', 'Üçüncü İl İcra Dairesi 2030/999 (Örnek 1. İcra Dairesi 2030/5555 dosyasından)']);

  /* Kapalı talimat dosyası; türü talimat olmayan ama başka dairede sonradan açılmış dosyanın içeriğine bakılması */
  const kapaliTal = Object.assign({}, tal1, { dosyaDurum: 'Kapalı' });
  const tG = taklit(tumListe, { isim: function (g) { return g.dosyaDurumKod === 0 ? [ana] : [kapaliTal]; }, talimatEvrak: talimatEvrak });
  const imG = await KH.talimatAra(tG.bag, k0, sKarar(4));
  esit('İsimle arama: talimat dosyası kapatılmışsa kapalı dosyalarda bulunur', [imG.durum, imG.talimatlar.map(function (t) { return t.dosyaNo + ' ' + t.dosyaDurum; })], ['Yeni talimat dosyası bulundu', ['2030/321 Kapalı']]);
  const sTalepli = sKarar(4); sTalepli.ozet.tarihler[0] = '10.01.2030';
  const turuFarkli = Object.assign({}, tal1, { dosyaTur: 'İcra Dosyası', dosyaTurKod: 35 });
  const eskiDosya = { dosyaId: 'E1', dosyaNo: '2029/44', dosyaTur: 'İcra Dosyası', dosyaTurKod: 35, dosyaDurum: 'Açık', birimAdi: 'Dördüncü İcra Dairesi', birimId: '80', dosyaAcilisTarihi: { date: { year: 2029, month: 5, day: 2 } } };
  const tH = taklit(tumListe, { isim: acikta([ana, turuFarkli, eskiDosya]), talimatEvrak: talimatEvrak });
  const imH = await KH.talimatAra(tH.bag, k0, sTalepli);
  esit('İsimle arama: türü talimat olmasa da başka dairede talepten sonra açılan dosyanın içeriğine bakılır; eski dosyaya bakılmaz',
    [imH.durum, imH.talimatlar.length, imH.aday, tH.gunluk.filter(function (u) { return /list_dosya_evraklar/.test(u); }).length], ['Yeni talimat dosyası bulundu', 1, 1, 1]);
  const bosTal = Object.assign({}, tal1, { dosyaId: 'T9', dosyaNo: '2030/700' });
  const imI = await KH.talimatAra(taklit(tumListe, { isim: acikta([ana, bosTal]), talimatEvrak: { T9: { '2030/700(Talimat Dosyası)': [] } } }).bag, k0, sKarar(4));
  esit('İsimle arama: talimat dosyasının içeriği okunamazsa başka dosyaya ait sayılmaz, notta belirtilir', [imI.durum, imI.diger, /doğrulanamadı/.test(imI.notlar.join(' '))], ['Talimat dosyası çıkmadı (açık ve kapalı dosyalarda)', [], true]);

  /* ---------- Banka cevapları ---------- */
  /* Metinler gerçek banka yazılarının kalıplarıyla, uydurma kişi ve hesap bilgileriyle yazıldı; pdf.js'in harf arası boşlukları da taklit edildi */
  const coz = function (m) { const c = KH.bankaCoz(m); return [c.kod, c.tutar, c.dayanak]; };
  const ilgi = 'Sayı: 2030 - 056457 Örnek, 19/02/2030\n T .C.\n ÖRNEK 1. İCRA DAİRESİ\'NE\n İLGİ: 15/02/2030 tarഴh ve 2030/1234 sayılı yazınız\n İlgili yazınız 18/02/2030 tarihinde tebliğ edilmiş olup; bankamız kayıtlarında yapılan araştırma neticesinde;\n ';
  esit('Banka: hesap var, bakiye 0 (cümle içinde, harfler ayrık)', coz(ilgi + 'ÖRNEK BORÇLU( T .C.Kimlik No:1 2345678901) kişisinin Örnek Şube Şubemizde 965849 no.lu\n hesabının bulunduğu anlaşılmıştı r . Ancak anılan hesabın bakiyesi 0. - TL olduğundan hacziniz tatbik\n edilememişti r .\n Bu nedenle haciz yazınıza süresi içerisinde itiraz ederiz.'), ['C', null, 'bakiyesi 0 tl']);
  esit('Banka: bakiye mevcut değildir / sıfır bakiyeli / 0 (sıfır)', [
    coz(ilgi + 'ÖRNEK BORÇLU \'nin Bankamız nezdindeki hesaplarında haczin geldiği 19.02.2030 tarihi itbariyle herhangi bir bakiye mevcut değildir. Bu sebeple hacziniz tatbik edilememiştir.')[0],
    coz('2680.83 TL BORÇ TUTARI :\nÖRNEK BORÇLU\'ın;\nBankamız nezdinde,\nÖRNEK Şubemiz nezdinde,\n1234567 nolu, TÜRK LİRASI VADESİZ 0\nbakiyeli hesaplarının bulunduğu tespit edilmiştir.\nSıfır bakiyeli hesabına haciz tatbik edilememiştir. Bilindiği üzere ilgili kanun hükümleri gereğince')[0],
    coz(ilgi + 'Borçlu ÖRNEK BORÇLU adına ÖRNEK Şubemiz nezdinde 123456 no\'lu hesap mevcuttur. Hesap\n bakiyesi, 0 (sıfır) olup, dosyanız borçlusunun nezdimizde başkaca mevduat, hak ve alacağı\n bulunmamaktadır. Bu sebeple ilgili haciz şerhiniz işlenememiştir.')[0],
    coz(ilgi + 'İlgi yazınızda belirtilen Borçlu ÖRNEK BORÇLU ’nın Bankamız nezdinde 5494073 nolu\n hesabı/hesapları olup; herhangi bir hakkı, malı veya alacağı bulunmadığı anlaşıldığından haciz\ntatbik edilememiştir.')[0]], ['C', 'C', 'C', 'C']);
  esit('Banka: hesap ya da hak-alacak yok (beş ayrı kalıp)', [
    coz(ilgi + 'hesaplarına haciz şerhi işlenmesi kararı verdiğiniz borçlunun/borçluların yazınızın tebellüğ tarihi itibariyle\nBankamız nezdinde hak ya da alacaklarının bulunmadığı belirlenmiştir. Bu nedenle itiraz ediyoruz.')[0],
    coz(ilgi + 'adı geçen ÖRNEK BORÇLU adına tüm şubelerimiz nezdinde 17/02/2030 tarih, 10:50\nsaat itibariyle herhangi bir hak ve alacağı bulunmadığından hacziniz tatbik edilememiştir.')[0],
    coz('C: 2030/1234 sayılı haciz bildiriminiz;\nYukarıda dosya no.su yazılı haciz bildiriminiz, GENEL M Ü D Ü RL ÜĞÜ M Ü ZE tebli ğ edilmi ş olup, yapılan inceleme ve\nara ş tırma sonucu,\n1\n Ö RNEK BOR Ç LU \'a ait hak ve alacak bulunmamaktadır.\nBilindi ğ i ü zere haciz kararları bor ç lunun 3. ş ahıs nezdindeki mevcut ve bilinen hak ve alacakları ü zerine uygulanabilece ğ inden')[0],
    coz(ilgi + 'araştırma sonucunda borçlu/borçlular adına hak ve alacak kaydına rastlanılamadığından haciz\n şerhiniz işlenememiştir.\n Diğer taraftan, haciz k ararları mevcut ve bilinen alacakları üzerine uygulanabilec eğinden')[0],
    coz(ilgi + 'ÖRNEK BORÇLU adına kayıtlı mevcut hak ve alacağa rastlanılmaması sebebi ile haciz\n kararınız uygulanamamıştır.\n İtirazımızı bilgilerinize rica ederiz.')[0]], ['D', 'D', 'D', 'D', 'D']);
  esit('Banka: hak-alacak yok, ek almış biçim ve ayrık harfler ("alaca ğı na rastlan ı lmam ış t ı r")', coz('İ LG İ : 16.02.2030 tarih ve 2030/1234 say ı l ı haciz yaz ı n ı z .\n İ lgide kay ı tl ı haciz yaz ı n ı z Genel Müdürlü ğ ümüze 16.02.2030 tarihinde tebli ğ edilmi ş tir .\n Haciz yaz ı n ı z nedeniyle Bankam ı z nezdinde yap ı lan ara ş t ı rma sonucunda, dosyan ı z borçlusu/borçlular ı n ı n herhangi bir hak ve\n alaca ğı na rastlan ı lmam ış t ı r. Bu nedenle haciz yaz ı n ı za kanuni süre içinde itiraz etti ğ imizi ve haciz tatbik imkân ı n ı n bulunmad ığı n ı arz ederiz.'), ['D', null, 'hak ve alacağa rastlanılmamıştır']);
  esit('Banka: önceki hacizlerden sonra haciz şerhi işlenmiş (tutar tablodan)', coz('İ LG İ : 15.02.2030 tarih ve 2030/1234 say ı l ı haciz ihbarnameniz.\n 12345678901 ÖRNEK BORÇLU ı n bankam ı z nezdinde a ş a ğı da belirtilen ürün/ürünleri\n rastlan ı lm ış t ı r.\n Ancak hesapta/hesaplarda bulunan tutarlar üzerinde muhtelif haciz/hacizler bulunmaktad ı r. Hesapta\n bulunan tutara muhtelif hacizlerden sonra gelmek kayd ı ile haciz ş erhiniz i ş lenmi ş tir.\n Muhtelif hacizler için al ı nan blokeler\n Hesap No Ürün Tipi Hesap Bakiyesi\n 1261 - 6613685 VADES İ Z 4,30 TL\n Bakiye dosya alaca ğı n ı z yönünden haciz tatbik imkan ı n ı n bulunmad ığı'), ['B', 4.3, 'haciz şerhiniz işlenmiştir']);
  const bloke = KH.bankaCoz('5.000,00 TL BORÇ TUTARI\n İ LG İ : 8.10.2030 tarih ve 2030/1234 say ı l ı haciz ihbarnameniz.\n 12345678901 ÖRNEK BORÇLU ı n bankam ı z nezdinde a ş a ğı da belirtilen ürün/ürünlere kurumunuz ad ı na\n haciz ş erhiniz i ş lenerek Müdürlü ğ ünüz ad ı na blokeye al ı nd ığı n ı ,\n Kurumunuz ad ı na al ı nan blokeler\n Hesap No Ürün Tipi Hesap Bakiyesi Vade Tarihi\n 499 - 6677456 VADES İ Z 0,39 TL\n Ayr ı ca dosyan ı z borçlusunun Bankam ı za borçlar ı /riskleri mevcut olup, Bankam ı z ı n rehin, hapis, takas ve mahsup haklar ı bulunmaktad ı r. Ayr ı ca, hesapta/hesaplarda\n bulunan tutarlar üzerinde muhtelif haciz/hacizler bulunmaktad ı r.');
  esit('Banka: bloke; takip borcu tutar sayılmaz, başka haciz ve rehin notta', [bloke.kod, bloke.sonuc, bloke.tutar, bloke.dayanak, bloke.notlar], ['A', 'BLOKE / HACİZ UYGULANDI', 0.39, 'blokeye alındığını', ['Yazıda başka haciz ya da banka rehni de anılıyor']]);
  esit('Banka: takyidatlardan sonra gelmek üzere haciz şerhi (harfler ayrık, tutar noktalı)', coz('C: 2030/1234 sayılı haciz bildiriminiz;\n Ö RNEK BOR Ç LU \'a ait\nÖRNEK Ş ubemizde bulunan 0215988 nolu hesapta 2.22 TL bulunmaktadır.\nMezkur mebla ğ lar ü zerinde daha ö nceden hacizler bulunmaktadır.\nS ö zkonusu takyidatlardan sonra gelmek ü zere mezkur mebla ğ lar ü zerine M ü d ü rl üğü n ü z adına haciz ş erhi konulmuştur.'), ['B', 2.22, 'adına haciz şerhi işlenmiştir']);

  esit('Banka: sırada işleme alınan haciz bloke sayılmaz ("sonra gelmek kaydıyla")', [
    coz(ilgi + 'İlgi yazınızda yer alan 12345678901 T.C. kimlik numaralı ÖRNEK BORÇLU \'nin Bankamız nezdindeki 123456 no\'lu hesabında 1.47 TL bulunmakta olup, diğer kamu kurumlarının hacizlerinden sonra gelmek kaydıyla sözkonusu bakiye üzerine hacziniz işleme alınmıştır.Ayrıca; bahsekonu hacziniz, haciz müzekkeresinin bankaya ulaştığı tarihteki mevcut durumla sınırlı olacağından'),
    coz(ilgi + 'ÖRNEK BORÇLU adına kayıtlı hesapta bulunan 100,00 TL üzerine, önceki hacizlerden sonra gelmek üzere hacziniz tatbik edilmiştir.')],
    [['B', 1.47, 'hacziniz işleme alınmıştır'], ['B', 100, 'sonra gelmek üzere: hacziniz tatbik edilmiştir']]);

  const halkBas ='Konusu : 15.02.2030 t arihli müzekkereniz hakkında,\n yapılan\nişlemler sayfa devamında belirtilmektedir. Borçlu/Borçlular adına başkaca hak ve alacak kaydına rastlanılamamıştır.\nBu nedenle; haciz ihbarnamenize/müzekkerenize süresinde itiraz ediyoruz.\n Kimlik Ad\nSoyad/Unvan\nHesap No Hesap Tür Bakiye Döviz Kod Bşk.Hcz/Tedb/İflas. Banka Rehni\n 12345678901 ÖRNEK\nBORÇLU\n987654321 ';
  esit('Banka tablosu (bakiye, başka haciz, rehin): 0 / bakiye var / bakiye var ve başka haciz var', [coz(halkBas + 'Vadesiz 0.0 TL Yok Yok\n Bilgilerinize sunarız,'), coz(halkBas + 'Vadesiz 150.75 TL Yok Yok\n Bilgilerinize sunarız,'), coz(halkBas + 'Vadesiz 150.75 TL Var Yok\n Bilgilerinize sunarız,').slice(0, 2)],
    [['C', null, 'tablo: 1 hesap, bakiye 0'], ['A', 150.75, 'tablo: bakiye 150,75'], ['B', 150.75]]);
  esit('Banka tablosu (bakiye ve işlenen haciz tutarı): rehin ve başka haciz varken işlenen haciz', coz('İlgi: 01.10.2030 tarihli 2030/1234 sayılı haciz yazınız.\n araştırma\n sonucunda yapılan işlemle r arka sayfada belirtilmektedir. Borçlu/Borçlular adına başkaca hak\n ve alacak kaydına rastlanılamamıştır.\n Ancak haczedilen h ak ve alacaklar üzerinde öncelikli olarak Bankamız rehin/alacak\n hakkı bulunduğundan, haciz şerhi Bankamız rehin/alac ak hakkından sonra gelmek üzere\n işlenmiştir.\n Döviz\n Kodu/Biri\n m\n Bakiye İşlenen\n Haciz\n Tutarı/No\n minal\n Başka\n Haciz/Ted\n bir/İflas\n Başka\n Haciz/Ted\n bir/İflas\n Adet\n Banka\n Rehni/Ala\n cağı\n 15 -\n ÖRNEK\n ŞUBESİ\n 123456789 5001 Ö RNEK\n BORÇLU\n 12345678901\n 700\n VADESİZ -\n SABİT\n FAİZLİ\n TRY 20,25 20,25 VAR 6 VAR\n'),
    ['B', 20.25, 'tablo: bakiye 20,25, işlenen haciz 20,25; başka haciz ya da banka rehni var']);
  const katilimBas = 'İlgi: 15/02/2030 tarih ve 2030/1234 sayılı haciz yazınız\n doğrudan\n Müdürlüğünüz adına haczedilen bir bakiye var ise tutarı vb . şeklindeki ayrıntıları da içerecek biçimde\n oluşturulan sonuçlar aşağıdaki tabloda açıklanmıştır .\n TCKN\n /VKN\n Takip\n Borçlusu\n Hesap No/\n Ek.no\n Hesap\n Türü\n Döviz\n Cinsi\n Bakiye\n /Adet\n Kur/\n Birim\n Fiyat\n Doğrudan\n Haczedilen\n Tutar/\n Adet\n Başka\n Haciz\n Banka\n Rehin\n Alacağı\n Ortak\n Hesap\n Maaş\n 12345678901 ÖRNEK BORÇLU ';
  const dipnot = '\n 1 \nBanka rehin alacağı “ VAR ” olarak belirtilen hesaplarda borçlu nun / borçluların Bankamıza da borç ve riskleri bulunduğundan , Bankamızın rehin , hapis ve takas mahsup haklarından sonra hüküm ifade etmek\n üzere hacziniz işlenmiştir .';
  esit('Katılım bankası tablosu: bakiye 0 / altın hesabı (başka haciz ve rehin var) / doğrudan haczedilen tutar', [
    coz(katilimBas + '3845154 - - 0.00 0.00 0.00 - - - - - Hayır' + dipnot),
    coz(katilimBas + '9876543 - 101 \nCari\n Hesap\n ALT\n (gr) \n0.06 6810.21 0.00 Var Var Yok Hayır' + dipnot),
    coz(katilimBas + '9876543 - 1 Cari Hesap TL 250.00 1.00 250.00 Yok Yok Hayır' + dipnot)],
    [['C', null, 'tablo: 1 hesap, bakiye 0'], ['B', 408.61, 'tablo: bakiye 408,61, doğrudan haczedilen 0; başka haciz ya da banka rehni var'], ['A', 250, 'tablo: doğrudan haczedilen 250,00, bakiye 250,00']]);
  esit('Katılım bankası tablosu: başlık hücreleri karışık çıksa da (satırlar yazının sonunda) okunur', coz('İlgi: 21/09/2030 tarih ve 2030/1234 sayılı haciz yazınız\n Saygılarımızla, ÖRNEK KATILIM BANKASI A.Ş.\n TCKN /VKN Takip Borçlusu Hesap No/ Hesap Türü Döviz Cinsi Bakiye /Adet Kur/ Birim Doğrudan Haczedilen Başka Haciz Banka Rehin Pos Ortak Hesap Maaş Kiralık Kasa Kayyum / Konkordato Vade Tarihi' + dipnot + '\n 2 / 2\n Ek.no Fiyat Tutar/ Adet (3) Alacağı\n 12345678901 ÖRNEK BORÇLU 9876543 - - 0.00 0.00 0.00 - - - - - - - -'), ['C', null, 'tablo: 1 hesap, bakiye 0']);
  const isBas = 'İlgi: 16.02.2030 tarihli 2030/1234 sayılı yazınız\n araştrma sonucunda Bankamızca yapılan işlem detaylarına aşağıda yer verilmiştr.\n * Banka rehin alacağı olarak belirtlen hesaplarda borçlu/borçluların Bankamıza da borç ve riskleri bulunduğundan, Bankamızın rehin, hapis ve takas mahsup haklarından sonra hüküm ifade etmek üzere hacziniz işlenmiştr.\n HBN NO TCKN / VKN / YKN ADI SOYADI / UNVANI ŞUBE KODU - HESAP NO HESAP/DÖVİZ/KIYMET TÜRÜ HESAPTA BULUNAN VE HACZEDİLEN TUTAR/ADET HESABA İŞLENEN HACİZ TUTARI/ ADEDİ GÖNDERİLEN TUTAR(TL) BAŞKA HACİZ(TL) BANKA REHİN ALACAĞI(TL) HACİZ SIRA NO MÜŞTEREK HESAP (E/H) İŞLEM AÇIKLAMASI İŞLEM TARİHİ\n IHCZ30-919490 12345678901 ÖRNEK BORÇLU 8301-1234567 VDSZ TL ';
  esit('İşlem tablosu (hesapta, işlenen, gönderilen, başka haciz, rehin, sıra): haciz / sırada haciz / gönderilen para', [
    coz(isBas + '1,78 1,78 0,00 0,00 0,00 1 H Haciz talebiniz yerine getrilmiştr. 16.02.2030'),
    coz(isBas + '1.250,00 1.250,00 0,00 300,00 0,00 2 H Haciz talebiniz yerine getrilmiştr. 16.02.2030'),
    coz(isBas + '1.250,00 1.250,00 1.250,00 0,00 0,00 1 H Tutar gönderilmiştr. 16.02.2030')],
    [['A', 1.78, 'tablo: işlenen haciz 1,78, hesapta 1,78'], ['B', 1250, 'tablo: işlenen haciz 1250,00, hesapta 1250,00; başka haciz ya da banka rehni var'], ['G', 1250, 'tablo: gönderilen tutar 1250,00, işlenen haciz 1250,00']]);
  const gonderildi = KH.bankaCoz('İlgi: 01.05.2030 tarihli 2030/1234 sayılı yazınız.\n İlgide kayıtlı talebiniz üzerine Müdürlüğünüze ait bulunan bloke çözülerek belirtil en hesaba aktarılmış olup, dekont bilgisi ekte gönderilmektedir.\n Hacziniz birinci sırada olup, borçlu hesabında başkaca haciz bulunmamaktadır.\n Dosya No 7000HCZ123456 Haciz Aktarma\n Alıcı Hesap No Alıcı Ad Soyad/Ünvan Gönderen Hesap No Borçlu Ad Soyad/Ünvan Muhasebe Fiş No Gönderilen Tutar Açıklama\n TR120001000000000000000001 ÖRNEK 1. İCRA DAİRESİ 1150 - 12345678 - 5001 ÖRNEK BORÇLU F12345 3.604,98 2030/1234 ESAS NO');
  esit('Banka: bloke çözülüp dosyaya para gönderilmiş (tutar dekont satırından)', [gonderildi.kod, gonderildi.sonuc, gonderildi.tutar, gonderildi.dayanak], ['G', 'TUTAR DOSYAYA GÖNDERİLDİ', 3604.98, 'bloke çözülerek']);
  esit('Banka: "bakiyeli hesabı ya da hak ve alacağı mevcut değildir", "doğmuş veya doğacak hak ve alacağının bulunmadığı"', [
    coz(ilgi + '12345678901 ÖRNEK BORÇLU \' ı n herhangi bir bakiyeli hesab ı ya da hak ve alaca ğı mevcut de ğ ildir. Bu nedenle haciz ihbarnamenize kanuni süre içinde itiraz etti ğ imizi')[0],
    coz(ilgi + 'kayıtlarımız tetkik edilmiş olup, b orçlu/b orçluların Bankamız nezdinde doğmuş veya doğacak herhangi b ir hak ve alacağının bulunmadığı tespit edilmiştir.')[0],
    coz(ilgi + 'adı geçen ÖRNEK BORÇLU adına ÖRNEK ŞUBESİ nezdinde 123456 TL numaralı 2561.56 TL bakiyeli hesabı tespit edilmiştir. Bu bakiye üzerinde yasal takyidat kayıtları mevcuttur. Hacziniz iş bu yasal takyidatlardan sonra gelmek üzere belirtilen bakiye üzerine kayıtlarımıza işlenmiştir.')],
    ['D', 'D', ['B', 2561.56, 'sonra gelmek üzere haciz işlenmiştir']]);
  /* Bazı PDF'lerde ğ, ı, İ, ş harfleri "?" çıkar; tablo satırında baştaki sıfır düşebilir (",63"); gümüş hesabı (XAG) */
  const bozukYap = function (m) { return m.replace(/[ğışĞİŞ]/g, '?'); };
  const bozukIs = KH.bankaCoz(bozukYap('İlgi: 10.04.2030 tarihli 2030/1234 sayılı yazınız\n KONU: Genel Müdürlüğümüze tebliğ edilen, yukarıda numarası belirtilen dosyanızdan gönderilen haciz ihbarnamesine / tezkeresine yasal süresi içinde verilen yanıt ve itirazımızdır.\n AÇIKLAMALAR : İlgide kayıtlı yazınızda / yazınız ekinde iletilen borçlu/borçlularla ilgili olarak, İİK 89. Maddesi gereğince yapılan araştırma sonucunda Bankamızca yapılan işlem detaylarına aşağıda yer verilmiştir.\n HBN NO TCKN / VKN / YKN ADI SOYADI / UNVANI ŞUBE KODU - HESAP NO HESAP/DÖVİZ/ KIYMET TÜRÜ HESAPTA BULUNAN VE HACZEDİLEN TUTAR/ADET HESABA İŞLENEN HACİZ TUTARI/ ADEDİ GÖNDERİLEN TUTAR(TL) BAŞKA HACİZ(TL) BANKA REHİN ALACAĞI(TL) HACİZ SIRA NO MÜŞTEREK HESAP (E/H) İŞLEM AÇIKLAMASI İŞLEM TARİHİ\n IHCZ30-919490 12345678901 ÖRNEK BORÇLU - - - - 0,00 0,00 0,00 0 Müşterimizin hesabında bakiye bulunmadığından haciz talebiniz yerine getirilmemiştir. 10.04.2030'));
  esit('Banka: harfleri "?" çıkan PDF yaklaşık eşleştirmeyle sınıflanır ve notta belirtilir', [bozukIs.kod, bozukIs.dayanak, bozukIs.notlar],
    ['C', 'bakiye bulunmadığından', ['PDF\'te ğ, ı, İ, ş harfleri okunamıyor; sonuç yaklaşık eşleştirmeyle bulundu']]);
  esit('Banka: harfleri "?" çıkan PDF\'te olumlu satır ve hak-alacak yok cümlesi', [
    coz(bozukYap(isBas + '1,78 1,78 0,00 0,00 0,00 1 H Haciz talebiniz yerine getirilmiştir. 16.02.2030 İşbu yazımız Bankamız kayıtlarına göre düzenlenmiş olup bilgilerinize sunulmuştur.')).slice(0, 2),
    coz(bozukYap(ilgi + 'Bankamız nezdinde yapılan araştırma sonucunda, dosyanız borçlusu/borçlularının herhangi bir hak ve alacağına rastlanılmamıştır. Bu nedenle haciz yazınıza kanuni süre içinde itiraz ettiğimizi ve haciz tatbik imkânının bulunmadığını arz ederiz.'))[0]],
    [['A', 1.78], 'D']);
  esit('Banka tablosu: baştaki sıfırı düşmüş tutar (",63") ve gümüş hesabı (XAG)', [
    coz('İlgi: 06.02.2030 tarihli 2030/1234 sayılı haciz yazınız.\n yapılan işlemler arka sayfada belirtilmektedir. Borçlu/Borçlular adına başkaca hak ve alacak kaydına rastlanılamamıştır. Ancak, borçlunun haczedilen hak ve alacağı üzerinde işlenen başkaca hacizler de bulunmaktadır.\n Döviz Kodu/Biri m Bakiye İşlenen Haciz Tutarı/No minal Başka Haciz/Ted bir/İflas Başka Haciz/Ted bir/İflas Adet Banka Rehni/Ala cağı\n 4000 - ÖRNEK ŞUBE 12345678 5005 ÖRNEK BORÇLU 12345678901 250 VADESİZ - SABİT FAİZLİ TRY 0,63 ,63 VAR 8 YOK'),
    (function () { const c = KH.bankaCoz(isBas.replace('VDSZ TL', 'DVZ XAG') + '20,00 20,00 0,00 13.239,36 0,00 7 H Haciz talebiniz yerine getrilmiştr. 12.02.2030'); return [c.kod, c.tutar, c.notlar]; })()],
    [['B', 0.63, 'tablo: bakiye 0,63, işlenen haciz 0,63; başka haciz ya da banka rehni var'], ['B', 20, ['Döviz ya da altın hesabı var; tutar TL olmayabilir']]]);
  esit('Banka: rehin haklarından sonra gelmek kaydıyla işlenen haciz', coz(ilgi + 'Borçlu ÖRNEK BORÇLU ’nın Bankamız nezdinde 5494073 nolu hesabı/hesapları olup, hesapta 17,50 TL bakiye olduğu tespit edilmiştir. Söz konusu borçlu Bankamız kredili müşterilerinden olup, Bankamıza karşı da doğmuş ve doğacak borçları bulunmaktadır. Bu nedenle, yukarıda bakiye üzerine, Bankamız rehin, takas ve mahsup haklarından sonra gelmek kaydıyla hacziniz şerhi işlenmiştir. Yukarıda belirtilenler dışında Borçlunun Bankamız nezdinde başkaca herhangi bir hakkı, malı veya alacağı yoktur.'), ['B', 17.5, 'sonra gelmek üzere haciz işlenmiştir']);
  const tebBas ='İlgi a : 15/02/2030 tarih, 2030/1234 sayılı yazınız ,\ndoğrudan haczedilen bir bakiye var ise tutarı aşağıdaki tabloda açıklanmıştır.\n Tckn No/VKN \nTakip\nBorçlusu \nŞube Adı Hesap No \nHesap\nTürü \nHesap Bakiyesi\nPara Cinsi\n/ Türü TL. Karşılığı\nÖnce\nGelen\nHaciz\nDoğrudan\nHaczedilen Tutar\nDoğrudan\nHaczedilen\nTutar Alanı\nCinsi/Türü\n12345678901 \nÖRNEK\nBORÇLU \n';
  esit('Önce gelen haciz sütunlu tablo: hesap yok / doğrudan haczedilen tutar / önce gelen haciz varken bakiye / bakiye 0', [
    coz(tebBas + 'YOK YOK - YOK - - - -\n AD SOYAD\n Yönetici'),
    coz(tebBas + 'ÖRNEK ŞUBESİ 123 VADESİZ 150,00 TL 150,00 YOK 150,00 TL\n AD SOYAD'),
    coz(tebBas + 'Örnek 1234567 Vadesiz TL/Özel cari hesap YT 0.26 TL 0.26 VAR 0.00 TL AD SOYAD Yönetici Saygılarımızla ,'),
    coz(tebBas + 'Örnek 1234567 Vadesiz TL/Özel cari hesap YT 0.00 TL 0.00 YOK 0.00 TL AD SOYAD Yönetici')],
    [['D', null, 'tablo: hesap yok'], ['A', 150, 'tablo: doğrudan haczedilen 150,00, bakiye 150,00'], ['B', 0.26, 'tablo: bakiye 0,26, doğrudan haczedilen 0; önce gelen haciz var'], ['C', null, 'tablo: 1 hesap, bakiye 0']]);
  esit('Banka: dipnottaki kalıp cümle ("hacziniz işlenmiştir") sonucu etkilemez; işlem açıklaması okunur', coz('İlgi: 15.02.2030 tarihli 2030/1234 sayılı yazınız\n araştrma sonucunda Bankamızca yapılan işlem detaylarına aşağıda yer verilmiştr.\n * Banka rehin alacağı olarak belirtlen hesaplarda borçlu/borçluların Bankamıza da borç ve riskleri bulunduğundan, Bankamızın rehin, hapis ve takas mahsup haklarından sonra hüküm ifade etmek üzere hacziniz işlenmiştr.\n HBN NO TCKN / VKN / YKN ADI SOYADI / UNVANI BANKA REHİN ALACAĞI(TL) HACİZ SIRA NO İŞLEM AÇIKLAMASI İŞLEM TARİHİ\n IHCZ30-919490 12345678901 ÖRNEK BORÇLU - - - - 0,00 0,00 0,00 0 H Müşterimizin hesabında bakiye bulunmadığından haciz\n talebiniz yerine getrilmemiştr. 17.02.2030'), ['C', null, 'bakiye bulunmadığından']);
  const bilinmeyen = KH.bankaCoz(ilgi + 'Sayın ilgili, yazınız incelenmek üzere ilgili birimimize iletilmiş olup değerlendirme sonucu ayrıca bildirilecektir. Saygılarımızla.');
  esit('Banka: bilinen kalıba uymayan yazı "elle bakın", çok kısa metin de', [bilinmeyen.kod, bilinmeyen.notlar, KH.bankaCoz('kısa').kod, /İLGİ: 15\/02\/2030/.test(KH.bankaAlinti(ilgi + 'ÖRNEK 12345678901 no')), /12345678901/.test(KH.bankaAlinti(ilgi + 'ÖRNEK 12345678901 no'))],
    ['E', ['Yazı bilinen kalıplara uymuyor'], 'E', true, false]);
  esit('Banka adı ve evrak türü', [KH.bankaAdi('Tebligat Yapılacak 3. Taraf AKBANK TÜRK ANONİM ŞİRKETİ'), KH.bankaAdi('Tebligat Yapılacak 3. Taraf TÜRKİYE HALK BANKASI ANONİM ŞİRKETİ GENEL MÜDÜRLÜĞ'), KH.bankaAdi('Tebligat Yapılacak 3. Taraf TÜRKİYE VAKIFLAR BANKASI TÜRK ANONİM ORTAKLIĞI'),
    KH.bankaEvrakMi({ tur: 'Bankadan Gelen Cevap Yazısı' }), KH.bankaEvrakMi({ tur: '89/1 Haciz İhbarnamesi Cevabı' }), KH.bankaEvrakMi({ tur: 'İcra Daireleri Banka Haciz Yazısı' })], ['AKBANK', 'TÜRKİYE HALK BANKASI', 'TÜRKİYE VAKIFLAR BANKASI', true, true, false]);

  /* Uçtan uca: cevap metni ek PDF'te, .eyp paketinde ya da ana evrakta; aynı bankanın eski cevabı okunmaz */
  const pdf = function (anahtar) { return new TextEncoder().encode('%PDF-' + anahtar); };
  const pdfMetinleri = {
    eskiA: ilgi + 'ÖRNEK BORÇLU \'a ait hak ve alacak bulunmamaktadır.',
    yeniA: 'C: 2030/1234 sayılı haciz bildiriminiz; ÖRNEK BORÇLU \'a ait ÖRNEK Şubemizde bulunan 0215988 nolu hesapta 2.22 TL bulunmaktadır. Mezkur meblağlar üzerinde daha önceden hacizler bulunmaktadır. Sözkonusu takyidatlardan sonra gelmek üzere mezkur meblağlar üzerine Müdürlüğünüz adına haciz şerhi konulmuştur.',
    gar: ilgi + 'kurumunuz adına haciz şerhiniz işlenerek Müdürlüğünüz adına blokeye alındığını, Kurumunuz adına alınan blokeler Hesap No Ürün Tipi Hesap Bakiyesi 499 - 6677456 VADESİZ 0,39 TL',
    zir: ilgi + 'araştırma sonucunda borçlu/borçlular adına hak ve alacak kaydına rastlanılamadığından haciz şerhiniz işlenememiştir.',
    kuv: katilimBas + '3845154 - - 0.00 0.00 0.00 - - - - - Hayır' + dipnot
  };
  Object.assign(belgeler, { pEskiA: pdf('eskiA'), pYeniA: pdf('yeniA'), pGar: pdf('gar'), pKuv: pdf('kuv'), zarf: new TextEncoder().encode('<html ><body>KEP İletisi ekte yer almaktadır.</body></html>'),
    eypZir: new Uint8Array(await KH.zipYaz([await KH.girdiYap('ana_evrak.pdf', pdf('zir'))]).arrayBuffer()) });
  const bEvrak = function (banka, tarih, id, ekler, tur) { return uyapEvrak({ tur: tur || 'Bankadan Gelen Cevap Yazısı', aciklama: 'Kurum Tarafından Gelen Dönüş Yazısı', tarih: tarih, gonderen: 'Tebligat Yapılacak 3. Taraf ' + banka, ekler: ekler }, id); };
  const zarfEk = [{ evrakId: 'zarf', ad: 'E-Posta Yazısı.html' }, { evrakId: 'zarf', ad: 'gelen_kep_gönderisi.eml' }];
  const bankaListesi = [
    bEvrak('AKBANK TÜRK ANONİM ŞİRKETİ', '20/02/2029', 'zarf', [{ evrakId: 'pEskiA', ad: '0999_1.pdf' }]),
    bEvrak('AKBANK TÜRK ANONİM ŞİRKETİ', '20/02/2030', 'zarf', [{ evrakId: 'pYeniA', ad: '0999_2.pdf' }, { evrakId: 'zarf', ad: '(1)_dosyaBilgileriV2.xml' }], '89/1 Haciz İhbarnamesi Cevabı'),
    bEvrak('TÜRKİYE GARANTİ BANKASI ANONİM ŞİRKETİ', '18/02/2030', 'zarf', [{ evrakId: 'pGar', ad: 'ABC.0.0_1_signed.pdf' }, { evrakId: 'zarf', ad: 'gelen_kep_gönderisi.eml' }]),
    bEvrak('TÜRKİYE CUMHURİYETİ ZİRAAT BANKASI ANONİM ŞİRKETİ', '17/02/2030', 'zarf', [{ evrakId: 'eypZir', ad: 'KEP -7000.eyp' }, { evrakId: 'zarf', ad: 'gelen_kep_gönderisi.eml' }]),
    bEvrak('KUVEYT TÜRK KATILIM BANKASI ANONİM ŞİRKETİ', '17/02/2030', 'pKuv', zarfEk),
    bEvrak('ÖRNEK BANK ANONİM ŞİRKETİ', '16/02/2030', 'zarf', zarfEk),
    uyapEvrak(E.talep, 'a')];
  const pdfOku = async function (b) { return pdfMetinleri[new TextDecoder().decode(b).replace('%PDF-', '')] || ''; };
  const tBanka = taklit(bankaListesi, { pdfMetni: pdfOku });
  const bSonuc = await KH.bankaSorgula(tBanka.bag, k0);
  esit('Banka sorgusu: okunmayan eski cevap notta belirtilir', bSonuc.cevaplar[0].notlar, ['Aynı bankanın 1 eski cevabı okunmadı (20.02.2029)']);
  esit('Banka sorgusu: her bankanın son cevabı; metin ek PDF, .eyp paketi ya da ana evraktan okunur', [bSonuc.toplam, bSonuc.cevaplar.map(function (c) { return c.banka + ' ' + c.tarih + ' ' + c.kod + (c.tutar ? ' ' + c.tutar : ''); })],
    [6, ['AKBANK 20.02.2030 B 2.22', 'TÜRKİYE GARANTİ BANKASI 18.02.2030 A 0.39', 'TÜRKİYE CUMHURİYETİ ZİRAAT BANKASI 17.02.2030 D', 'KUVEYT TÜRK KATILIM BANKASI 17.02.2030 C', 'ÖRNEK BANK 16.02.2030 F']]);
  esit('Banka sorgusu: cevap başına bir belge indirilir (okunamayan için yalnız ana evrak denenir)', tBanka.gunluk.filter(function (u) { return /view_document/.test(u); }).length, 5);
  esit('Banka özeti (ana sayfa hücresi)', KH.bankaOzeti(bSonuc), '5 cevap: bloke/haciz 1 (TÜRKİYE GARANTİ BANKASI 0,39 TL); haciz işlendi 1 (AKBANK 2,22 TL); bakiye yok 1; hesap yok 1; okunamadı 1 (ÖRNEK BANK)');
  const bSatir = KH.bankaSatirlari(k0, bSonuc);
  esit('Banka sayfası satırları: tutar sayı olarak, sonuç ve dayanak yazılı', [bSatir.length, bSatir[0].length, bSatir[1].slice(1, 8), bSatir[4][8]],
    [5, KH.BANKA_BASLIKLAR.length, ['2030/1234', 'TÜRKİYE GARANTİ BANKASI', '18.02.2030', 'Bankadan Gelen Cevap Yazısı', 'BLOKE / HACİZ UYGULANDI', 0.39, 'blokeye alındığını'], 'Yazının metni okunamadı (taranmış görüntü ya da tanınmayan biçim)']);
  const ikiSayfa = await KH.excelYaz([KH.satir(k0, null, bSonuc)], bSatir);
  const ikiBayt = new Uint8Array(await ikiSayfa.arrayBuffer());
  const s1x = await KH.excelHucreler(ikiBayt), s2x = await KH.excelHucreler(ikiBayt, 2);
  esit('Excel: banka özeti ana sayfada, cevaplar ikinci sayfada (tutar sayı hücresi)', [s1x[1].W, /^5 cevap: bloke\/haciz 1/.test(s1x[2].W), s1x[2].X, s2x[1].C, s2x[1].G, s2x[3].C, s2x[3].F, s2x[3].G, Object.keys(s2x).length],
    ['Banka Cevapları', true, 'Aşama sorgulanmadı', 'Banka', 'Tutar', 'TÜRKİYE GARANTİ BANKASI', 'BLOKE / HACİZ UYGULANDI', 0.39, 6]);
  let tekSayfaHata = '';
  try { await KH.excelHucreler(new Uint8Array(await (await KH.excelYaz([KH.satir(k0, null)])).arrayBuffer()), 2); } catch (h) { tekSayfaHata = h.message; }
  esit('Excel: banka sorgusu yoksa ikinci sayfa eklenmez', tekSayfaHata, 'Excel\'de 2. sayfa yok');
  const bYok = await KH.bankaSorgula(taklit([uyapEvrak(E.talep, 'a')], { pdfMetni: pdfOku }).bag, k0);
  esit('Banka sorgusu: dosyada banka cevabı yoksa', [bYok.durum, KH.bankaOzeti(bYok), KH.bankaSatirlari(k0, bYok)[0][5]], ['Dosyada banka cevabı yok', 'Dosyada banka cevabı yok', 'Dosyada banka cevabı yok']);
  /* Banka, cevabın yanına icra dairesinin kendi haciz yazısını da koymuşsa (pakette daha büyük PDF) o yazı atlanır, cevap okunur */
  pdfMetinleri.kendi = ' UYAP Bilişim Sistemindeki bu dokümana http://vatandas.uyap.gov.tr adresinden erişebilirsiniz.\n T.C. ÖRNEK 1. İCRA DAİRESİ 2030/1234 ESAS 10/04/2030\n BANKA HACİZ YAZISI\n 1. Banka Adı : ÖRNEK BANK ANONİM ŞİRKETİ\n Borçlunun hak ve alacaklarının haczine karar verilmiştir.';
  pdfMetinleri.tebCevap = tebBas + 'YOK YOK - YOK - - - -\n AD SOYAD\n Yönetici';
  belgeler.eypTeb = new Uint8Array(await KH.zipYaz([await KH.girdiYap('haciz_yazisi_uzun_adli_ek.pdf', pdf('kendi')), await KH.girdiYap('cevap.pdf', pdf('tebCevap'))]).arrayBuffer());
  const tTeb = taklit([bEvrak('TÜRK EKONOMİ BANKASI ANONİM ŞİRKETİ', '10/04/2030', 'zarf', [{ evrakId: 'eypTeb', ad: '33216446.eyp' }])], { pdfMetni: pdfOku });
  const bTeb = await KH.bankaSorgula(tTeb.bag, k0);
  esit('Banka sorgusu: paketteki icra dairesi yazısı atlanır, bankanın cevabı okunur', [KH.kendiYazimizMi(pdfMetinleri.kendi), KH.kendiYazimizMi(pdfMetinleri.tebCevap), bTeb.cevaplar[0].kod, bTeb.cevaplar[0].dayanak], [true, false, 'D', 'tablo: hesap yok']);
  const ihbarname = KH.bankaCoz('T.C. ÖRNEK 1. İCRA DAİRESİ 2030/1234 ESAS\n HACİZ İHBARNAMESİ (İİK 89/1)\n 5. Alacak tutarı ile faiz ve giderler : 76.065,60 TL\n Yukarıda adı yazılı borçlunun sizdeki 76.065,60 TL alacağı (malı) üzerine 21/09/2030 tarihinde haciz konulmuştur. Alacak tahsil edilinceye kadar bundan böyle borcu yalnız icra dairesine ait banka hesabına yatırmanız gerektiği, borçluya yapılan ödemenin geçerli olmayacağı ihtar olunur.');
  esit('Banka: cevaba eklenmiş ihbarname ("… alacağı üzerine haciz konulmuştur") olumlu cevap sayılmaz', [ihbarname.kod, ihbarname.tutar, ihbarname.notlar], ['E', null, ['Okunan belge icra dairesinin kendi yazısı; bankanın cevabı bulunamadı']]);
  esit('Banka: para birimi tutardan önce yazılmış hesap dökümü; üçüncü kişilerin "hak ve/veya alacağı bulunmadığı", "tespit edilememiştir" cümleleri', [
    coz('48337.2 TL BORÇ TUTARI : ÖRNEK BORÇLU (12345678901) BORÇLU ADI : ÖRNEK BORÇLU\'ın; Bankamız nezdinde, ÖRNEK Şubemiz nezdinde, 1234567 nolu, TÜRK LİRASI VADESİZ 45.87 ÖRNEK Şubemiz nezdinde, 7654321 nolu, TÜRK LİRASI KMH 12.56 bakiyeli hesaplarının bulunduğu tespit edilmiştir. Bankamızın rehin, hapis, takas ve mahsup haklarından sonra, hesap üzerinde bulunan ve yukarıda belirtilen diğer haciz/iflas/tedbir/el koyma şerhlerinden sonra ,gelmek kaydı ile hacziniz tatbik edilmiştir.'),
    coz('KONU : Müvekkil Şirket’e tebliğ edilen birinci haciz ihbarnamesine itiraz ve beyanlarımızın sunulmasından ibarettir. Takip borçlusu/borçluları hakkında gerekli araştırma yapılmış olup, borçlunun/ borçluların müvekkil şirket nezdinde herhangi bir hak ve alacağı tespit edilememiştir.')[0],
    coz('Konu : Haciz ihbarnamesine beyan ve itirazlarımızın arzıdır. Yapılan incelemeler neticesinde Şirket’in dosya borçlusu ÖRNEK BORÇLU ile ticari faaliyet ilişkisi olmayıp, Şirket nezdinden herhangi bir hak ve/veya alacağı bulunmadığı tespit edildiğinde n bu nedenle haciz ihbarnamesin e itiraz ederiz.')[0]],
    [['B', 45.87, 'sonra gelmek üzere: hacziniz tatbik edilmiştir'], 'D', 'D']);
  const tUcuncu = taklit([bEvrak('ORNEK@HS01.KEP.TR', '15/10/2030', 'pGar', zarfEk, '89/1 Haciz İhbarnamesi Cevabı')], { pdfMetni: pdfOku });
  esit('Banka sorgusu: banka olmayan üçüncü kişinin cevabı notta belirtilir', (await KH.bankaSorgula(tUcuncu.bag, k0)).cevaplar[0].notlar.indexOf('Gönderen banka görünmüyor (üçüncü kişinin cevabı)') >= 0, true);
  /* UYAP belge yerine "eş zamanlı sorgulama" uyarısı döndürürse belge yeniden istenir; düzelmezse sorgu durur, "okunamadı" yazılmaz */
  const tEs = taklit(bankaListesi, { pdfMetni: pdfOku, esZamanli: 2 });
  const bEs = await KH.bankaSorgula(tEs.bag, k0);
  esit('Banka sorgusu: "eş zamanlı sorgulama" uyarısında belge yeniden istenir', [bEs.cevaplar.map(function (c) { return c.kod; }).join(''), tEs.gunluk.filter(function (u) { return /view_document/.test(u); }).length], ['BADCF', 7]);
  let esHata = '';
  try { await KH.bankaSorgula(taklit(bankaListesi, { pdfMetni: pdfOku, esZamanli: 9 }).bag, k0); } catch (h) { esHata = h.kod; }
  esit('Banka sorgusu: uyarı sürerse durur (sonuç kaydedilmez)', esHata, 'BAGLANTI');
  const tHepsi = taklit(bankaListesi, { pdfMetni: pdfOku });
  const bHepsi = await KH.bankaSorgula(tHepsi.bag, k0, { sonCevap: false });
  esit('Banka sorgusu: istenirse aynı bankanın eski cevapları da okunur', bHepsi.cevaplar.map(function (c) { return c.banka.split(' ')[0] + ' ' + c.kod; }), ['AKBANK B', 'TÜRKİYE A', 'TÜRKİYE D', 'KUVEYT C', 'ÖRNEK F', 'AKBANK D']);

  /* ---------- Taranmış cevaplar (TIFF, resim, metinsiz PDF): okuyucunun yanıtı taklit edilir ---------- */
  const tiff = function (ad) { return new Uint8Array([0x49, 0x49, 0x2A, 0].concat(Array.from(new TextEncoder().encode(ad + '                              ')))); };
  const sayfaY = function (m, guven, sayilar) { return { metin: m, guven: guven, sayilar: sayilar || [] }; };
  const YOK = ilgi + 'ÖRNEK BORÇLU adına Bankamız kayıtlarında yapılan araştırmada hak ve alacak bulunmamaktadır.';
  const BLOKE = ilgi + 'ÖRNEK BORÇLU adına kayıtlı hesaptaki 1.250,40 TL Müdürlüğünüz adına blokeye alınmıştır.';
  const ocrYanit = {
    yok: [sayfaY(YOK, 91)], orta: [sayfaY(YOK, 70)], dusuk: [sayfaY(YOK, 41)], bos: [sayfaY('', 0)],
    bloke: [sayfaY(BLOKE, 90, [['1.250,40', 93], ['2030/1234', 90]])], kuskulu: [sayfaY(BLOKE, 90, [['1.250,40', 62]])],
    kendi: [sayfaY(pdfMetinleri.kendi, 92)], ikili: [sayfaY(pdfMetinleri.kendi, 92), sayfaY(YOK, 88)],
    tire: [sayfaY(YOK.replace('bulunmamaktadır', 'bulunma-\nmaktadır'), 90)],
    sifir: [sayfaY('Haciz bilgileri Bakiye Başka Haciz/Tedbir/İflas Banka Rehni bulunan hesaplar aşağıdadır ÖRNEK ŞUBE 0,00 TL YOK YOK ' + ilgi, 90, [['0,00', 55]])]
  };
  const ocrSayac = [];
  const ocrTaklit = async function (b) {
    const ad = new TextDecoder().decode(b.subarray(4)).trim().replace(/^-/, '');
    ocrSayac.push(ad);
    if (ad === 'bozuk') throw new Error('Tarama okuyucu yanıt vermedi');
    return { bicim: 'tiff', sayfaSayisi: 1, sayfalar: ocrYanit[ad] };
  };
  Object.keys(ocrYanit).concat('bozuk').forEach(function (a) { belgeler['t_' + a] = tiff(a); });
  const taramaSor = async function (ekler, ana, ayar, bAyar) {
    ocrSayac.length = 0;
    const t = taklit([bEvrak('ÖRNEK BANK ANONİM ŞİRKETİ', '16/02/2030', ana || 'zarf', ekler)], Object.assign({ pdfMetni: pdfOku, ocr: ocrTaklit }, ayar));
    const b = await KH.bankaSorgula(t.bag, k0, bAyar);
    return Object.assign({ okunan: ocrSayac.slice(), istek: t.gunluk.filter(function (u) { return /view_document/.test(u); }).length, hepsi: b }, b.cevaplar[0]);
  };
  const ek = function (id, ad) { return { evrakId: id, ad: ad }; };
  const tr1 = await taramaSor([ek('t_yok', 'cevap.tif')]);
  esit('Tarama: ekteki TIFF okunur ve sınıflandırılır; notta güven yazar', [tr1.kod, tr1.dayanak, tr1.notlar, tr1.okunan], ['D', 'hak ve alacak bulunmamaktadır', ['Taranmış evrak OCR ile okundu (güven %91); aslıyla karşılaştırın'], ['yok']]);
  const tr2 = await taramaSor([ek('t_bloke', 'cevap.TIFF')]), tr3 = await taramaSor([ek('t_kuskulu', 'cevap.tif')]);
  esit('Tarama: net okunan tutar yazılır, kuşkulu okunan yazılmaz', [tr2.kod, tr2.tutar, tr3.kod, tr3.tutar, tr3.notlar[0]], ['A', 1250.4, 'A', null, 'Tutar taramada net okunamadı, evraktan bakın']);
  const tr4 = await taramaSor([ek('t_orta', 'cevap.tif')]), tr5 = await taramaSor([ek('t_dusuk', 'cevap.tif')]), tr6 = await taramaSor([ek('t_bos', 'cevap.tif')]);
  esit('Tarama: orta güvende sonuç kesin yazılmaz, düşük güvende okunamadı denir', [tr4.kod, tr4.notlar[0], tr5.kod, tr5.notlar, tr6.kod, tr6.notlar],
    ['E', 'Olası sonuç: HESAP / HAK-ALACAK YOK (hak ve alacak bulunmamaktadır)', 'F', ['Evrak taranmış, yazısı OCR ile okunamadı (güven %41)'], 'F', ['Evrak taranmış, yazısı OCR ile okunamadı']]);
  const tr7 = await taramaSor([ek('t_kendi', 'a.tif'), ek('t_yok', 'b.tif')]), tr8 = await taramaSor([ek('t_ikili', 'a.tif')]), tr9 = await taramaSor([ek('t_kendi', 'a.tif')]);
  esit('Tarama: icra dairesinin kendi yazısı cevap sayılmaz; öteki belge ya da sayfa okunur', [tr7.kod, tr7.okunan, tr8.kod, tr8.guven, tr9.kod, tr9.notlar], ['D', ['kendi', 'yok'], 'D', 88, 'F', ['Taranmış belge icra dairesinin kendi yazısı; bankanın cevabı bulunamadı']]);
  esit('Tarama: satır sonunda bölünmüş sözcük birleştirilir', (await taramaSor([ek('t_tire', 'a.tif')])).kod, 'D');
  const tr10 = await taramaSor([ek('t_sifir', 'a.tif')]);
  esit('Tarama: tablodaki kuşkulu sıfır "bakiye yok" sayılmaz', [tr10.kod, /^Olası sonuç: HESAP VAR, BAKİYE YOK/.test(tr10.notlar[0])], ['E', true]);
  /* Metin katmanı olan belge varsa OCR çalışmaz; metinsiz PDF, ana evrakı TIFF olan ve paketinde TIFF bulunan cevap okunur */
  pdfMetinleri.yok = '';
  belgeler.pTarama = pdf('yok');
  belgeler.eypTif = new Uint8Array(await KH.zipYaz([await KH.girdiYap('cevap.tif', tiff('bloke')), await KH.girdiYap('ust.xml', '<a/>')]).arrayBuffer());
  const tr11 = await taramaSor([ek('t_yok', 'x.tif'), ek('pGar', 'cevap.pdf')]), tr12 = await taramaSor([ek('pTarama', 'cevap.pdf')], null, { ocr: async function () { return { sayfalar: ocrYanit.yok }; } });
  const tr13 = await taramaSor(zarfEk, 't_yok'), tr14 = await taramaSor([ek('eypTif', 'KEP.eyp')]);
  esit('Tarama: metinli PDF varken OCR çalışmaz; metinsiz PDF, TIFF ana evrak ve paketteki TIFF okunur', [tr11.kod, tr11.okunan, tr11.istek, tr12.kod, tr13.kod, tr14.kod, tr14.tutar], ['A', [], 1, 'D', 'D', 'A', 1250.4]);
  pdfMetinleri.kapak = "PTT KEPHS'den bir Elektronik Postanız var";
  belgeler.pKapak = pdf('kapak');
  const trK = await taramaSor(zarfEk, 'pKapak');
  esit('Tarama: KEP kapağı (kısa metinli PDF) tarama sayılmaz', [trK.kod, trK.okunan, trK.belgeYok], ['F', [], true]);
  /* Yazının metni bir şey söylemiyorsa (üst yazı) cevap ekteki taramada aranır */
  pdfMetinleri.ust = ilgi + 'Sayın ilgili, yazınıza ilişkin cevabımız ekte taranmış olarak sunulmuştur. Bilgilerinize arz ederiz. Saygılarımızla.';
  belgeler.pUst = pdf('ust');
  const tr15 = await taramaSor([ek('t_yok', 'ek.tif')], 'pUst'), tr16 = await taramaSor([ek('t_dusuk', 'ek.tif')], 'pUst');
  esit('Tarama: üst yazıdan sonuç çıkmazsa ekteki TIFF okunur; o da okunamazsa üst yazı "elle bakın" kalır', [tr15.kod, tr15.alinti === undefined, tr16.kod, tr16.notlar], ['D', true, 'E', ['Yazı bilinen kalıplara uymuyor']]);
  /* Okuyucu çalışmazsa dosya sonraki çalıştırmada yeniden denenir; okunmuş cevap kayıttan alınır */
  const tr17 = await taramaSor([ek('t_bozuk', 'a.tif')]);
  esit('Tarama: okuyucu çalışmazsa okunamadı yazılır ve dosya yeniden sorgulanacaklar arasında kalır', [tr17.kod, tr17.notlar, KH.taramaBekliyor(tr17.hepsi), KH.taramaBekliyor(tr5.hepsi), KH.taramaBekliyor(tr1.hepsi), KH.taramaBekliyor(null), KH.taramaBekliyor({ cevaplar: [{ kod: 'F' }] })],
    ['F', ['Evrak taranmış, okunamadı: Tarama okuyucu yanıt vermedi'], true, false, false, false, true]);
  const tr18 = await taramaSor([ek('t_yok', 'a.tif')], null, null, { onceki: tr2.hepsi }), tr19 = await taramaSor([ek('t_yok', 'a.tif')], null, null, { onceki: tr17.hepsi });
  esit('Tarama: yeniden sorguda okunmuş cevap kayıttan alınır, okunamayan yeniden indirilir', [tr18.kod, tr18.istek, tr19.kod, tr19.istek], ['A', 0, 'D', 2]);

  /* Gerçek okuma: tuvale yazılan uydurma cevap TIFF yapılır, ocr/ klasöründeki okuyucuya verilir (TIFF -> PNG -> OCR) */
  document.getElementById('ozet').textContent = 'Çalışıyor… (örnek TIFF okunuyor, ilk açılışta bir dakikayı bulabilir)';
  const tuval = document.createElement('canvas');
  tuval.width = 1654; tuval.height = 1100;
  const cz = tuval.getContext('2d');
  cz.fillStyle = '#fff'; cz.fillRect(0, 0, 1654, 1100); cz.fillStyle = '#000'; cz.font = '34px Arial, sans-serif';
  ['ÖRNEK BANK A.Ş.', '', 'T.C. ÖRNEKKÖY 1. İCRA DAİRESİ MÜDÜRLÜĞÜNE', '', 'İlgi : 15.02.2030 tarihli ve 2030/1234 sayılı haciz ihbarnameniz.', '', 'Borçlu ÖRNEK BORÇLU adına kayıtlı vadesiz hesapta bulunan', '1.250,40 TL Müdürlüğünüz adına blokeye alınmıştır.', '', 'Bilgilerinize arz ederiz.'].forEach(function (s, i) { cz.fillText(s, 150, 150 + i * 62); });
  const px = cz.getImageData(0, 0, 1654, 1100).data, tb = new Uint8Array(8 + 2 + 9 * 12 + 4 + 1654 * 1100), tiffDv = new DataView(tb.buffer), veriYeri = 8 + 2 + 9 * 12 + 4;
  tb.set([0x49, 0x49, 0x2A, 0]); tiffDv.setUint32(4, 8, true); tiffDv.setUint16(8, 9, true);
  /* genişlik, yükseklik, bit, sıkıştırma (yok), renk (0 siyah), şerit yeri, örnek sayısı, satır/şerit, şerit boyu */
  [[256, 1654], [257, 1100], [258, 8], [259, 1], [262, 1], [273, veriYeri], [277, 1], [278, 1100], [279, 1654 * 1100]].forEach(function (g, i) { const y = 10 + i * 12; tiffDv.setUint16(y, g[0], true); tiffDv.setUint16(y + 2, 4, true); tiffDv.setUint32(y + 4, 1, true); tiffDv.setUint32(y + 8, g[1], true); });
  for (let i = 0; i < 1654 * 1100; i++) tb[veriYeri + i] = px[i * 4];
  belgeler.gercekTiff = tb;
  const gt = await taramaSor([ek('gercekTiff', 'cevap.tif')], null, { ocr: undefined });
  esit('Gerçek okuma: TIFF PNG\'ye çevrilip OCR ile okunur, sonuç ve tutar çıkar', [gt.kod, gt.tutar, gt.guven >= 80], ['A', 1250.4, true]);
  if (window.KhOcr) window.KhOcr.kapat();

  const ol = document.getElementById('sonuc');
  let hata = 0;
  sonuc.forEach(function (s) {
    const li = document.createElement('li');
    li.className = s.ok ? 'ok' : 'hata';
    li.textContent = (s.ok ? '✓ ' : '✗ ') + s.ad + (s.ok ? '' : ': ' + JSON.stringify(s.a) + ' (beklenen ' + JSON.stringify(s.b) + ')');
    if (!s.ok) hata++;
    ol.appendChild(li);
  });
  document.getElementById('ozet').textContent = hata ? hata + ' test başarısız' : sonuc.length + ' testin hepsi geçti';
  document.getElementById('ozet').className = hata ? 'hata' : 'ok';
  window.__bitti = true;
})().catch(function (h) {
  document.getElementById('ozet').textContent = 'Testler çalışırken hata: ' + (h && h.message);
  document.getElementById('ozet').className = 'hata';
  window.__bitti = true;
});
