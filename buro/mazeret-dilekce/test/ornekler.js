/*
 * Mazeret Dilekçesi test örnekleri. Mahkeme, esas no, kişi ve şirket adlarının
 * hepsi uydurmadır.
 */
(function (kok) {
  'use strict';

  /* ---------------- Haftalık liste (.xlsx) ---------------- */

  function seri(gun, ay, yil, saat, dk) {
    return (Date.UTC(yil, ay - 1, gun) - Date.UTC(1899, 11, 30)) / 86400000 + ((saat || 0) * 60 + (dk || 0)) / 1440;
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /* Satır: [birim, no, tarih (sayı ya da metin), taraf, açıklama] */
  function haftalikSatirlar() {
    return [
      ['DURUŞMA LİSTESİ 11.03-15.03.2030'],
      ['Birim', 'Dosya No', 'Duruşma Tarihi', 'Taraflar', ''],
      ['İstanbul 4. Asliye Ticaret Mahkemesi', '2030/101', seri(12, 3, 2030, 9, 35), 'DYİ - Kadir Denemeoğlu', 'MAZERET - DENİZ'],
      ['İstanbul 2. Asliye Ticaret Mahkemesi', '2030/444', seri(12, 3, 2030, 9, 38), 'DYİ - Çelik Deneme Ltd.', 'KATILINACAK - KEMAL'],
      ['İstanbul 19. İş Mahkemesi', '2029/707', seri(12, 3, 2030, 10, 13), 'FBX - Kemal Sınar', 'MAZERET - DENİZ (VEKİLLİKTEN ÇEKİLDİK, TEBLİĞ İADE)'],
      ['İstanbul 33. İcra Ceza Mahkemesi', '2030/202', seri(12, 3, 2030, 10, 28), 'ÖRN - Selma Örneksoy, Test Kalıp Ltd.', 'MAZERET - DENİZ'],
      ['İstanbul Anadolu 71. Asliye Ceza Mahkemesi', '2030/444', seri(12, 3, 2030, 10, 50), 'Ayşe Deneme - Mert Sınamalı', 'Mazeret - Deniz'],
      ['İstanbul Anadolu 9. Asliye Hukuk Mahkemesi', '2030/515', seri(13, 3, 2030, 9, 0), 'DYİ - Örnek Bankası', 'MAZERET - DENİZ'],
      ['İstanbul 5. Asliye Hukuk Mahkemesi', '2030/55', '13.03.2030 11:00', 'XYZ - Deneme Kişi', 'MAZERET - KEMAL'],
      ['İstanbul 12. İcra Ceza Mahkemesi', '2030/616', seri(14, 3, 2030, 11, 23), 'ÖRN - Hasan Sınayan', 'MAZERET - DENİZ'],
      []
    ];
  }

  async function xlsx(satirlar) {
    const sst = [], sstNo = {};
    const harf = function (i) { return String.fromCharCode(65 + i); };
    let sayfa = '';
    satirlar.forEach(function (s, r) {
      sayfa += '<row r="' + (r + 1) + '">';
      s.forEach(function (v, c) {
        const ref = harf(c) + (r + 1);
        if (v === '' || v === null || v === undefined) return;
        if (typeof v === 'number') { sayfa += '<c r="' + ref + '" s="1"><v>' + v + '</v></c>'; return; }
        if (!(v in sstNo)) { sstNo[v] = sst.length; sst.push(v); }
        sayfa += '<c r="' + ref + '" t="s"><v>' + sstNo[v] + '</v></c>';
      });
      sayfa += '</row>';
    });
    const te = new TextEncoder();
    const dosyalar = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Liste" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
      ['xl/sharedStrings.xml', '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        sst.map(function (s) { return '<si><t xml:space="preserve">' + esc(s) + '</t></si>'; }).join('') + '</sst>'],
      ['xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + sayfa + '</sheetData></worksheet>']
    ].map(function (d) { return { ad: d[0], veri: te.encode(d[1]) }; });
    return kok.Zip.zip(dosyalar);
  }

  /* ---------------- İmza Pro gün listesi (PDF) ---------------- */

  const BASLIK = ['Birim Dosya', 'No', 'Dosya', 'Turu', 'Duruşma', 'Tarihi', 'Taraf Bilgisi İşlem Sonuç İzinli', 'Hakim',
    'Dosya', 'Görüntüle', 'Takvime', 'Ekle', 'Sık', 'Kullanılanlar', 'E-Duruşma', 'Talebi'];

  function gun1Satirlari() {
    return BASLIK.concat([
      'İstanbul 4.', 'Asliye', 'Ticaret', 'Mahkemesi', '2030/101 Hukuk', 'Dava', 'Dosyası', '12.03.2030', '09:35:00',
      'DENEME YOL İŞLETME ANONİM ŞİRKETİ -', 'DAVACI KADİR DENEMEOĞLU - DAVALI', 'Duruşma Günü', 'Verildi', '- 2030/101',
      'Görüntüle', 'Takvime', 'Ekle', 'Ekle Talep Gönder',

      'İstanbul 2.', 'Asliye', 'Ticaret', 'Mahkemesi', '2030/444 Hukuk', 'Dava', 'Dosyası', '12.03.2030', '09:38:00',
      'DENEME YOL İŞLETME ANONİM ŞİRKETİ - DAVACI ÇELİK', 'DENEME LİMİTED ŞİRKETİ - DAVALI', 'Duruşma Günü', 'Verildi', '- 2030/444',
      'Görüntüle', 'Takvime', 'Ekle', 'Ekle Talep Gönder',

      'İstanbul 33.', 'İcra Ceza', 'Mahkemesi', '2030/202 Ceza', 'Dava', 'Dosyası', '12.03.2030', '10:28:00',
      'SELMA ÖRNEKSOY - SANIK ÖRNEK ENERJİ', 'PERAKENDE SATIŞ ANONİM ŞİRKETİ -', 'ŞİKAYETÇİ TEST KALIP LİMİTED ŞİRKETİ -', 'SANIK',
      'Duruşma Günü', 'Verildi', '- 2030/202', 'Görüntüle', 'Takvime', 'Ekle', 'Ekle',

      'İstanbul', 'Anadolu', '71. Asliye', 'Ceza', 'Mahkemesi', '2030/444 Ceza', 'Dava', 'Dosyası', '12.03.2030', '10:50:00',
      'MERT TANIKOĞLU - TANIK MERT SINAMALI -', 'SANIK AYŞE DENEME - KATILAN', 'Duruşma Günü', 'Verildi', '- 2030/444',
      'Görüntüle', 'Takvime', 'Ekle', 'Ekle',
      'Sayfa 1 / 1 01.03.2030 10:00:00'
    ]);
  }
  function gun2Satirlari() {
    return BASLIK.concat([
      'İstanbul', 'Anadolu 9.', 'Asliye', 'Hukuk', 'Mahkemesi', '2030/515 Hukuk', 'Dava', 'Dosyası', '13.03.2030', '09:00:00',
      'ÖRNEK BANKASI ANONİM ŞİRKETİ - DAVACI', 'DENEME YOL İŞLETME ANONİM ŞİRKETİ -', 'DAVALI VERGİ DAİRESİ MÜDÜRLÜĞÜ - DAVALI',
      'Ön', 'İnceleme', 'Günü', 'Verildi', '- 2030/515', 'Görüntüle', 'Takvime', 'Ekle', 'Ekle Talep Gönder',
      'Sayfa 1 / 1 01.03.2030 10:01:00'
    ]);
  }

  async function zlib(metin) {
    const b = new Uint8Array(metin.length);
    for (let i = 0; i < metin.length; i++) b[i] = metin.charCodeAt(i) & 255;
    const akis = new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(akis).arrayBuffer());
  }
  function hex4(n) { return ('0000' + n.toString(16).toUpperCase()).slice(-4); }

  /* Her satır ayrı metin satırı; Türkçe karakterler Type0 yazı tipi ve ToUnicode ile */
  async function pdf(satirlar) {
    const harfler = [];
    satirlar.forEach(function (s) { for (const c of s) if (!/[0-9]/.test(c) && harfler.indexOf(c) < 0) harfler.push(c); });
    const cid = function (c) { return /[0-9]/.test(c) ? 0x100 + (+c) : harfler.indexOf(c) + 1; };
    let cmap = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
    cmap += '1 beginbfrange\n<0100> <0109> <0030>\nendbfrange\n';
    cmap += harfler.length + ' beginbfchar\n' + harfler.map(function (c, i) { return '<' + hex4(i + 1) + '> <' + hex4(c.charCodeAt(0)) + '>'; }).join('\n') + '\nendbfchar\nendcmap\nend\nend';
    let icerik = '';
    satirlar.forEach(function (s, i) {
      icerik += 'BT\n1 0 0 1 40 ' + (800 - i * 9) + ' Tm\n/F1 7 Tf\n[<' + Array.from(s).map(function (c) { return hex4(cid(c)); }).join('') + '>] TJ\nET\n';
    });
    const cmapZ = await zlib(cmap), icerikZ = await zlib(icerik);
    const parcalar = [];
    const ofs = [];
    let boy = 0;
    const ekle = function (s) {
      const b = typeof s === 'string' ? Uint8Array.from(s, function (c) { return c.charCodeAt(0) & 255; }) : s;
      parcalar.push(b); boy += b.length;
    };
    const nesne = function (n, s) { ofs[n] = boy; ekle(n + ' 0 obj\n' + s + '\nendobj\n'); };
    ekle('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n');
    nesne(1, '<</Type/Catalog/Pages 2 0 R>>');
    nesne(2, '<</Type/Pages/Count 1/Kids[3 0 R]>>');
    nesne(3, '<</Type/Page/Parent 2 0 R/Resources<</Font<</F1 4 0 R>>>>/MediaBox[0 0 595 842]/Contents 5 0 R>>');
    nesne(4, '<</Type/Font/Subtype/Type0/BaseFont/Deneme/Encoding/Identity-H/DescendantFonts[7 0 R]/ToUnicode 6 0 R>>');
    ofs[5] = boy; ekle('5 0 obj\n<</Filter/FlateDecode/Length ' + icerikZ.length + '>>\nstream\r\n'); ekle(icerikZ); ekle('\r\nendstream\nendobj\n');
    ofs[6] = boy; ekle('6 0 obj\n<</Filter/FlateDecode/Length ' + cmapZ.length + '>>\nstream\r\n'); ekle(cmapZ); ekle('\r\nendstream\nendobj\n');
    nesne(7, '<</Type/Font/Subtype/CIDFontType2/BaseFont/Deneme/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/DW 500>>');
    const xref = boy;
    let x = 'xref\n0 8\n0000000000 65535 f \n';
    for (let i = 1; i <= 7; i++) x += ('0000000000' + ofs[i]).slice(-10) + ' 00000 n \n';
    ekle(x + 'trailer\n<</Size 8/Root 1 0 R>>\nstartxref\n' + xref + '\n%%EOF\n');
    const o = new Uint8Array(boy);
    let i = 0;
    parcalar.forEach(function (p) { o.set(p, i); i += p.length; });
    return o;
  }

  function ayar() {
    return {
      vekil: 'Av. Deniz ÖRNEK',
      sorumlu: 'DENİZ',
      tarih: '05/03/2030',
      muvekkiller: [
        { kod: 'DYİ', ad: 'DENEME YOL İŞLETME ANONİM ŞİRKETİ', ara: 'DENEME YOL' },
        { kod: 'ÖRN', ad: 'ÖRNEK ENERJİ PERAKENDE SATIŞ ANONİM ŞİRKETİ', ara: 'ÖRNEK ENERJİ' }
      ]
    };
  }

  kok.Ornekler = {
    seri: seri, haftalikSatirlar: haftalikSatirlar, xlsx: xlsx,
    gun1Satirlari: gun1Satirlari, gun2Satirlari: gun2Satirlari, pdf: pdf, ayar: ayar
  };
})(typeof window !== 'undefined' ? window : globalThis);
