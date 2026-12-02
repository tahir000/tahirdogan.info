// Muhasebe için Excel listesi (.xlsx): belge başına bir satır, sayılar gerçek sayı, tarihler gerçek tarih,
// başlık sabit, süzgeçli, toplam satırı formüllü; ikinci sayfada KDV oranına göre özet.

import { zipYap } from './zip.js';
import { masrafTutari, masrafKdv, matrah, kdvDokumu, kismi, uyarilar, kontrolGerekli } from './fis.js';
import { guven, dogrulamalar } from './okuyucu.js';
import { kdvOzeti } from './ozet.js';

const xml = (s) => String(s)
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const sutunAdi = (i) => {
  let s = '';
  i += 1;
  while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
  return s;
};

/** gg.aa.yyyy -> Excel seri günü */
function excelTarih(t) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(t || '');
  if (!m) return null;
  const gun = Date.UTC(+m[3], +m[2] - 1, +m[1]);
  return Math.round((gun - Date.UTC(1899, 11, 30)) / 86400000);
}

// Hücre biçimleri (styles.xml'deki cellXfs sırası)
const S = { normal: 0, baslik: 1, para: 2, tarih: 3, paraKalin: 4, kalin: 5, sayi: 6 };

function hucre(r, c, deger, stil) {
  const ref = sutunAdi(c) + r;
  if (deger == null || deger === '') return stil ? `<c r="${ref}" s="${stil}"/>` : '';
  if (typeof deger === 'object' && deger.f) return `<c r="${ref}" s="${stil || 0}"><f>${xml(deger.f)}</f></c>`;
  if (typeof deger === 'number') return `<c r="${ref}"${stil ? ` s="${stil}"` : ''}><v>${deger}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${stil ? ` s="${stil}"` : ''}><is><t xml:space="preserve">${xml(deger)}</t></is></c>`;
}

function sayfaXml(satirlar, genislikler, { sabitBaslik = true, suzgec = null } = {}) {
  const cols = genislikler.map((g, i) => `<col min="${i + 1}" max="${i + 1}" width="${g}" customWidth="1"/>`).join('');
  const rows = satirlar.map((satir, ri) => {
    const r = ri + 1;
    return `<row r="${r}">${satir.map((h, ci) => hucre(r, ci, h.v, h.s)).join('')}</row>`;
  }).join('');
  const gorunum = sabitBaslik
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `${gorunum}<sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${rows}</sheetData>` +
    (suzgec ? `<autoFilter ref="${suzgec}"/>` : '') + '</worksheet>';
}

/** Kontrol sütununun yazısı. */
export function kontrolYazisi(f, bugun) {
  if (f.masrafDisi) return 'Masraf dışı';
  if (f.kontrolEdildi) return 'Elle kontrol edildi';
  if (!kontrolGerekli(f, bugun)) {
    const n = dogrulamalar(f).filter((d) => d.tutuyor).length;
    return guven(f) === 'yuksek' ? `Doğrulandı (${n} bağımsız kontrol)` : 'Doğrulandı';
  }
  return 'Kontrol edilmedi: ' + uyarilar(f, bugun).join('; ');
}

/**
 * satirlar: [{ no, fis, dosya }] (dosya: PDF dosya adı, varsa) -> .xlsx baytları
 */
export function excelYap(satirlar, { bugun } = {}) {
  const enc = new TextEncoder();
  const B = (v) => ({ v, s: S.baslik });
  const baslik = ['Sıra No', 'Belge Tarihi', 'Saat', 'Belge Türü', 'Belge No', 'Satıcı Unvanı', 'Vergi Dairesi', 'VKN/TCKN',
    'Açıklama', 'Kategori', 'Matrah', 'KDV Oranı (%)', 'KDV Tutarı', 'Toplam (KDV Dahil)', 'Belge Toplamı', 'Ödeme',
    'Dosya No', 'Birim', 'Durum', 'Kontrol', 'Not', 'PDF Dosyası'].map(B);
  const tablo = [baslik];
  for (const { no, fis: f, dosya } of satirlar) {
    const d = kdvDokumu(f);
    const oran = d.length === 1 ? d[0].oran : d.length > 1 ? 'çeşitli' : null;
    const aciklama = (f.kalemler || []).filter((k) => k.masraf).map((k) => k.ad).slice(0, 6).join(', ');
    const tarih = excelTarih(f.tarih);
    tablo.push([
      { v: no, s: S.sayi },
      tarih != null ? { v: tarih, s: S.tarih } : { v: f.tarih || '' },
      { v: f.saat || '' },
      { v: f.belgeTuru || '' },
      { v: f.belgeNo || '' },
      { v: f.firma || '' },
      { v: f.vergiDairesi || '' },
      { v: f.vkn || '' },
      { v: aciklama },
      { v: f.kategori || '' },
      { v: matrah(f) / 100, s: S.para },
      { v: oran },
      { v: masrafKdv(f) / 100, s: S.para },
      { v: masrafTutari(f) / 100, s: S.para },
      { v: f.toplam != null ? f.toplam / 100 : null, s: S.para },
      { v: f.odeme || '' },
      { v: f.dosyaNo || '' },
      { v: f.birim || '' },
      { v: f.masrafDisi ? 'Masraf dışı' : kismi(f) ? 'Kısmi' : 'Tamamı' },
      { v: kontrolYazisi(f, bugun) },
      { v: f.not || '' },
      { v: dosya || '' },
    ]);
  }
  const son = tablo.length;
  const topSatir = new Array(22).fill(null).map(() => ({ v: null }));
  topSatir[5] = { v: 'Toplam', s: S.kalin };
  for (const c of [10, 12, 13, 14]) topSatir[c] = { v: { f: `SUM(${sutunAdi(c)}2:${sutunAdi(c)}${son})` }, s: S.paraKalin };
  if (son > 1) tablo.push(topSatir);
  const belgeler = sayfaXml(tablo, [8, 12, 7, 15, 20, 44, 16, 13, 30, 20, 13, 13, 13, 16, 14, 9, 12, 36, 11, 40, 24, 46],
    { suzgec: `A1:V${son}` });

  const ozet = [[B('KDV Oranı'), B('Matrah'), B('KDV'), B('Toplam (KDV Dahil)')]];
  const kdvler = kdvOzeti(satirlar.map((x) => x.fis));
  for (const k of kdvler) {
    ozet.push([{ v: k.oran == null ? 'Oran okunamadı' : `%${k.oran}` }, { v: k.matrah / 100, s: S.para }, { v: k.kdv / 100, s: S.para }, { v: k.toplam / 100, s: S.para }]);
  }
  const n2 = ozet.length;
  ozet.push([{ v: 'Toplam', s: S.kalin }, { v: { f: `SUM(B2:B${n2})` }, s: S.paraKalin }, { v: { f: `SUM(C2:C${n2})` }, s: S.paraKalin }, { v: { f: `SUM(D2:D${n2})` }, s: S.paraKalin }]);
  const kdvSayfa = sayfaXml(ozet, [18, 16, 16, 20]);

  const stiller = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>' +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFF5F5F7"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FFD2D2D7"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="7">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  const dosyalar = [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '</Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="Belgeler" sheetId="1" r:id="rId1"/><sheet name="KDV Özeti" sheetId="2" r:id="rId2"/></sheets>' +
      `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">Belgeler!$A$1:$V$${son}</definedName></definedNames>` +
      '</workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>'],
    ['xl/styles.xml', stiller],
    ['xl/worksheets/sheet1.xml', belgeler],
    ['xl/worksheets/sheet2.xml', kdvSayfa],
  ];
  return zipYap(dosyalar.map(([ad, v]) => ({ ad, veri: enc.encode(v) })));
}
