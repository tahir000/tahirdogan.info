/*
 * Mazeret Dilekçesi: haftalık duruşma listesinden mazeret dilekçeleri
 *
 * 1) Haftalık duruşma Excel'inde açıklamasında "MAZERET" geçen satırları bulur
 *    (istenirse yalnız belli bir kişiye yazılanları).
 * 2) İmza Pro / UYAP "Duruşma Sorgulama" ekranından PDF olarak alınan gün
 *    listelerini okur: tarafların tam unvanı ve sıfatı, işlem (duruşma, ön inceleme).
 * 3) Her dosya için UYAP Doküman Editörü'nde açılan bir .udf mazeret dilekçesi ve
 *    o günün listesini aynı klasöre koyar; hepsi tek zip olarak iner.
 *
 * Tarayıcıda çalışır; dosyalar hiçbir yere gönderilmez. Gerekenler: Zip (zip.js),
 * Udf (udf.js), PdfMetin (pdfmetin.js).
 */
(function (kok) {
  'use strict';

  /* ---------------- Yardımcılar ---------------- */

  function buyuk(s) { return String(s == null ? '' : s).toLocaleUpperCase('tr-TR'); }
  function sade(s) { return String(s == null ? '' : s).replace(/[\s\u00a0]+/g, ' ').trim(); }
  /* Karşılaştırma için: büyük harf, Türkçe harfler sadeleşir, noktalama boşluk olur */
  function katla(s) {
    return sade(buyuk(s).replace(/[İI]/g, 'I').replace(/Ş/g, 'S').replace(/Ğ/g, 'G').replace(/Ü/g, 'U')
      .replace(/Ö/g, 'O').replace(/Ç/g, 'C').replace(/Â/g, 'A').replace(/Î/g, 'I').replace(/Û/g, 'U')
      .replace(/[^A-Z0-9/ ]+/g, ' '));
  }
  /* "AYŞE ÖRNEKOĞLU" > "Ayşe Örnekoğlu" */
  function baslikHarf(s) {
    return sade(s).split(' ').map(function (k) {
      if (!k) return k;
      return k[0] + k.slice(1).replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr-TR');
    }).join(' ');
  }
  function iki(n) { return n < 10 ? '0' + n : String(n); }
  function bugun(d) { d = d || new Date(); return iki(d.getDate()) + '/' + iki(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function escXml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /* "15.12.2026 10:23:00", "15.12.2026 - 10:13", Date ya da Excel seri sayısı */
  function tarihCoz(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number' && isFinite(v) && v > 20000) {
      const ms = Math.round((v - 25569) * 86400000);
      const d = new Date(ms);
      return { gun: d.getUTCDate(), ay: d.getUTCMonth() + 1, yil: d.getUTCFullYear(), saat: d.getUTCHours(), dk: d.getUTCMinutes() };
    }
    if (v instanceof Date) return { gun: v.getDate(), ay: v.getMonth() + 1, yil: v.getFullYear(), saat: v.getHours(), dk: v.getMinutes() };
    const m = /(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:\D{0,6}?(\d{1,2})[:.](\d{2}))?/.exec(String(v));
    if (!m) return null;
    return { gun: +m[1], ay: +m[2], yil: +m[3], saat: m[4] ? +m[4] : null, dk: m[5] ? +m[5] : null };
  }
  function tarihYaz(t, ayrac) { return t ? iki(t.gun) + (ayrac || '.') + iki(t.ay) + (ayrac || '.') + t.yil : ''; }
  function saatYaz(t) { return t && t.saat != null ? iki(t.saat) + ':' + iki(t.dk) : ''; }

  /* "10:23" > "10:23'te", "10:40" > "10:40'ta", "09:00" > "09:00'da" */
  function saatEki(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
    if (!m) return hhmm || '';
    const h = +m[1], dk = +m[2];
    const birler = ['', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da'];
    const onlar = { 10: 'da', 20: 'de', 30: 'da', 40: 'ta', 50: 'de' };
    const saatler = ['da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da', 'da', 'de', 'de', 'te', 'te', 'te', 'da', 'de', 'de', 'da', 'de', 'de', 'de', 'te'];
    let ek;
    if (dk === 0) ek = saatler[h] || 'de';
    else if (dk % 10 === 0) ek = onlar[dk];
    else ek = birler[dk % 10];
    return hhmm + "'" + ek;
  }

  /* ---------------- Haftalık duruşma Excel'i ---------------- */

  /* İlk sayfanın satırları, hücre değerleri dizi olarak (başlıksız sütunlar da kalır) */
  function excelSatirlari(bayt) {
    const Z = kok.Zip;
    const z = Z.unzip(bayt instanceof Uint8Array ? bayt : new Uint8Array(bayt));
    const td = new TextDecoder('utf-8');
    const dosya = function (ad) { const b = z.al(ad); return b ? td.decode(b) : ''; };
    const unesc = function (s) {
      return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, function (m, n) { return String.fromCodePoint(+n); })
        .replace(/&#x([0-9a-f]+);/gi, function (m, n) { return String.fromCodePoint(parseInt(n, 16)); }).replace(/&amp;/g, '&');
    };
    const metin = function (x) { let o = ''; x.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, function (m, t) { o += t; return m; }); return unesc(o); };
    const sst = [];
    dosya('xl/sharedStrings.xml').replace(/<si>([\s\S]*?)<\/si>/g, function (m, x) { sst.push(metin(x)); return m; });
    const wb = dosya('xl/workbook.xml'), rels = dosya('xl/_rels/workbook.xml.rels');
    const rid = (/<sheet\b[^>]*r:id="([^"]+)"/.exec(wb) || [])[1];
    let hedef = '';
    if (rid) {
      const r = new RegExp('<Relationship\\b[^>]*Id="' + rid + '"[^>]*Target="([^"]+)"').exec(rels) ||
        new RegExp('<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="' + rid + '"').exec(rels);
      if (r) hedef = r[1].replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/');
    }
    if (!hedef || !z.al(hedef)) hedef = z.adlar.filter(function (a) { return /^xl\/worksheets\/sheet\d*\.xml$/.test(a); }).sort()[0];
    if (!hedef) throw new Error('Excel dosyasında sayfa bulunamadı.');
    const xml = dosya(hedef);
    const harfNo = function (ref) { const h = /^[A-Z]+/.exec(ref)[0]; let n = 0; for (const c of h) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
    const satirlar = [];
    xml.replace(/<row\b[^>]*>([\s\S]*?)<\/row>/g, function (m, ic) {
      const s = [];
      ic.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, function (m2, at, govde) {
        govde = govde || '';
        const ref = (/\br="([A-Z]+)\d+"/.exec(at) || [])[1];
        if (!ref) return m2;
        const t = (/\bt="(\w+)"/.exec(at) || [])[1];
        const vm = /<v>([\s\S]*?)<\/v>/.exec(govde);
        let v = '';
        if (t === 's') v = vm ? sst[+vm[1]] || '' : '';
        else if (t === 'inlineStr') v = metin(govde);
        else if (t === 'str' || t === 'e') v = vm ? unesc(vm[1]) : '';
        else if (t === 'b') v = vm ? vm[1] === '1' : '';
        else if (vm) { const n = parseFloat(vm[1]); v = isFinite(n) ? n : vm[1]; }
        s[harfNo(ref)] = v;
        return m2;
      });
      for (let i = 0; i < s.length; i++) if (s[i] === undefined) s[i] = '';
      satirlar.push(s);
      return m;
    });
    return satirlar;
  }

  /* Satırlardan duruşma kayıtları: { birim, no, tarih, saat, taraf, kod, karsi[], aciklama } */
  function haftalikListe(satirlar) {
    let bas = -1, sut = null;
    for (let i = 0; i < Math.min(satirlar.length, 15); i++) {
      const r = satirlar[i].map(function (x) { return katla(x); });
      const bul = function (re) { for (let k = 0; k < r.length; k++) if (re.test(r[k])) return k; return -1; };
      const birim = bul(/^(BIRIM|MAHKEME)/), no = bul(/DOSYA ?NO|ESAS/), tarih = bul(/TARIH/), taraf = bul(/TARAF/);
      if (no >= 0 && tarih >= 0) {
        bas = i;
        let aciklama = bul(/ACIKLAMA|NOT|DURUM|GOREV|ISLEM/);
        sut = { birim: birim, no: no, tarih: tarih, taraf: taraf, aciklama: aciklama };
        break;
      }
    }
    if (bas < 0) { bas = -1; sut = { birim: 0, no: 1, tarih: 2, taraf: 3, aciklama: 4 }; }
    const kayitlar = [];
    for (let i = bas + 1; i < satirlar.length; i++) {
      const r = satirlar[i];
      let aciklama = sut.aciklama >= 0 ? r[sut.aciklama] : '';
      if (sut.aciklama < 0) {
        /* Başlıksız açıklama sütunu: taraf sütunundan sonra gelen ilk dolu hücre */
        for (let k = Math.max(sut.taraf, sut.tarih, sut.no) + 1; k < r.length; k++) if (sade(r[k])) { aciklama = r[k]; break; }
      }
      const t = tarihCoz(r[sut.tarih]);
      const no = sade(r[sut.no]);
      if (!t && !no) continue;
      const taraf = sade(r[sut.taraf]);
      const tm = /^(.*?)\s*-\s*(.*)$/.exec(taraf);
      kayitlar.push({
        satir: i + 1,
        birim: sade(r[sut.birim]),
        no: no,
        tarih: tarihYaz(t), saat: saatYaz(t),
        taraf: taraf,
        kod: tm ? sade(tm[1]) : taraf,
        karsi: tm ? tm[2].split(/\s*,\s*/).map(sade).filter(Boolean) : [],
        aciklama: sade(aciklama)
      });
    }
    return kayitlar;
  }

  /* Açıklamada MAZERET geçen ve (verildiyse) sorumlulardan birinin adı geçen kayıtlar */
  function mazeretler(kayitlar, sorumlu) {
    const adlar = String(sorumlu || '').split(/[,;]/).map(katla).filter(Boolean);
    return kayitlar.filter(function (k) {
      const a = katla(k.aciklama);
      if (!/\bMAZERET/.test(a)) return false;
      if (!adlar.length) return true;
      return adlar.some(function (ad) { return new RegExp('(^|[^A-Z])' + ad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^A-Z])').test(a); });
    });
  }

  /* "MAZERET - TAHİR (İLK CELSE ...)" > { bas: 'MAZERET - TAHİR', not: 'İLK CELSE ...' } */
  function aciklamaBol(s) {
    s = sade(s);
    const i = s.indexOf('(');
    if (i < 0) return { bas: s.replace(/[.\s]+$/, ''), not: '' };
    return { bas: s.slice(0, i).replace(/[.\s]+$/, '').trim(), not: s.slice(i + 1).replace(/\)[.\s]*$/, '').trim() };
  }

  /* ---------------- İmza Pro / UYAP duruşma listesi (PDF) ---------------- */

  const SIFATLAR = ['SUÇTAN ZARAR GÖREN', "FER'İ MÜDAHİL", 'FERİ MÜDAHİL', 'İHBAR OLUNAN', 'KARŞI DAVACI', 'KARŞI DAVALI',
    'İTİRAZ EDEN', 'İSTİNAF EDEN', 'TEMYİZ EDEN', 'DAVA DIŞI', 'ŞİKAYETÇİ', 'ŞİKAYET OLUNAN', 'MÜŞTEKİ', 'KATILAN',
    'ŞÜPHELİ', 'MAĞDUR', 'DAVACI', 'DAVALI', 'SANIK', 'TANIK', 'MÜDAHİL', 'ALACAKLI', 'BORÇLU', 'BİLİRKİŞİ',
    'KAYYUM', 'VASİ', 'MİRASÇI', 'HASIM', 'TALEP EDEN', 'KARŞI TARAF'];
  const SIFAT_RE = SIFATLAR.map(function (s) { return s.replace(/[.*+?^${}()|[\]\\']/g, '\\$&').replace(/ /g, '\\s+'); }).join('|');
  const ILGISIZ = { TANIK: 1, 'BİLİRKİŞİ': 1 };

  /* "AD - SIFAT AD - SIFAT ..." > [{ ad, sifat }] ve sonda kalan metin */
  function taraflarCoz(s) {
    const re = new RegExp('([\\s\\S]*?)\\s+-\\s*(' + SIFAT_RE + ')(?=\\s|$)', 'gy');
    const l = [];
    let m, son = 0;
    while ((m = re.exec(s)) !== null) {
      const ad = sade(m[1]);
      if (!ad) break;
      l.push({ ad: ad, sifat: sade(m[2]) });
      son = re.lastIndex;
    }
    return { taraflar: l, kalan: s.slice(son) };
  }

  function islemCoz(kalan) {
    const t = sade(kalan);
    const m = /^(.*?)\s+(?:Günü\s+Verildi|Ertelendi|Verildi|Düştü|Karar|Bekleniyor|-\s|\d{4}\/)/.exec(t + ' -  ');
    return sade(m ? m[1] : t.split(' ').slice(0, 2).join(' '));
  }

  /*
   * Duruşma Sorgulama PDF'inden çıkan metni kayıtlara ayırır.
   * Döner: [{ birim, no, tur, tarih, saat, taraflar: [{ad, sifat}], islem }]
   */
  function listeCoz(metin) {
    const T = String(metin || '').replace(/\r\n?/g, '\n');
    const bas = /(\d{4}\/\d+)\s+((?:[A-Za-zÇĞİÖŞÜçğıöşü.]+\s+){0,4}?)(\d{2}\.\d{2}\.\d{4})\s+(\d{2}:\d{2})(?::\d{2})?\s+/g;
    const bulunan = [];
    let m;
    while ((m = bas.exec(T)) !== null) {
      if (!/Dosya|Dava|Talimat|Hukuk|Ceza|İcra|İdari|Vergi/i.test(m[2])) continue;
      bulunan.push({ m: m, bas: m.index, govdeBas: bas.lastIndex });
    }
    const kayitlar = [];
    for (let i = 0; i < bulunan.length; i++) {
      const b = bulunan[i];
      const sonraki = i + 1 < bulunan.length ? bulunan[i + 1].bas : T.length;
      let govde = T.slice(b.govdeBas, sonraki);
      /* Bu kaydın sonu: "- 2030/101 Görüntüle" ya da sonraki kaydın birimi */
      const kes = new RegExp('(?:^|\\s)-?\\s*' + b.m[1].replace('/', '\\/') + '\\s+Görüntüle').exec(govde);
      const kuyruk = kes ? govde.slice(kes.index) : '';
      if (kes) govde = govde.slice(0, kes.index);
      const tc = taraflarCoz(govde);
      /* Birim: önceki kaydın kuyruğundan (ya da sayfa başlığından) sonra kalan satırlar */
      const once = T.slice(i ? bulunan[i - 1].govdeBas : 0, b.bas);
      const birimHam = once.split(/(?:Görüntüle|Ekle|Gönder|Talebi|Hakim)\s*\n/).pop()
        .replace(/Sayfa\s+\d+\s*\/\s*\d+[^\n]*\n?/g, ' ');
      kayitlar.push({
        birim: sade(birimHam),
        no: b.m[1],
        tur: sade(b.m[2]),
        tarih: b.m[3],
        saat: b.m[4],
        taraflar: tc.taraflar,
        islem: islemCoz(tc.kalan + ' ' + kuyruk)
      });
    }
    return kayitlar;
  }

  async function listeOku(bayt) {
    const r = await kok.PdfMetin.metin(bayt);
    const kayitlar = listeCoz(r.metin);
    const tarihler = Array.from(new Set(kayitlar.map(function (k) { return k.tarih; })));
    return { kayitlar: kayitlar, tarihler: tarihler, sayfa: r.sayfaSayisi };
  }

  /* ---------------- Eşleştirme ---------------- */

  function birimBenzer(a, b) {
    const A = katla(a).replace(/\bMAHKEMESI\b/g, '').split(' ').filter(Boolean);
    const B = new Set(katla(b).replace(/\bMAHKEMESI\b/g, '').split(' ').filter(Boolean));
    if (!A.length || !B.size) return 0;
    let n = 0;
    A.forEach(function (x) { if (B.has(x)) n++; });
    return n / Math.max(A.length, B.size);
  }

  /* Haftalık listedeki kayda imza listesindeki karşılığını bulur */
  function eslestir(kayit, liste) {
    let en = null, enPuan = 0;
    (liste || []).forEach(function (l) {
      if (l.no !== kayit.no) return;
      let p = 1;
      if (l.tarih === kayit.tarih) p += 2;
      if (l.saat && l.saat === kayit.saat) p += 1;
      p += 3 * birimBenzer(kayit.birim, l.birim);
      if (p > enPuan) { enPuan = p; en = l; }
    });
    return enPuan >= 3 ? en : null;
  }

  /* Müvekkili taraflar arasında bulur: ayarlardaki unvan / arama metni ya da listedeki kısa ad */
  function muvekkilBul(kod, taraflar, muvekkiller) {
    const ayar = (muvekkiller || []).find(function (m) { return katla(m.kod) === katla(kod); });
    const anahtarlar = [];
    if (ayar) { if (ayar.ara) anahtarlar.push(ayar.ara); if (ayar.ad) anahtarlar.push(ayar.ad); }
    anahtarlar.push(kod);
    for (const a of anahtarlar) {
      const k = katla(a);
      if (k.length < 3) continue;
      const t = taraflar.find(function (x) { return ILGISIZ[x.sifat] !== 1 && katla(x.ad).indexOf(k) >= 0; });
      if (t) return { taraf: t, ayar: ayar };
    }
    return { taraf: null, ayar: ayar };
  }

  /* ---------------- Dilekçe ---------------- */

  const VARSAYILAN_GEREKCE = 'Yukarıda esas numarası belirtilen {TARIH} tarihinde, saat {SAAT} görülecek Sayın Mahkemeniz ' +
    '{DURUSMA}; aynı gün İstanbul Adliyelerinde bulunan ve ekte sunulan duruşma listesinde yer alan diğer duruşmalarımız ' +
    'ile acil ve süreli işlerimiz olması sebebiyle Sayın Mahkemeniz duruşmasına katılamayacağımızı bildiririz.';
  const VARSAYILAN_TALEP = 'İşbu belirtilen sebeplerle tarafımızın mazeretli sayılmasını vekaleten Sayın Mahkemenizden talep ederiz.';
  const CEKILME = 'Ayrıca belirtmek isteriz ki; tarafımızca Sayın Mahkemeniz dosyasına vekillikten çekilme dilekçesi sunulmuş olup, ' +
    'çekilme dilekçesinin tebliğe çıkarıldığı ancak iade döndüğü görülmüştür. Bu nedenle vekillikten çekilmemizin hukuki sonuç ' +
    'doğurduğu tarihe kadar müvekkilin haklarının korunması amacıyla işbu mazeret dilekçemizi sunma zorunluluğu doğmuştur.';
  const KONTROL = '[KONTROL]';

  function varsayilanAyarlar() {
    return { vekil: '', sorumlu: '', tarih: '', gerekce: VARSAYILAN_GEREKCE, talep: VARSAYILAN_TALEP, muvekkiller: [] };
  }

  function durusmaIfadesi(islem) {
    const k = katla(islem);
    if (/ON INCELEME/.test(k)) return 'ön inceleme duruşmasına';
    if (/KESIF/.test(k)) return 'keşif ve duruşmasına';
    return 'duruşmasına';
  }

  /* Mahkeme adı kısaltması: "İstanbul Anadolu 92. Asliye Ceza Mahkemesi" > "Anadolu 92. ACM" */
  function mahkemeKisa(birim) {
    let s = sade(birim).replace(/\s*Mahkemesi$/i, '').replace(/^İstanbul\s+/i, '');
    s = s.replace(/Asliye Ticaret/i, 'ATM').replace(/Asliye Hukuk/i, 'AHM').replace(/Asliye Ceza/i, 'ACM')
      .replace(/Ağır Ceza/i, 'AĞCM').replace(/Sulh Hukuk/i, 'SHM').replace(/Sulh Ceza/i, 'SCM');
    return s;
  }
  function kisaAd(kod) {
    const k = sade(kod);
    if (!k) return '';
    const kel = k.split(' ');
    if (kel.length >= 2 && !/^[A-ZÇĞİÖŞÜ0-9&.]{2,6}$/.test(kel[0])) {
      return baslikHarf(kel[0])[0] + '. ' + baslikHarf(kel[kel.length - 1]);
    }
    if (kel.length >= 2 && kel.join(' ').length > 14) return kel[0];
    return k;
  }
  function dosyaAdiTemiz(s) { return sade(String(s).replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ')).replace(/[. ]+$/, ''); }

  /*
   * Tek mazeret kaydı için dilekçe taslağı (arayüzde düzenlenebilir alanlar).
   * kayit: haftalikListe kaydı; liste: imza listelerinin kayıtları; ayar: ayarlar;
   * listeVar: o gün için imza listesi yüklendi mi
   */
  function taslak(kayit, liste, ayar, listeVar) {
    const uyarilar = [];
    const imza = eslestir(kayit, liste);
    const birim = imza && imza.birim ? imza.birim : kayit.birim;
    let muvSifat = '', muvAd = '', karsilar = [], vekil = ayar.vekil || '';
    const icraCeza = /İCRA CEZA/.test(buyuk(birim));
    if (imza) {
      const b = muvekkilBul(kayit.kod, imza.taraflar, ayar.muvekkiller);
      if (b.taraf) {
        muvSifat = b.taraf.sifat;
        muvAd = b.taraf.ad;
        imza.taraflar.forEach(function (t) {
          if (t === b.taraf || ILGISIZ[t.sifat] || t.sifat === b.taraf.sifat) return;
          karsilar.push({ sifat: t.sifat, ad: t.ad });
        });
      } else {
        uyarilar.push('Müvekkil (' + (kayit.kod || '?') + ') imza listesindeki taraflar arasında bulunamadı.');
      }
    } else if (listeVar) {
      uyarilar.push('Dosya o günün imza listesinde yok: başka bir avukatın üzerinde olabilir, vekil ve taraf bilgilerini kontrol edin.');
      if (vekil) vekil = vekil + ' ' + KONTROL;
    } else {
      uyarilar.push('Bu gün için imza listesi yüklenmedi: taraflar haftalık listedeki kısa adlardır.');
    }
    if (!muvAd) {
      const b = muvekkilBul(kayit.kod, [], ayar.muvekkiller);
      muvAd = b.ayar && b.ayar.ad ? b.ayar.ad : (kayit.kod ? buyuk(kayit.kod) : '') + (b.ayar ? '' : ' ' + KONTROL);
      muvAd = sade(muvAd);
      muvSifat = icraCeza ? 'ŞİKAYETÇİ' : KONTROL;
    }
    if (!karsilar.length) {
      const sifat = icraCeza ? 'SANIK' : KONTROL;
      karsilar = kayit.karsi.map(function (a) { return { sifat: sifat, ad: buyuk(a) }; });
      if (imza && !karsilar.length) uyarilar.push('Karşı taraf bulunamadı.');
    }
    if (!vekil) { vekil = KONTROL; uyarilar.push('Ayarlarda vekil adı yazılı değil.'); }
    const ac = aciklamaBol(kayit.aciklama);
    const ek = /VEKILLIKTEN CEKIL/.test(katla(ac.not)) ? CEKILME : '';
    return {
      kayit: kayit,
      imza: imza,
      dahil: true,
      mahkeme: buyuk(birim),
      no: kayit.no,
      tarih: imza ? imza.tarih : kayit.tarih,
      saat: imza ? imza.saat : kayit.saat,
      durusma: durusmaIfadesi(imza ? imza.islem : ''),
      muvSifat: muvSifat,
      muvAd: muvAd,
      karsilar: karsilar,
      vekil: vekil,
      ek: ek,
      not: ac.not,
      uyarilar: uyarilar,
      klasor: dosyaAdiTemiz((imza ? imza.tarih : kayit.tarih).slice(0, 5) + ' - ' + mahkemeKisa(birim) + ' ' +
        kayit.no.replace(/\//g, '-') + ' (' + kisaAd(kayit.kod) + ')')
    };
  }

  /* Dilekçe paragrafları: [{ hiza (1 orta, 2 sağ, 3 iki yana), parcalar: [{ m, kalin, alti }] }] */
  function paragraflar(t, ayar) {
    const P = [];
    const bos = function (h) { P.push({ hiza: h || 3, parcalar: [{ m: '', kalin: true }] }); };
    const satir = function (bas, deger, alti) { P.push({ hiza: 3, parcalar: [{ m: bas, kalin: true, alti: alti !== false }, { m: '\t\t: ' + deger, kalin: true }] }); };
    P.push({ hiza: 1, parcalar: [{ m: sade(t.mahkeme) + ' SAYIN HAKİMLİĞİNE', kalin: true }] });
    bos();
    satir('DOSYA NO', t.no + ' Esas');
    bos();
    satir(t.muvSifat || KONTROL, t.muvAd);
    bos();
    satir('VEKİLİ', t.vekil);
    /* Karşı taraflar sıfatlarına göre gruplanır */
    const gruplar = [];
    t.karsilar.forEach(function (k) {
      let g = gruplar.find(function (x) { return x.sifat === k.sifat; });
      if (!g) { g = { sifat: k.sifat, adlar: [] }; gruplar.push(g); }
      g.adlar.push(k.ad);
    });
    gruplar.forEach(function (g) {
      bos();
      if (g.adlar.length === 1) { satir(g.sifat, g.adlar[0]); return; }
      P.push({ hiza: 3, parcalar: [{ m: g.sifat, kalin: true, alti: true }, { m: '\t\t: 1- ' + g.adlar[0], kalin: true }] });
      for (let i = 1; i < g.adlar.length; i++) P.push({ hiza: 3, parcalar: [{ m: '\t\t  ' + (i + 1) + '- ' + g.adlar[i], kalin: true }] });
    });
    bos();
    P.push({ hiza: 3, parcalar: [{ m: 'KONU', kalin: true }, { m: '\t\t: Mazeret dilekçemizin sunulması hakkındadır. ' }] });
    bos();
    P.push({ hiza: 3, parcalar: [{ m: 'AÇIKLAMALAR', kalin: true, alti: true }, { m: ': ' }] });
    bos();
    const tarihMetni = (t.tarih || '').replace(/\./g, '/');
    const gerekce = sade(String(ayar.gerekce || VARSAYILAN_GEREKCE)
      .replace(/\{TARIH\}/g, tarihMetni).replace(/\{SAAT\}/g, saatEki(t.saat)).replace(/\{DURUSMA\}/g, t.durusma));
    const talep = sade(ayar.talep || VARSAYILAN_TALEP);
    const dilekceTarihi = sade(ayar.tarih) || bugun();
    const ekler = String(t.ek || '').split(/\n\s*\n/).map(sade).filter(Boolean);
    if (ekler.length) {
      P.push({ hiza: 3, parcalar: [{ m: gerekce + ' ' }] });
      ekler.forEach(function (e, i) {
        bos();
        if (i < ekler.length - 1) P.push({ hiza: 3, parcalar: [{ m: e + ' ' }] });
        else P.push({ hiza: 3, parcalar: [{ m: e + ' ' + talep + ' ' }, { m: dilekceTarihi, kalin: true }] });
      });
    } else {
      P.push({ hiza: 3, parcalar: [{ m: gerekce + ' ' + talep + ' ' }, { m: dilekceTarihi, kalin: true }] });
    }
    bos();
    bos(2);
    const sifat = sade(String(t.muvSifat || '').replace(KONTROL, '')) || KONTROL;
    P.push({ hiza: 2, parcalar: [{ m: sifat + ' VEKİLİ', kalin: true }] });
    P.push({ hiza: 2, parcalar: [{ m: t.vekil, kalin: true }] });
    bos();
    P.push({ hiza: 3, parcalar: [{ m: 'EK', kalin: true, alti: true }, { m: ': ' + tarihMetni + ' tarihli duruşma listesi' }] });
    return P;
  }

  /* Paragraflardan UYAP Doküman Editörü content.xml'i */
  function udfXml(P) {
    let metin = '';
    const el = [];
    P.forEach(function (p) {
      const parca = [];
      p.parcalar.forEach(function (x, i) {
        let m = String(x.m).replace(/\r?\n/g, ' ');
        if (i === p.parcalar.length - 1) m += '\n';
        if (!m.length) return;
        const at = (x.kalin ? ' bold="true"' : '') + (x.alti ? ' underline="true"' : '');
        parca.push('<content' + at + ' startOffset="' + metin.length + '" length="' + m.length + '" />');
        metin += m;
      });
      el.push('<paragraph Alignment="' + p.hiza + '">' + parca.join('') + '</paragraph>');
    });
    return '<?xml version="1.0" encoding="UTF-8" ?> \n\n<template format_id="1.8" >\n' +
      '<content><![CDATA[' + metin.replace(/\]\]>/g, ']]]]><![CDATA[>') + ']]></content>' +
      '<properties><pageFormat mediaSizeName="1" leftMargin="42.525000000000006" rightMargin="42.525000000000006" ' +
      'topMargin="42.525000000000006" bottomMargin="42.52500000000006" paperOrientation="1" headerFOffset="20.0" footerFOffset="20.0" /></properties>\n' +
      '<elements resolver="hvl-default" >\n' + el.join('') + '\n</elements>\n' +
      '<styles><style name="default" description="Geçerli" family="Dialog" size="12" bold="false" italic="false" foreground="-13421773" ' +
      'FONT_ATTRIBUTE_KEY="javax.swing.plaf.FontUIResource[family=Dialog,name=Dialog,style=plain,size=12]" />' +
      '<style name="hvl-default" family="Times New Roman" size="12" description="Gövde" /></styles>\n</template>';
  }

  function dilekceMetni(t, ayar) {
    return paragraflar(t, ayar).map(function (p) { return p.parcalar.map(function (x) { return x.m; }).join(''); }).join('\n');
  }

  /* ---------------- Toplu hazırlık ---------------- */

  /*
   * excelBayt: haftalık liste; pdfler: [{ ad, bayt }]; ayar: ayarlar
   * Döner: { taslaklar, gunler: { 'gg.aa.yyyy': { ad, bayt } }, listeler, uyarilar, toplam }
   */
  async function hazirla(excelBayt, pdfler, ayar) {
    ayar = Object.assign(varsayilanAyarlar(), ayar || {});
    const kayitlar = haftalikListe(excelSatirlari(excelBayt));
    const secilen = mazeretler(kayitlar, ayar.sorumlu);
    const uyarilar = [];
    const imzaKayitlari = [], gunler = {}, listeler = [];
    for (const p of pdfler || []) {
      let r;
      try { r = await listeOku(p.bayt); } catch (e) { uyarilar.push(p.ad + ': PDF okunamadı (' + e.message + ').'); continue; }
      if (!r.kayitlar.length) { uyarilar.push(p.ad + ': içinde duruşma kaydı bulunamadı. Duruşma Sorgulama ekranından PDF olarak alınmış liste mi?'); continue; }
      listeler.push({ ad: p.ad, tarihler: r.tarihler, adet: r.kayitlar.length });
      if (r.tarihler.length > 1) uyarilar.push(p.ad + ': birden fazla günü kapsıyor (' + r.tarihler.join(', ') + '); her gün için ayrı liste almanız önerilir.');
      r.kayitlar.forEach(function (k) { imzaKayitlari.push(k); });
      r.tarihler.forEach(function (tr) {
        if (gunler[tr]) uyarilar.push(tr + ' için birden fazla liste var; ' + p.ad + ' kullanıldı.');
        gunler[tr] = { ad: p.ad, bayt: p.bayt };
      });
    }
    const taslaklar = secilen.map(function (k) {
      const t = taslak(k, imzaKayitlari, ayar, !!gunler[k.tarih]);
      if (!gunler[t.tarih]) t.uyarilar.push(t.tarih + ' için imza listesi yok; klasöre liste konmayacak.');
      return t;
    });
    /* Aynı klasör adı iki kez çıkarsa ayırt edilir */
    const say = {};
    taslaklar.forEach(function (t) {
      say[t.klasor] = (say[t.klasor] || 0) + 1;
      if (say[t.klasor] > 1) t.klasor += ' (' + say[t.klasor] + ')';
    });
    return { kayitlar: kayitlar, taslaklar: taslaklar, gunler: gunler, listeler: listeler, uyarilar: uyarilar };
  }

  /* Seçili taslaklardan zip: her klasörde "Mazeret Dilekçesi.udf" ve "Duruşma Listesi.pdf" */
  async function paketle(sonuc, ayar) {
    ayar = Object.assign(varsayilanAyarlar(), ayar || {});
    const dosyalar = [], sorunlar = [];
    for (const t of sonuc.taslaklar) {
      if (!t.dahil) continue;
      const xml = udfXml(paragraflar(t, ayar));
      const d = kok.Udf.denetle(xml);
      if (d.length) sorunlar.push(t.klasor + ': ' + d.join(' '));
      dosyalar.push({ ad: t.klasor + '/Mazeret Dilekçesi.udf', veri: await kok.Udf.paketle(xml) });
      const g = sonuc.gunler[t.tarih];
      if (g) dosyalar.push({ ad: t.klasor + '/Duruşma Listesi.pdf', veri: g.bayt instanceof Uint8Array ? g.bayt : new Uint8Array(g.bayt) });
    }
    return { zip: await kok.Zip.zip(dosyalar), adet: dosyalar.length, sorunlar: sorunlar };
  }

  kok.Mazeret = {
    excelSatirlari: excelSatirlari, haftalikListe: haftalikListe, mazeretler: mazeretler, aciklamaBol: aciklamaBol,
    listeCoz: listeCoz, listeOku: listeOku, taraflarCoz: taraflarCoz, eslestir: eslestir, muvekkilBul: muvekkilBul,
    taslak: taslak, paragraflar: paragraflar, udfXml: udfXml, dilekceMetni: dilekceMetni, hazirla: hazirla, paketle: paketle,
    varsayilanAyarlar: varsayilanAyarlar, saatEki: saatEki, mahkemeKisa: mahkemeKisa, kisaAd: kisaAd, katla: katla,
    tarihCoz: tarihCoz, bugun: bugun, KONTROL: KONTROL, CEKILME: CEKILME
  };
})(typeof window !== 'undefined' ? window : globalThis);
