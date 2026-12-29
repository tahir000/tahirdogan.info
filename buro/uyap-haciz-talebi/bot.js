/*
 * UYAP Haciz Talebi: site sürümü (yer imiyle yüklenir)
 *
 * Bu dosya elle düzenlenmez. "UYAP Haciz Talebi" tarayıcı eklentisinin dosyaları (Excel okuyucu ve yazıcı, İmza Pro
 * bağlantısı, motor, ekran) hiç değiştirilmeden tek dosyada birleştirilerek üretilir; gönderim kodu eklentidekiyle
 * aynıdır. Eklentiden farkı yalnız bu kabuktur:
 *   - Eklenti sayfaya kendiliğinden yerleşir; bu dosyayı yer imi yükler. Yüklenmesi hiçbir istek göndermez; gönderimi
 *     yalnız panelde "Başlat"a basan kullanıcı başlatır.
 *   - Liste ve gönderim kaydı eklentinin deposu yerine İmza Pro sayfasının tarayıcı veritabanında (IndexedDB) tutulur,
 *     tarayıcıdan dışarı gönderilmez. Kayıt okunamazsa araç açılmaz, yazılamazsa durur: neyin gittiği bilinmeden
 *     göndermek çifte talebe yol açabilir.
 *   - İmza Pro'nun ekranı, meşgul ve oturumsuz yanıtlarda isteği geçene kadar yineleyen bir fetch kullanır. Talep
 *     gönderen araç ona takılmasın diye istekler tarayıcının değiştirilmemiş fetch'iyle atılır.
 *   - Aynı sayfada eklenti zaten çalışıyorsa ikinci kopya açılmaz.
 *   - UYAP'ın kendi adresinde açılmaz: talebi imzalayan e-imza İmza Pro sunucusundadır. İmza Pro'ya benzemeyen sayfada
 *     sormadan açılmaz.
 */
(function () {
  'use strict';
  var kok = window, belge = document;
  var SURUM = "0.1.4";

  /* Yer imine yeniden tıklanırsa dosya ikinci kez çalışmaz, panel açılır */
  if (kok.UyapHacizTalebi) {
    if (typeof kok.UyapHacizTalebi.panel === 'function') kok.UyapHacizTalebi.panel();
    return;
  }

  /* Test sayfası ekranı açtırmaz; deneme sayfası kendini meta etiketiyle tanıtır (sahte portal) */
  var TEST = !!kok.__hacizTalebiTest;
  var DENEME = !!belge.querySelector('meta[name="haciz-talebi-deneme"]');
  var STIL = "/* UYAP Haciz Talebi paneli. Bütün kurallar .uht altında; portalın kendi görünümüne dokunmaz. Sorgu Aracı sağ altta, bu sol alttadır. */\n.uht-yuzen { position: fixed; left: 16px; bottom: 16px; z-index: 2147483000; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; max-width: calc(100vw - 32px); }\n.uht-yuzen.uht-kapali > .uht { display: none; }\n.uht-yuzen > .uht { width: 520px; max-width: 100%; max-height: calc(100vh - 90px); overflow: auto; box-shadow: 0 8px 30px rgba(20, 30, 50, .25); }\n.uht-ac { font: 600 14px/1 system-ui, -apple-system, \"Segoe UI\", Roboto, Arial, sans-serif; background: #8a2f1b; color: #fff; border: 0; border-radius: 22px; padding: 12px 18px; cursor: pointer; box-shadow: 0 4px 14px rgba(20, 30, 50, .3); }\n.uht-ac:focus-visible { outline: 3px solid #e6b3a6; outline-offset: 2px; }\n\n.uht { box-sizing: border-box; background: #fff; color: #1c2433; border: 1px solid #dce2ea; border-radius: 10px; padding: 16px 18px; font: 14px/1.5 system-ui, -apple-system, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif; text-align: left; }\n.uht *, .uht *::before, .uht *::after { box-sizing: border-box; }\n.uht [hidden] { display: none; }\n.uht h2 { font-size: 17px; margin: 0 0 8px; color: #1c2433; }\n.uht p { margin: 8px 0 0; }\n.uht-uyari { padding: 7px 10px; border-radius: 7px; font-size: 13.5px; background: #fdf2dc; color: #5d4200; }\n.uht-alan { display: flex; flex-direction: column; gap: 4px; margin-top: 12px; font-weight: 600; }\n.uht-alan input { font: inherit; font-weight: 400; }\n.uht-ayarlar { display: grid; gap: 8px; margin-top: 12px; }\n.uht-ayarlar label { display: flex; align-items: center; justify-content: space-between; gap: 10px; }\n.uht-ayarlar .uht-hiz { margin: 0; font-size: 13px; color: #5a6578; }\n.uht input[type=number] { font: inherit; width: 92px; padding: 5px 8px; border: 1px solid #c3ccd8; border-radius: 6px; background: #fff; color: #1c2433; }\n.uht-alt { position: sticky; bottom: -16px; margin: 14px -18px -16px; padding: 10px 18px 16px; background: #fff; border-top: 1px solid #edf0f4; }\n.uht-alt p { margin: 0 0 10px; }\n.uht-dugmeler { display: flex; gap: 8px; }\n.uht button { font: inherit; border-radius: 7px; border: 1px solid #c3ccd8; background: #fff; color: #1c2433; padding: 7px 10px; cursor: pointer; white-space: nowrap; }\n.uht-dugmeler button:last-child { margin-left: auto; }\n.uht button:hover:not(:disabled) { border-color: #8a2f1b; }\n.uht button.uht-ana { background: #8a2f1b; border-color: #8a2f1b; color: #fff; font-weight: 600; }\n.uht button:disabled { opacity: .45; cursor: default; }\n.uht button:focus-visible, .uht input:focus-visible { outline: 3px solid #e6b3a6; outline-offset: 1px; }\n.uht-cubuk { height: 8px; border-radius: 4px; background: #f3e9e6; margin-top: 14px; overflow: hidden; }\n.uht-cubuk-ic { height: 100%; width: 0; background: #1d7246; transition: width .2s; }\n.uht-sayilar { font-size: 13.5px; color: #5a6578; font-variant-numeric: tabular-nums; }\n.uht-durum:empty { display: none; }\n.uht-neden { font-weight: 600; font-variant-numeric: tabular-nums; }\n.uht-dikkat { color: #7a5200; }\n.uht-hata { color: #b3261e; }\n.uht-tablo { overflow-x: auto; margin-top: 10px; }\n.uht table { border-collapse: collapse; width: 100%; font-size: 13px; }\n.uht th, .uht td { text-align: left; padding: 5px 8px; border: 0; border-bottom: 1px solid #edf0f4; vertical-align: top; color: #1c2433; }\n.uht th { background: #f7f9fc; font-weight: 600; }\n";

  function bildir(metin) {
    try {
      var eski = belge.getElementById('uht-site-bildirim');
      if (eski) eski.remove();
      var k = belge.createElement('div');
      k.id = 'uht-site-bildirim';
      k.setAttribute('role', 'status');
      k.title = 'Kapatmak için tıklayın';
      k.textContent = metin;
      k.style.cssText = 'position:fixed;left:16px;top:16px;z-index:2147483001;max-width:420px;padding:12px 16px;border-radius:10px;background:#1c2433;color:#fff;font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;box-shadow:0 8px 30px rgba(20,30,50,.35);cursor:pointer';
      k.addEventListener('click', function () { k.remove(); });
      (belge.body || belge.documentElement).appendChild(k);
      kok.setTimeout(function () { k.remove(); }, 20000);
    } catch (e) { /* bildirim gösterilemezse sessiz kalır */ }
  }

  /* Sol alttaki kutu kapalıysa açar. Panel henüz kurulmadıysa false döner. */
  function paneliAc() {
    var kutu = belge.querySelector('.uht-yuzen');
    if (!kutu) return false;
    if (kutu.classList.contains('uht-kapali')) { var dugme = kutu.querySelector('.uht-ac'); if (dugme) dugme.click(); }
    return true;
  }
  /* Ekran, gönderim kaydı okunduktan sonra kurulur; kurulana kadar kısa aralıkla bakılır */
  function panel() {
    if (paneliAc()) return;
    var sayac = 0;
    var zamanlayici = kok.setInterval(function () { if (paneliAc() || ++sayac >= 100) kok.clearInterval(zamanlayici); }, 100);
  }

  /*
   * Eklenti sayfaya açılışta yerleşir. Paneli buradaysa site sürümü kurulmaz: iki kopyanın gönderim kaydı ayrıdır ve
   * UYAP aynı hesapla iki işi birden kabul etmez.
   */
  if (!TEST && belge.querySelector('.uht-yuzen')) {
    paneliAc();
    bildir('Bu tarayıcıda UYAP Haciz Talebi eklentisi kurulu ve bu sayfada çalışıyor. Site sürümü ayrıca yüklenmedi; eklentinin paneli açıldı.');
    kok.UyapHacizTalebi = { surum: SURUM, eklenti: true, panel: paneliAc };
    return;
  }

  /* Sayfa (ya da aynı kökenli çerçeveleri) kendi adresi altında UYAP isteği atmış mı */
  function uyapIstegiVar() {
    var pencereler = [kok];
    belge.querySelectorAll('iframe').forEach(function (f) {
      try { if (f.contentWindow && f.contentWindow.performance) pencereler.push(f.contentWindow); } catch (e) { /* başka kökenli çerçeve */ }
    });
    var bas = kok.location.origin + '/';
    return pencereler.some(function (p) {
      try {
        return p.performance.getEntriesByType('resource').some(function (g) {
          var ad = String(g.name);
          return ad.indexOf(bas) === 0 && /^https?:\/\/[^\/]+\/(?:[^\/?#]+\/)*[A-Za-z0-9_]+\.(?:ajx|uyap)(?:[?#]|$)/.test(ad);
        });
      } catch (e) { return false; }
    });
  }
  /* 'uyap': UYAP'ın kendi adresi, 'imzapro': UYAP isteği taşıyan başka adres, 'bilinmiyor': UYAP isteği görülmeyen sayfa */
  function yer(ad, istekVar) { return /(^|\.)uyap\.gov\.tr$/i.test(ad) ? 'uyap' : istekVar ? 'imzapro' : 'bilinmiyor'; }

  if (!TEST && !DENEME) {
    var neresi = yer(String(kok.location.hostname || ''), uyapIstegiVar());
    if (neresi === 'uyap') {
      bildir('Haciz Talebi aracı yalnız İmza Pro\'da çalışır: talebi imzalayan e-imza İmza Pro sunucusundadır. İmza Pro\'dan girip yer imine orada tıklayın.');
      return;
    }
    /* Araç listedeki bilgileri açık sayfanın adresine gönderir; yer imine yanlış sitede tıklanırsa bilgi o siteye gider */
    if (neresi === 'bilinmiyor' && !kok.confirm('UYAP Haciz Talebi\n\nBu sayfada (' + kok.location.host + ') UYAP Avukat Portal isteği görülmedi. ' +
      'Araç burada çalıştırılırsa listedeki icra dairesi, dosya numarası ve borçlu adları bu adrese gönderilir.\n\n' +
      'Burası büronun İmza Pro adresiyse ve UYAP Avukat ana sayfası açıksa Tamam\'a, değilse İptal\'e basın.')) return;
  }

  /*
   * Tarayıcının kendi fetch'i. Sayfa fetch'i değiştirmişse (İmza Pro değiştiriyor: "Eş zamanlı işlem hatası, istek tekrar
   * gönderiliyor") boş ve görünmez bir çerçevenin dokunulmamış fetch'i kullanılır. Bulunamazsa null döner, araç açılmaz.
   */
  function yerliMi(f) { return typeof f === 'function' && /^function fetch\(\)\s*\{\s*\[native code\]\s*\}$/.test(Function.prototype.toString.call(f)); }
  function temizFetch() {
    if (yerliMi(kok.fetch)) return kok.fetch.bind(kok);
    var c = belge.createElement('iframe');
    c.id = 'uht-site-cerceve';
    c.tabIndex = -1;
    c.setAttribute('aria-hidden', 'true');
    c.style.display = 'none';
    (belge.body || belge.documentElement).appendChild(c);
    if (!c.contentWindow || !yerliMi(c.contentWindow.fetch)) { c.remove(); return null; }
    return function (url, secenek) {
      if (!c.contentWindow) return Promise.reject(new Error('Bağlantı çerçevesi sayfadan kaldırılmış'));
      return c.contentWindow.fetch(new URL(url, kok.location.href).href, Object.assign({ referrer: kok.location.href }, secenek));
    };
  }

  /*
   * Ekran kodu eklentinin deposunu (chrome.storage.local) arar; aynı arayüzü tarayıcı veritabanıyla veren küçük
   * karşılığı budur. Hatayı yutmaz: okunamayan ya da yazılamayan kayıt, aracı durdurmalıdır.
   */
  function depoYap() {
    var VT = 'uyapHacizTalebi', KASA = 'kayit';
    function ac() {
      return new Promise(function (coz, red) {
        if (!kok.indexedDB) { red(new Error('tarayıcı veritabanı kapalı')); return; }
        var istek = kok.indexedDB.open(VT, 1);
        istek.onupgradeneeded = function () { istek.result.createObjectStore(KASA); };
        istek.onsuccess = function () { coz(istek.result); };
        istek.onerror = function () { red(istek.error || new Error('veritabanı açılamadı')); };
        istek.onblocked = function () { red(new Error('veritabanı başka bir sekmede kilitli')); };
      });
    }
    async function islem(kip, is) {
      var vt = await ac();
      try {
        return await new Promise(function (coz, red) {
          var t = vt.transaction(KASA, kip, { durability: 'strict' }), r = is(t.objectStore(KASA));
          t.oncomplete = function () { coz(r ? r.result : undefined); };
          t.onerror = t.onabort = function () { red(t.error || new Error('kayıt işlemi tamamlanamadı')); };
        });
      } finally { vt.close(); }
    }
    return {
      /* chrome.storage.local.get(k) gibi: { [k]: değer } ya da kayıt yoksa {} */
      get: async function (k) {
        try {
          var m = await islem('readonly', function (s) { return s.get(k); }), o = {};
          if (m !== undefined) o[k] = JSON.parse(m);
          return o;
        } catch (e) {
          if (!TEST) bildir('Haciz Talebi: gönderim kaydı okunamadı (' + (e && e.message ? e.message : 'bilinmeyen hata') + '). Kayıt okunmadan talep gönderilmez. Sayfayı yenileyip yer imine yeniden tıklayın.');
          throw e;
        }
      },
      /* chrome.storage.local.set({ k: değer }) gibi. Değer JSON metni olarak saklanır. */
      set: function (o) { return islem('readwrite', function (s) { Object.keys(o).forEach(function (k) { s.put(JSON.stringify(o[k]), k); }); }); }
    };
  }

  /* Eklentinin dosyaları aşağıda bu iki adı kullanır: sayfanınkiler yerine buradakileri görürler */
  var fetch = temizFetch();
  var chrome = { storage: { local: depoYap() }, runtime: { getManifest: function () { return { version: SURUM }; } } };
  if (!fetch) { bildir('Haciz Talebi açılmadı: tarayıcının kendi bağlantı işlevi bulunamadı. Aracı güncel Chrome\'da açın.'); return; }

  function stilEkle() {
    if (belge.getElementById('uht-site-stil')) return;
    var st = belge.createElement('style');
    st.id = 'uht-site-stil';
    st.textContent = STIL;
    (belge.head || belge.documentElement).appendChild(st);
  }

  
  /* ===== okuyucu.js (eklenti 0.1.4, değiştirilmeden) ===== */
/*
 * Excel Birleştirme: Excel okuyucu
 *
 * .xlsx / .xlsm (zip içinde XML), Excel 2003 XML, HTML tablolu .xls ve CSV
 * dosyalarını tarayıcıda okur. Dış kütüphane kullanmaz; dosya içeriği
 * hiçbir sunucuya gönderilmez.
 *
 * Dönen değer: [{ ad: 'Sayfa adı', satirlar: [[hücre, ...], ...] }]
 * Hücreler: metin, sayı, Date (tarih), true/false ya da null.
 */
(function (kok) {
  'use strict';

  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const SS_NS = 'urn:schemas-microsoft-com:office:spreadsheet';

  async function oku(tampon, dosyaAdi) {
    const b = tampon instanceof Uint8Array ? tampon : new Uint8Array(tampon);
    const ad = dosyaAdi || 'Dosya';
    if (b.length >= 4 && b[0] === 0x50 && b[1] === 0x4B && b[2] === 0x03 && b[3] === 0x04) return xlsxOku(b);
    if (b.length >= 4 && b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) {
      throw new Error('"' + ad + '" eski Excel 97-2003 (.xls) biçiminde. Dosyayı Excel\'de açıp "Farklı Kaydet > Excel Çalışma Kitabı (.xlsx)" ile kaydedin ve yeniden yükleyin.');
    }
    const metin = metneCevir(b);
    if (!metin.trim()) return [];
    if (metin.indexOf(SS_NS) !== -1) return xml2003Oku(metin);
    if (/^\s*</.test(metin) && /<table[\s>]/i.test(metin)) return htmlOku(metin);
    return [{ ad: ad.replace(/\.[^.]+$/, '') || 'Sayfa1', satirlar: csvOku(metin) }];
  }

  /* ---------------- Metin dosyaları ---------------- */

  function metneCevir(b) {
    if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
    if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b.subarray(2));
    let metin;
    try {
      metin = new TextDecoder('utf-8', { fatal: true }).decode(b);
    } catch (e) {
      metin = new TextDecoder('windows-1254').decode(b);
    }
    if (metin.charCodeAt(0) === 0xFEFF) metin = metin.slice(1);
    return metin;
  }

  function csvOku(metin) {
    const ilk = metin.split(/\r\n|\n|\r/).slice(0, 10).join('\n');
    function say(ayrac) {
      let n = 0, tirnak = false;
      for (let i = 0; i < ilk.length; i++) {
        const c = ilk[i];
        if (c === '"') tirnak = !tirnak;
        else if (!tirnak && c === ayrac) n++;
      }
      return n;
    }
    let ayrac = ',', en = -1;
    [';', ',', '\t', '|'].forEach(function (a) { const n = say(a); if (n > en) { en = n; ayrac = a; } });
    const satirlar = [];
    let r = [], f = '', tirnak = false;
    for (let i = 0; i < metin.length; i++) {
      const c = metin[i];
      if (tirnak) {
        if (c === '"') {
          if (metin[i + 1] === '"') { f += '"'; i++; } else tirnak = false;
        } else f += c;
      } else if (c === '"' && f === '') tirnak = true;
      else if (c === ayrac) { r.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && metin[i + 1] === '\n') i++;
        r.push(f); satirlar.push(r); r = []; f = '';
      } else f += c;
    }
    if (f !== '' || r.length) { r.push(f); satirlar.push(r); }
    return satirlar.map(function (x) {
      return x.map(function (v) { const t = v.trim(); return t === '' ? null : t; });
    });
  }

  function htmlOku(metin) {
    const doc = new DOMParser().parseFromString(metin, 'text/html');
    const tablolar = Array.prototype.slice.call(doc.querySelectorAll('table'))
      .filter(function (t) { return !t.querySelector('table'); });
    return tablolar.map(function (t, i) {
      const satirlar = Array.prototype.map.call(t.rows, function (tr) {
        const r = [];
        Array.prototype.forEach.call(tr.cells, function (td) {
          const v = td.textContent.replace(/\s+/g, ' ').trim();
          r.push(v === '' ? null : v);
          const yayilma = Math.min(td.colSpan || 1, 100);
          for (let k = 1; k < yayilma; k++) r.push(null);
        });
        return r;
      });
      return { ad: tablolar.length > 1 ? 'Tablo ' + (i + 1) : 'Sayfa1', satirlar: satirlar };
    }).filter(function (s) { return s.satirlar.length; });
  }

  function xml2003Oku(metin) {
    const doc = xmlCoz(metin);
    return etiketler(doc, 'Worksheet').map(function (ws, i) {
      const satirlar = [];
      etiketler(ws, 'Row').forEach(function (row) {
        const ri = parseInt(row.getAttributeNS(SS_NS, 'Index'), 10);
        if (ri) while (satirlar.length < ri - 1) satirlar.push([]);
        const r = [];
        cocuklar(row, 'Cell').forEach(function (c) {
          const ci = parseInt(c.getAttributeNS(SS_NS, 'Index'), 10);
          if (ci) while (r.length < ci - 1) r.push(null);
          const d = cocuklar(c, 'Data')[0];
          let v = null;
          if (d) {
            const tur = d.getAttributeNS(SS_NS, 'Type');
            const t = d.textContent;
            if (tur === 'Number') v = Number(t);
            else if (tur === 'DateTime') {
              const x = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(t) ? t : t + 'Z');
              v = isNaN(x.getTime()) ? t : x;
            } else if (tur === 'Boolean') v = t === '1';
            else v = t === '' ? null : t;
          }
          r.push(v);
          const birlesik = parseInt(c.getAttributeNS(SS_NS, 'MergeAcross'), 10) || 0;
          for (let k = 0; k < birlesik; k++) r.push(null);
        });
        satirlar.push(r);
      });
      return { ad: ws.getAttributeNS(SS_NS, 'Name') || 'Sayfa' + (i + 1), satirlar: satirlar };
    });
  }

  /* ---------------- .xlsx ---------------- */

  async function xlsxOku(b) {
    const zip = zipAc(b);
    async function dosya(yol) {
      let e = zip.get(yol);
      if (!e) {
        const k = yol.toLowerCase();
        zip.forEach(function (v, ad) { if (!e && ad.toLowerCase() === k) e = v; });
      }
      return e ? new TextDecoder('utf-8').decode(await ac(b, e)) : null;
    }
    let kitapYolu = 'xl/workbook.xml';
    const kokIliski = await dosya('_rels/.rels');
    if (kokIliski) {
      etiketler(xmlCoz(kokIliski), 'Relationship').forEach(function (r) {
        if (/\/officeDocument$/.test(r.getAttribute('Type') || '')) kitapYolu = yolCoz('', r.getAttribute('Target') || '');
      });
    }
    const kitapMetni = await dosya(kitapYolu);
    if (!kitapMetni) throw new Error('Excel dosyasının içi okunamadı (çalışma kitabı bulunamadı).');
    const kitap = xmlCoz(kitapMetni);
    const iliskiYolu = kitapYolu.replace(/[^\/]+$/, function (ad) { return '_rels/' + ad + '.rels'; });
    const iliskiMetni = await dosya(iliskiYolu);
    const hedefler = {};
    let paylasimliYol = null, stilYolu = null;
    if (iliskiMetni) {
      etiketler(xmlCoz(iliskiMetni), 'Relationship').forEach(function (r) {
        const yol = yolCoz(kitapYolu, r.getAttribute('Target') || '');
        const tur = r.getAttribute('Type') || '';
        hedefler[r.getAttribute('Id')] = yol;
        if (/\/sharedStrings$/.test(tur)) paylasimliYol = yol;
        else if (/\/styles$/.test(tur)) stilYolu = yol;
      });
    }
    const paylasimli = [];
    const psMetni = paylasimliYol ? await dosya(paylasimliYol) : null;
    if (psMetni) cocuklar(xmlCoz(psMetni).documentElement, 'si').forEach(function (si) { paylasimli.push(siMetni(si)); });
    const tarihStilleri = stilleriOku(stilYolu ? await dosya(stilYolu) : null);
    const ozellik = etiketler(kitap, 'workbookPr')[0];
    const tarih1904 = !!ozellik && /^(1|true)$/i.test(ozellik.getAttribute('date1904') || '');
    const sayfalar = [];
    for (const s of etiketler(kitap, 'sheet')) {
      const durum = s.getAttribute('state');
      if (durum === 'hidden' || durum === 'veryHidden') continue;
      const yol = hedefler[kimlikBul(s)];
      if (!yol) continue;
      const sx = await dosya(yol);
      if (!sx) continue;
      sayfalar.push({ ad: s.getAttribute('name') || 'Sayfa', satirlar: sayfaOku(xmlCoz(sx), paylasimli, tarihStilleri, tarih1904) });
    }
    return sayfalar;
  }

  function kimlikBul(el) {
    const v = el.getAttributeNS(R_NS, 'id');
    if (v) return v;
    for (const a of Array.from(el.attributes)) if (a.localName === 'id') return a.value;
    return null;
  }

  function yolCoz(taban, hedef) {
    if (hedef.charAt(0) === '/') return hedef.slice(1);
    const parcalar = taban.split('/');
    parcalar.pop();
    hedef.split('/').forEach(function (p) {
      if (p === '..') parcalar.pop();
      else if (p !== '.' && p !== '') parcalar.push(p);
    });
    return parcalar.filter(Boolean).join('/');
  }

  function stilleriOku(metin) {
    const tarihli = new Set();
    if (!metin) return tarihli;
    const doc = xmlCoz(metin);
    const ozel = {};
    etiketler(doc, 'numFmt').forEach(function (n) { ozel[n.getAttribute('numFmtId')] = n.getAttribute('formatCode') || ''; });
    const xfs = etiketler(doc, 'cellXfs')[0];
    if (!xfs) return tarihli;
    cocuklar(xfs, 'xf').forEach(function (xf, i) {
      const id = parseInt(xf.getAttribute('numFmtId') || '0', 10);
      if (tarihBicimiMi(id, ozel[id])) tarihli.add(i);
    });
    return tarihli;
  }

  function tarihBicimiMi(id, kod) {
    if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)) return true;
    if (!kod) return false;
    const temiz = kod.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '');
    return /[dmyhs]/i.test(temiz) && !/general/i.test(temiz);
  }

  function sayfaOku(doc, paylasimli, tarihli, tarih1904) {
    const satirlar = [];
    let siradaki = 0;
    etiketler(doc, 'row').forEach(function (row) {
      const rn = parseInt(row.getAttribute('r'), 10);
      const ri = isNaN(rn) ? siradaki : rn - 1;
      siradaki = ri + 1;
      let r = null, sira = 0;
      cocuklar(row, 'c').forEach(function (c) {
        const ref = c.getAttribute('r');
        const ci = ref ? kolonIndeksi(ref) : sira;
        sira = ci + 1;
        const v = hucreDegeri(c, paylasimli, tarihli, tarih1904);
        if (v === null || v === undefined || v === '') return;
        if (!r) r = satirlar[ri] = [];
        r[ci] = v;
      });
    });
    for (let i = 0; i < satirlar.length; i++) {
      const r = satirlar[i] || (satirlar[i] = []);
      for (let j = 0; j < r.length; j++) if (r[j] === undefined) r[j] = null;
    }
    return satirlar;
  }

  function hucreDegeri(c, paylasimli, tarihli, tarih1904) {
    const tur = c.getAttribute('t') || 'n';
    const vEl = cocuklar(c, 'v')[0];
    const v = vEl ? vEl.textContent : null;
    if (tur === 's') return v === null ? null : (paylasimli[parseInt(v, 10)] !== undefined ? paylasimli[parseInt(v, 10)] : null);
    if (tur === 'inlineStr') { const is = cocuklar(c, 'is')[0]; return is ? siMetni(is) : null; }
    if (tur === 'str' || tur === 'e') return v;
    if (tur === 'b') return v === '1' || v === 'true';
    if (tur === 'd') { const d = new Date(v); return isNaN(d.getTime()) ? v : d; }
    if (v === null || v === '') return null;
    const x = Number(v);
    if (isNaN(x)) return v;
    const stil = parseInt(c.getAttribute('s') || '0', 10);
    if (tarihli.has(stil)) return seriTarih(x, tarih1904);
    return x;
  }

  function seriTarih(x, tarih1904) {
    const gun = tarih1904 ? x + 1462 : x;
    return new Date(Math.round((gun - 25569) * 86400000));
  }

  function siMetni(si) {
    let s = '';
    etiketler(si, 't').forEach(function (t) {
      let p = t.parentNode, fonetik = false;
      while (p && p !== si) { if (p.localName === 'rPh') { fonetik = true; break; } p = p.parentNode; }
      if (!fonetik) s += t.textContent;
    });
    return s;
  }

  function kolonIndeksi(ref) {
    let n = 0;
    for (let i = 0; i < ref.length; i++) {
      const k = ref.charCodeAt(i);
      if (k >= 65 && k <= 90) n = n * 26 + (k - 64);
      else if (k >= 97 && k <= 122) n = n * 26 + (k - 96);
      else break;
    }
    return n - 1;
  }

  /* ---------------- Zip ve XML ---------------- */

  function zipAc(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let son = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { son = i; break; }
    }
    if (son < 0) throw new Error('Excel dosyası bozuk görünüyor (zip dizini bulunamadı).');
    const adet = dv.getUint16(son + 10, true);
    let p = dv.getUint32(son + 16, true);
    const girisler = new Map();
    const cozucu = new TextDecoder('utf-8');
    for (let k = 0; k < adet; k++) {
      if (p + 46 > b.length || dv.getUint32(p, true) !== 0x02014b50) break;
      const yontem = dv.getUint16(p + 10, true);
      const sikisik = dv.getUint32(p + 20, true);
      const adUz = dv.getUint16(p + 28, true), ekUz = dv.getUint16(p + 30, true), yorumUz = dv.getUint16(p + 32, true);
      const yerel = dv.getUint32(p + 42, true);
      const ad = cozucu.decode(b.subarray(p + 46, p + 46 + adUz));
      girisler.set(ad, { yontem: yontem, sikisik: sikisik, yerel: yerel });
      p += 46 + adUz + ekUz + yorumUz;
    }
    return girisler;
  }

  async function ac(b, e) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const adUz = dv.getUint16(e.yerel + 26, true), ekUz = dv.getUint16(e.yerel + 28, true);
    const bas = e.yerel + 30 + adUz + ekUz;
    const veri = b.subarray(bas, bas + e.sikisik);
    if (e.yontem === 0) return veri;
    if (e.yontem !== 8) throw new Error('Excel dosyasında desteklenmeyen sıkıştırma var (' + e.yontem + ').');
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Bu tarayıcı Excel dosyasını açamıyor. Güncel Chrome, Edge, Safari ya da Firefox kullanın.');
    }
    const akis = new Blob([veri]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(akis).arrayBuffer());
  }

  function xmlCoz(metin) {
    const doc = new DOMParser().parseFromString(metin, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Excel dosyasındaki XML okunamadı.');
    return doc;
  }

  function etiketler(kap, ad) { return Array.from(kap.getElementsByTagNameNS('*', ad)); }

  function cocuklar(el, ad) {
    const l = [];
    for (let c = el.firstElementChild; c; c = c.nextElementSibling) if (c.localName === ad) l.push(c);
    return l;
  }

  kok.ExcelOkuyucu = { oku: oku, _ic: { zipAc: zipAc, ac: ac, xmlCoz: xmlCoz, csvOku: csvOku, metneCevir: metneCevir } };
})(typeof window !== 'undefined' ? window : this);


  /* ===== yazici.js (eklenti 0.1.4, değiştirilmeden) ===== */
/*
 * Excel Birleştirme: Excel yazıcı
 *
 * Biçimli .xlsx üretir: kalın ve dondurulmuş başlık satırı, filtre, sütun
 * genişlikleri, metin biçimli sütunlar (dosya no ve kimlik no bozulmasın diye).
 * Dış kütüphane kullanmaz.
 *
 * Girdi: [{ ad, satirlar: [[...], ...], baslikSatirlari: [0], genislikler: [..], dondur, filtre }]
 */
(function (kok) {
  'use strict';

  const ANA_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const P_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const ILISKI = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const XML_BASI = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const STIL = { NORMAL: 0, BASLIK: 1, METIN: 2, TARIH: 3 };

  const STILLER = XML_BASI +
    '<styleSheet xmlns="' + ANA_NS + '">' +
    '<fonts count="2">' +
    '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
    '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
    '</fonts>' +
    '<fills count="3">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFE3EBF5"/><bgColor indexed="64"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2">' +
    '<border><left/><right/><top/><bottom/><diagonal/></border>' +
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FF8EA3BC"/></bottom><diagonal/></border>' +
    '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="4">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>' +
    '<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';

  async function olustur(sayfalar, secenek) {
    return new Blob([await bayt(sayfalar, secenek)], { type: MIME });
  }

  async function bayt(sayfalar, secenek) {
    secenek = secenek || {};
    if (!sayfalar || !sayfalar.length) sayfalar = [{ ad: 'Sayfa1', satirlar: [] }];
    const ps = secenek.paylasimliMetin ? { liste: [], harita: new Map(), toplam: 0 } : null;
    const adlar = benzersizAdlar(sayfalar.map(function (s) { return s.ad; }));
    const xmller = sayfalar.map(function (s, i) { return sayfaXml(s, i === 0, ps); });
    const dosyalar = [
      ['[Content_Types].xml', icerikTurleri(sayfalar.length, !!ps)],
      ['_rels/.rels', XML_BASI + '<Relationships xmlns="' + P_NS + '"><Relationship Id="rId1" Type="' + ILISKI + 'officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', calismaKitabi(adlar, xmller)],
      ['xl/_rels/workbook.xml.rels', kitapIliskileri(sayfalar.length, !!ps)],
      ['xl/styles.xml', STILLER]
    ];
    xmller.forEach(function (x, i) { dosyalar.push(['xl/worksheets/sheet' + (i + 1) + '.xml', x.xml]); });
    if (ps) dosyalar.push(['xl/sharedStrings.xml', paylasimliXml(ps)]);
    const kodla = new TextEncoder();
    return zipYaz(dosyalar.map(function (d) { return [d[0], kodla.encode(d[1])]; }), secenek.sikistirma !== false);
  }

  function sayfaXml(s, ilk, ps) {
    const satirlar = s.satirlar || [];
    const baslikSatirlari = new Set(s.baslikSatirlari || []);
    let genislik = 0;
    satirlar.forEach(function (r) { if (r && r.length > genislik) genislik = r.length; });
    const harfler = [];
    for (let j = 0; j < genislik; j++) harfler.push(kolonHarfi(j));
    const p = [];
    p.push(XML_BASI + '<worksheet xmlns="' + ANA_NS + '" xmlns:r="' + R_NS + '">');
    p.push('<dimension ref="A1' + (genislik && satirlar.length ? ':' + harfler[genislik - 1] + satirlar.length : '') + '"/>');
    const dondur = s.dondur && satirlar.length > 1;
    p.push('<sheetViews><sheetView workbookViewId="0"' + (ilk ? ' tabSelected="1"' : '') + '>' +
      (dondur ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' : '') +
      '</sheetView></sheetViews>');
    p.push('<sheetFormatPr defaultRowHeight="15"/>');
    if (s.genislikler && s.genislikler.length) {
      p.push('<cols>');
      s.genislikler.forEach(function (g, j) {
        p.push('<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + (Number(g) || 12) + '" style="' + STIL.METIN + '" customWidth="1"/>');
      });
      p.push('</cols>');
    }
    p.push('<sheetData>');
    satirlar.forEach(function (r, i) {
      if (!r || !r.length) return;
      const baslik = baslikSatirlari.has(i);
      const hucreler = [];
      for (let j = 0; j < r.length; j++) {
        const h = hucre(r[j], harfler[j] + (i + 1), baslik, ps);
        if (h) hucreler.push(h);
      }
      if (!hucreler.length) return;
      p.push('<row r="' + (i + 1) + '"' + (baslik ? ' ht="32" customHeight="1"' : '') + '>' + hucreler.join('') + '</row>');
    });
    p.push('</sheetData>');
    const filtre = s.filtre && genislik > 0 && satirlar.length > 0 ? 'A1:' + harfler[genislik - 1] + satirlar.length : '';
    if (filtre) p.push('<autoFilter ref="' + filtre + '"/>');
    p.push('<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>');
    p.push('</worksheet>');
    return { xml: p.join(''), filtre: filtre };
  }

  function hucre(v, ref, baslik, ps) {
    if (v === null || v === undefined || v === '') return '';
    if (v instanceof Date) {
      if (isNaN(v.getTime())) return '';
      return '<c r="' + ref + '" s="' + (baslik ? STIL.BASLIK : STIL.TARIH) + '"><v>' + (v.getTime() / 86400000 + 25569) + '</v></c>';
    }
    if (typeof v === 'number') {
      return isFinite(v) ? '<c r="' + ref + '"' + (baslik ? ' s="' + STIL.BASLIK + '"' : ' s="' + STIL.NORMAL + '"') + '><v>' + v + '</v></c>' : '';
    }
    if (typeof v === 'boolean') {
      return '<c r="' + ref + '" s="' + (baslik ? STIL.BASLIK : STIL.NORMAL) + '" t="b"><v>' + (v ? 1 : 0) + '</v></c>';
    }
    const metin = temizMetin(String(v));
    if (metin === '') return '';
    const stil = baslik ? STIL.BASLIK : STIL.METIN;
    if (ps) {
      let i = ps.harita.get(metin);
      if (i === undefined) { i = ps.liste.length; ps.liste.push(metin); ps.harita.set(metin, i); }
      ps.toplam++;
      return '<c r="' + ref + '" s="' + stil + '" t="s"><v>' + i + '</v></c>';
    }
    return '<c r="' + ref + '" s="' + stil + '" t="inlineStr"><is><t xml:space="preserve">' + kacis(metin) + '</t></is></c>';
  }

  function paylasimliXml(ps) {
    return XML_BASI + '<sst xmlns="' + ANA_NS + '" count="' + ps.toplam + '" uniqueCount="' + ps.liste.length + '">' +
      ps.liste.map(function (m) { return '<si><t xml:space="preserve">' + kacis(m) + '</t></si>'; }).join('') + '</sst>';
  }

  function icerikTurleri(n, ps) {
    let x = XML_BASI + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
    for (let i = 1; i <= n; i++) {
      x += '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    }
    if (ps) x += '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>';
    return x + '</Types>';
  }

  function calismaKitabi(adlar, xmller) {
    const tanimlar = [];
    xmller.forEach(function (x, i) {
      if (!x.filtre) return;
      const uc = x.filtre.split(':');
      tanimlar.push('<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">' +
        kacis("'" + adlar[i].replace(/'/g, "''") + "'!" + mutlak(uc[0]) + ':' + mutlak(uc[1])) + '</definedName>');
    });
    return XML_BASI + '<workbook xmlns="' + ANA_NS + '" xmlns:r="' + R_NS + '"><workbookPr/>' +
      '<bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
      adlar.map(function (a, i) { return '<sheet name="' + kacis(a) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') +
      '</sheets>' + (tanimlar.length ? '<definedNames>' + tanimlar.join('') + '</definedNames>' : '') + '</workbook>';
  }

  function kitapIliskileri(n, ps) {
    let x = XML_BASI + '<Relationships xmlns="' + P_NS + '">';
    for (let i = 1; i <= n; i++) x += '<Relationship Id="rId' + i + '" Type="' + ILISKI + 'worksheet" Target="worksheets/sheet' + i + '.xml"/>';
    x += '<Relationship Id="rId' + (n + 1) + '" Type="' + ILISKI + 'styles" Target="styles.xml"/>';
    if (ps) x += '<Relationship Id="rId' + (n + 2) + '" Type="' + ILISKI + 'sharedStrings" Target="sharedStrings.xml"/>';
    return x + '</Relationships>';
  }

  function mutlak(ref) {
    const m = /^([A-Z]+)(\d+)$/.exec(ref);
    return m ? '$' + m[1] + '$' + m[2] : ref;
  }

  /* ---------------- Yardımcılar ---------------- */

  function sayfaAdiTemizle(ad) {
    let s = String(ad === null || ad === undefined ? '' : ad).replace(/[\[\]:*?\/\\]/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^'+/, '').replace(/'+$/, '');
    s = s.slice(0, 31).trim();
    return s || 'Sayfa';
  }

  function benzersizAdlar(adlar) {
    const gorulen = new Set();
    return adlar.map(function (a) {
      const taban = sayfaAdiTemizle(a);
      let s = taban, n = 2;
      while (gorulen.has(s.toLocaleUpperCase('tr-TR'))) {
        const ek = ' (' + n++ + ')';
        s = taban.slice(0, 31 - ek.length) + ek;
      }
      gorulen.add(s.toLocaleUpperCase('tr-TR'));
      return s;
    });
  }

  function kolonHarfi(j) {
    let s = '';
    let n = j + 1;
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function kacis(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function gecersizKarakter(k) {
    return (k < 32 && k !== 9 && k !== 10 && k !== 13) || k === 0xFFFE || k === 0xFFFF;
  }

  function temizMetin(s) {
    let temiz = true;
    for (let i = 0; i < s.length; i++) if (gecersizKarakter(s.charCodeAt(i))) { temiz = false; break; }
    if (!temiz) {
      let o = '';
      for (let i = 0; i < s.length; i++) if (!gecersizKarakter(s.charCodeAt(i))) o += s[i];
      s = o;
    }
    return s.length > 32767 ? s.slice(0, 32767) : s;
  }

  /* ---------------- Zip ---------------- */

  const CRC_TABLOSU = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(b) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < b.length; i++) c = CRC_TABLOSU[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  async function sikistir(veri) {
    const akis = new Blob([veri]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(akis).arrayBuffer());
  }

  async function zipYaz(girisler, sikistirmaIste) {
    const simdi = new Date();
    const dosSaat = (simdi.getHours() << 11) | (simdi.getMinutes() << 5) | (simdi.getSeconds() >> 1);
    const dosTarih = ((Math.max(simdi.getFullYear(), 1980) - 1980) << 9) | ((simdi.getMonth() + 1) << 5) | simdi.getDate();
    const sikistirabilir = sikistirmaIste && typeof CompressionStream !== 'undefined';
    const parcalar = [], merkez = [];
    let ofset = 0;
    for (const giris of girisler) {
      const adB = new TextEncoder().encode(giris[0]);
      const veri = giris[1];
      const crc = crc32(veri);
      let govde = veri, yontem = 0;
      if (sikistirabilir && veri.length > 128) {
        const s = await sikistir(veri);
        if (s.length < veri.length) { govde = s; yontem = 8; }
      }
      const yerel = new Uint8Array(30 + adB.length);
      const yv = new DataView(yerel.buffer);
      yv.setUint32(0, 0x04034b50, true);
      yv.setUint16(4, 20, true);
      yv.setUint16(6, 0x0800, true);
      yv.setUint16(8, yontem, true);
      yv.setUint16(10, dosSaat, true);
      yv.setUint16(12, dosTarih, true);
      yv.setUint32(14, crc, true);
      yv.setUint32(18, govde.length, true);
      yv.setUint32(22, veri.length, true);
      yv.setUint16(26, adB.length, true);
      yv.setUint16(28, 0, true);
      yerel.set(adB, 30);
      parcalar.push(yerel, govde);
      const m = new Uint8Array(46 + adB.length);
      const mv = new DataView(m.buffer);
      mv.setUint32(0, 0x02014b50, true);
      mv.setUint16(4, 20, true);
      mv.setUint16(6, 20, true);
      mv.setUint16(8, 0x0800, true);
      mv.setUint16(10, yontem, true);
      mv.setUint16(12, dosSaat, true);
      mv.setUint16(14, dosTarih, true);
      mv.setUint32(16, crc, true);
      mv.setUint32(20, govde.length, true);
      mv.setUint32(24, veri.length, true);
      mv.setUint16(28, adB.length, true);
      mv.setUint32(42, ofset, true);
      m.set(adB, 46);
      merkez.push(m);
      ofset += yerel.length + govde.length;
    }
    let merkezBoyu = 0;
    merkez.forEach(function (m) { merkezBoyu += m.length; });
    const son = new Uint8Array(22);
    const sv = new DataView(son.buffer);
    sv.setUint32(0, 0x06054b50, true);
    sv.setUint16(8, girisler.length, true);
    sv.setUint16(10, girisler.length, true);
    sv.setUint32(12, merkezBoyu, true);
    sv.setUint32(16, ofset, true);
    const tum = parcalar.concat(merkez, [son]);
    let toplam = 0;
    tum.forEach(function (x) { toplam += x.length; });
    const cikti = new Uint8Array(toplam);
    let p = 0;
    tum.forEach(function (x) { cikti.set(x, p); p += x.length; });
    return cikti;
  }

  kok.ExcelYazici = { olustur: olustur, bayt: bayt, MIME: MIME, sayfaAdiTemizle: sayfaAdiTemizle, kolonHarfi: kolonHarfi, zipYaz: zipYaz };
})(typeof window !== 'undefined' ? window : this);


  /* ===== baglanti.js (eklenti 0.1.4, değiştirilmeden) ===== */
/*
 * UYAP Haciz Talebi: İmza Pro bağlantısı
 *
 * Portalın İmza Pro'daki "Haciz Talebine Ekle" ve "Talep Evrakını Hemen Gönder" düğmelerinin attığı isteklerin aynısını
 * aynı sırayla atar. İstek biçimleri 29 Aralık 2026'da portalın ön yüz kodundan okundu; araç haczi aynı gün gerçek
 * oturumda gönderildi ve kabul edildi. TAŞINMAZ HACZİ HENÜZ GERÇEK GÖNDERİMLE DENENMEDİ: motor, her mal türünün ilk
 * gönderiminden sonra durup elle kontrol ister.
 *
 * Bir dosyanın adımları:
 *   1. dosyayı bul (açık mı), borçluyu listedeki adla eşle, takibin o borçlu için kesinleştiğine bak
 *   2. evrak listesinde aynı mala ait haciz şerhi ya da son 30 günde gönderilmiş haciz talebi var mı bak
 *   3. kalan ücretsiz sorgu hakkını oku; yetmiyorsa sorgu yapmadan dosyayı ertele
 *   4. EGM ve/veya TAKBİS sorgusu, talep türleri ve masraf
 *   5. talep evrakını UYAP'a ürettir (UDF), içini okuyup istenenle karşılaştır
 *   6. gönder; e-imzayı İmza Pro sunucusu atar
 * Adım 1-5 "hazirla", adım 6 "gonder" işlevidir. İmza Pro dışında (UYAP'ın kendi adresinde) imzasız evrak gönderilemez.
 */
(function (kok) {
  'use strict';

  const CAPTCHA_KODLARI = ['PRTL_GNL_100063', 'PRTL_GNL_100063-1'];
  const OTURUM_KODLARI = ['PRTL_GNL_100026', 'PRTL_GNL_100026-1', 'PRTL_GNL_100032'];
  const MESGUL_KODU = 'PRTL_GNL_10001-61';
  const MESGUL_BEKLEME_MS = 20000, MESGUL_DENEME = 2;
  const ICRA = { yargiTuru: '2', birimTuru2: '1101', birimTuru3: '2', icraDosyasiTurKod: 35 };
  const UCLAR = {
    birimler: 'avukat_mahkemeleri_sorgula.ajx',
    ara: 'search_phrase_detayli.ajx',
    borclular: 'dosya_borclu_list.ajx',
    kesinlesenler: 'getTakibiKesinlesenBorcluListesi_brd.ajx',
    kesinlesme: 'dosya_icra_kesinlesme_bilgileri_brd.ajx',
    evraklar: 'list_dosya_evraklar.ajx',
    belge: 'view_document_brd.uyap',
    bakiye: 'ws_sorgu_bakiyesi.ajx',
    arac: 'borclu_bilgileri_goruntule_egm_brd.ajx',
    tasinmaz: 'borclu_bilgileri_goruntule_takbis.ajx',
    talepTurleri: 'getPortalAvukatTalepList.ajx',
    serhTurleri: 'getAracHacziParams_brd.ajx',
    evrakHazirla: 'getIcraTalepEvrakHazirla.uyap',
    gonder: 'avukatIcraTalepEvrakiGonder.ajx'
  };
  const TALIMAT_TURU = 294;                          /* portal bu dosya türünde "Haciz Talebine Ekle" düğmesini göstermez */
  const TALEP_KODU = { arac: 0, tasinmaz: 2 };       /* portaldaki haciz talebi kodları: 0 araç, 2 gayrimenkul */
  const TUR_ADI = { arac: 'araç', tasinmaz: 'taşınmaz' };
  const HACIZ_GRUBU = '0';
  const HACIZ_SERHI = 0;                             /* 0 haciz, 9 rehnin paraya çevrilmesi */
  const ODEME_BAROBIRLIK = '7';                      /* masraf varsa İmza Pro'nun kendi kullandığı ödeme tipi */
  const PORTAL_TASINMAZ_SINIRI = 5;                  /* portal bir talebe en çok 5 taşınmaz kabul eder */
  const EVRAK_SAYFASI = 8;
  const YAKIN_TALEP_GUN = 30;
  const YAKIN_TALEP_EN_COK = 4;
  const GONDERIM_SURESI_MS = 180000;
  const SORGU_OMRU_MS = 2 * 3600000;                 /* denemede yapılan mal sorgusu bu süre içinde gönderimde yeniden kullanılır */
  const YOK_KALIBI = /KAYDI YOK|KAYIT YOK|KAYDI BULUNAMA|KAYIT BULUNAMA|BULUNMAMAKTADIR|BULUNAMAMIŞTIR|BULUNAMADI/;
  const ENGEL_KALIBI = /ERİŞİM(?:İNİZ)?\s+(?:GEÇİCİ\s+OLARAK\s+)?ENGEL|SÖZLEŞME[^.]{0,60}İHLAL|ROBOT\s+YAZILIM/;
  /* İmza reddi: "Talep evrağı içeriğinde değişiklik yapmadan imzalayıp göndermeniz gerekmektedir." Evrak değişmediği hâlde gelebiliyor; motor.js */
  const IMZA_KALIBI = /DEĞİŞİKLİK YAPMADAN[^.]{0,40}İMZALA/;

  function metin(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function buyuk(v) { return metin(v).toLocaleUpperCase('tr'); }
  function duzMetin(v) { return metin(String(v === null || v === undefined ? '' : v).replace(/<[^>]*>/g, ' ')); }
  function anahtar(v) { return buyuk(v).replace(/[^A-ZÇĞİÖŞÜ0-9]/g, ''); }
  function daireDuzelt(v) { return buyuk(v).replace(/^T\.? ?C\.? /, '').replace(/MÜDÜRLÜĞÜ|DAİRESİ/g, '').replace(/\s+/g, ' ').trim(); }
  function gunSayisi(t) {
    const m = metin(t).match(/(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})/);
    return m ? Math.round(Date.UTC(+m[3], +m[2] - 1, +m[1]) / 86400000) : null;
  }
  function gundenTarih(g) {
    const d = new Date(g * 86400000);
    return ('0' + d.getUTCDate()).slice(-2) + '.' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '.' + d.getUTCFullYear();
  }
  function bugunSayisi(ms) { const d = new Date(ms); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }

  /* Biri ötekinin başıysa (uzun unvan kesilmiş olabilir) ya da baştan büyük kısmı aynıysa eşleşir */
  function adEslesir(a, b) {
    const A = anahtar(a), B = anahtar(b), kisa = Math.min(A.length, B.length);
    if (kisa < 6) return A.length > 0 && A === B;
    let ortak = 0;
    while (ortak < kisa && A.charCodeAt(ortak) === B.charCodeAt(ortak)) ortak++;
    if (ortak === kisa) return kisa >= 8 || A === B;
    return ortak >= 12 && ortak >= kisa * 0.8;
  }

  /* Listedeki adla eşleşen tek borçlu; birden çok eşleşmede yalnız birebir aynı ad kabul edilir */
  function borcluSec(borclular, ad) {
    const uyan = (borclular || []).filter(function (b) { return adEslesir(b.ad, ad); });
    if (uyan.length === 1) return uyan[0];
    const ayni = uyan.filter(function (b) { return anahtar(b.ad) === anahtar(ad); });
    return ayni.length === 1 ? ayni[0] : null;
  }

  /* Takip bu borçlu için kesinleşmiş mi: 'kesin' | 'degil' | 'belirsiz' */
  function kesinlesmeBak(borclu, borcluSayisi, liste) {
    if (!Array.isArray(liste)) return 'belirsiz';
    const l = liste.filter(function (x) { return x && typeof x === 'object'; });
    if (!l.length) return 'degil';
    const uyan = l.some(function (x) {
      const k = (x.kisiKurumBilgileriDVO || {}).kisiTumDVO || x.kisiTumDVO || {};
      const kimlik = [x.kisiKurumId, x.guncelKisiKurumId, x.ilkKisiKurumId, (x.kisiKurumBilgileriDVO || {}).kisiKurumId, (x.dosyaKisiDVO || {}).kisiKurumId]
        .some(function (i) { return i !== undefined && i !== null && i !== '' && String(i) === String(borclu.kisiKurumId); });
      const ad = metin(x.tarafAdi) || metin(metin(k.adi) + ' ' + metin(k.soyadi));
      return kimlik || (!!ad && adEslesir(ad, borclu.ad));
    });
    if (uyan) return 'kesin';
    return borcluSayisi === 1 ? 'kesin' : 'belirsiz';
  }

  /* Evrak türünün haciz sürecindeki yeri */
  function evrakSinifi(tur) {
    const t = buyuk(tur);
    if (/MAHRUMİYET/.test(t)) return 'arac';
    if (/TAŞINMAZ/.test(t) && /ŞERH/.test(t)) return /KALDIR|TERKİN/.test(t) ? '' : 'tasinmaz';
    if (/AVUKAT PORTAL/.test(t) && /HACİZ TALEBİ/.test(t)) return 'talep';
    return '';
  }
  function evrakGunu(e) { const g = gunSayisi(e && e.onaylandigiTarih); return g !== null ? g : gunSayisi(e && e.sistemeGonderildigiTarih); }
  /* Evrak listesinden: aynı mala ait son ve ilk şerh evrakının günü, son 30 günün haciz talepleri, bugünkü haciz talebi sayısı */
  function evrakDenetle(evraklar, bugun) {
    const r = { serh: { arac: null, tasinmaz: null }, serhIlk: { arac: null, tasinmaz: null }, yakin: [], bugunku: 0 };
    (evraklar || []).forEach(function (e) {
      const s = evrakSinifi(e && e.tur), g = evrakGunu(e);
      if (s === 'arac' || s === 'tasinmaz') {
        const n = g === null ? 0 : g;
        r.serh[s] = Math.max(r.serh[s] === null ? -1 : r.serh[s], n);
        r.serhIlk[s] = r.serhIlk[s] === null ? n : Math.min(r.serhIlk[s], n);
      }
      else if (s === 'talep') {
        /* Tarihi okunamayan talep yeni sayılır: atlamak, ikinci kez göndermekten iyidir */
        if (g === null || bugun - g <= YAKIN_TALEP_GUN) r.yakin.push(e);
        if (g === null || g >= bugun) r.bugunku++;
      }
    });
    return r;
  }

  /* Şablonlu UDF'nin <data> bölümü: { alan: [değerler] } */
  function udfVerisi(xml) {
    const m = String(xml || '').match(/<data(?:\s[^<>]*)?>([\s\S]*)<\/data>/), veri = {};
    if (!m) return veri;
    const re = /<([^\s<>\/!?]+)(?:\s[^<>]*?)?(?:\/>|>((?:[^<]|<!\[CDATA\[[\s\S]*?\]\]>)*)<\/\1>)/g;
    let x;
    while ((x = re.exec(m[1]))) {
      const d = metin((x[2] || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, '\'')
        .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); }).replace(/&amp;/g, '&'));
      (veri[x[1]] = veri[x[1]] || []).push(d);
    }
    return veri;
  }
  /* Bir haciz talebi evrakında hangi mallar, hangi borçlu için istenmiş. Borçlu alanının kalıbı: "AD SOYAD, kimlik no, ..." */
  function talepIcerigi(veri) {
    const a = metin((veri.talepAciklama || []).join(' ')), b = metin((veri.borcluBilgisi || [])[0]), no = b.match(/,\s*(\d{10,11})(?!\d)/);
    return { okundu: !!a, arac: /plakalı araca/i.test(a), tasinmaz: /numaralı parsel/i.test(a), aciklama: a, borclu: metin(no ? b.slice(0, no.index) : b.split(',')[0]), borcluNo: no ? no[1] : '' };
  }
  /* Önceki talep bu borçlu için mi: kimlik numarası ya da ad tutuyorsa evet. Borçlusu okunamayan talep de onun sayılır */
  function ayniBorcluMu(icerik, borclu) {
    return (!!icerik.borcluNo && icerik.borcluNo === borclu.no) || !icerik.borclu || adEslesir(icerik.borclu, borclu.ad);
  }

  /*
   * Evrak iki biçimde gelir: dosyadaki imzalı evrak zip'tir (içinde content.xml), portalın o anda hazırladığı talep ise
   * zip'lenmemiş aynı XML'dir (29.12.2026'da gerçek kullanımda görüldü). İkisi de geldiği gibi gönderilir.
   */
  function zipMi(b) { return b.length > 4 && b[0] === 0x50 && b[1] === 0x4B; }
  function duzUdfMi(ham) { return /^\s*(?:<\?xml[^>]*>\s*)?<template[\s>]/.test(ham); }

  /*
   * UYAP'ın ürettiği talep evrakı, gönderilmek istenenle aynı mı. Gerçek evrakın kalıbı: "1-34ABC123 plakalı araca HACİZ
   * konulmasını, 2-… ilindeki, … ilçesindeki, … mahalle/köyündeki, 100 numarali adadaki, 5 numaralı parsele, haciz
   * konulmasını talep ederim." Uyuşmayan her nokta bir metindir; dizi boşsa evrak uygundur.
   */
  function evrakUyusmazliklari(veri, b) {
    const s = [], ac = metin((veri.talepAciklama || []).join(' '));
    const say = function (re) { return (ac.match(re) || []).length; };
    if (!ac) return ['evrakta talep açıklaması yok'];
    if (!new RegExp('^' + b.dosyaNo.replace('/', '\\/') + '(?!\\d)').test(metin((veri.dosyaNo || [])[0]))) s.push('dosya numarası tutmuyor');
    if (anahtar((veri.borcluBilgisi || [])[0]).indexOf(anahtar(b.borcluAdi).slice(0, 40)) !== 0) s.push('borçlu adı tutmuyor');
    if (say(/plakalı araca/gi) !== b.aracSayisi) s.push('araç sayısı tutmuyor (evrakta ' + say(/plakalı araca/gi) + ', istenen ' + b.aracSayisi + ')');
    if (say(/numaralı parsel/gi) !== b.tasinmazlar.length) s.push('taşınmaz sayısı tutmuyor (evrakta ' + say(/numaralı parsel/gi) + ', istenen ' + b.tasinmazlar.length + ')');
    if (say(/konulmasını/gi) !== b.aracSayisi + b.tasinmazlar.length) s.push('evrakta istenmeyen bir talep var');
    b.tasinmazlar.forEach(function (t) {
      const ada = metin(t.ada), parsel = metin(t.parsel);
      const kalip = (ada ? '(?:^|\\D)' + ada + ' numaral[ıi] adadaki,\\s*' : '(?:^|\\D)') + parsel + ' numaralı parsel';
      if (!parsel || !new RegExp(kalip, 'i').test(ac)) s.push('ada ' + (ada || '-') + ' parsel ' + (parsel || '-') + ' evrakta yok');
    });
    return s;
  }

  /* ---------- Talep satırları: portalın kendi kodundaki alanlarla ---------- */
  function aracTalebi(tur, a, serh) {
    return Object.assign({}, tur, {
      sorguId: 0, plaka: a.plakaSifreli, plakaYildizli: a.plaka, hacizSerhi: serh.value, hacizSerhiText: serh.name, masraf: tur.talepMasrafi,
      fields: [{ id: 'plakaYildizli', title: 'Plaka' }, { id: 'hacizSerhiText', title: 'Şerh Tipi' }]
    });
  }
  function tasinmazTalebi(tur, t) {
    const o = Object.assign({}, tur, { sorguId: 0, il: t.il, ilce: t.ilce, mahalle: t.mahalle, ada: t.ada, parsel: t.parsel, tasinmazId: t.tasinmazId, masraf: tur.talepMasrafi, bagimsizBolumid: '' });
    const alanlar = [{ id: 'il', title: 'İl' }, { id: 'ilce', title: 'İlçe' }, { id: 'mahalle', title: 'Mahalle' }, { id: 'ada', title: 'Ada' }, { id: 'parsel', title: 'Parsel' }];
    const bb = t.bagimsizBolum;
    if (bb !== null && bb !== undefined) {
      o.bagimsizBolumid = bb.bagimsizBolumid;
      o.bagimsizBolum = 'Kat: ' + bb.kat + ',No: ' + bb.no + ',Arsa Pay: ' + bb.arsaPay + ',Arsa Payda: ' + bb.arsaPayda + ',Kat Mülkiyeti: ' + bb.bagimsizBolumTip;
      alanlar.push({ id: 'bagimsizBolum', title: 'Bağımsız Bölüm' });
    }
    o.fields = alanlar;
    return o;
  }
  /* Malın kalıcı kimliği: aynı mal için ikinci talep bununla engellenir (şifreli plaka her sorguda değişebilir, kullanılmaz) */
  function aracKimligi(a) { return 'A|' + [a.plaka, a.marka, a.model, a.ticariAd].map(anahtar2).join('|'); }
  function tasinmazKimligi(t) { return 'T|' + metin(t.tasinmazId) + '|' + metin(t.bagimsizBolum && t.bagimsizBolum.bagimsizBolumid); }
  function anahtar2(v) { return buyuk(v).replace(/\s+/g, ''); }
  function aracYaz(a) { return [metin(a.plaka), [a.model, a.marka, a.ticariAd].map(metin).filter(Boolean).join(' ')].filter(Boolean).join(' '); }
  function tasinmazYaz(t) {
    const bb = t.bagimsizBolum;
    return [[t.il, t.ilce].map(metin).filter(Boolean).join('/'), metin(t.mahalle), [metin(t.ada) ? 'ada ' + metin(t.ada) : '', 'parsel ' + metin(t.parsel)].filter(Boolean).join(' '), metin(t.nitelik), bb ? 'bağımsız bölüm ' + metin(bb.no) : ''].filter(Boolean).join(', ');
  }

  /* UYAP "kayıt yok" sonucunu metinle bildirir; başka bir hata metniyse hata fırlatır */
  function kayitYokMu(veri) {
    if (!veri || Array.isArray(veri)) return false;
    const ic = veri.sorguSonucDVO;
    if (ic && typeof ic === 'object' && !Array.isArray(ic) && ic.errorCode && Array.isArray(ic.params)) {
      const p = metin(ic.params.filter(function (x) { return typeof x === 'string'; }).join(' '));
      if (YOK_KALIBI.test(buyuk(p))) return true;
      throw new Error((p || 'UYAP sorguda hata bildirdi') + ' (' + ic.errorCode + ')');
    }
    if (!veri.hasError) return false;
    const m = typeof ic === 'string' ? metin(ic) : typeof veri.sorguSonucu === 'string' ? metin(veri.sorguSonucu) : '';
    if (YOK_KALIBI.test(buyuk(m))) return true;
    throw new Error(m || 'UYAP sorguda hata bildirdi');
  }
  function aracListesi(veri) {
    if (kayitYokMu(veri)) return { liste: [], toplam: 0 };
    const a = veri && veri.sorguSonucDVO && veri.sorguSonucDVO.aracBilgileri;
    const h = a && Array.isArray(a.data) && a.data[0];
    if (h && h.hatakod && String(h.hatakod) !== '0') throw new Error('EGM: ' + (metin(h.hataMesaj) || 'hata ' + h.hatakod));
    if (!a || typeof a.aracSayisi !== 'number') throw new Error('Araç sorgusunun yanıtı tanınmadı');
    const l = (Array.isArray(a.aracList) ? a.aracList : []).filter(function (x) { return x && typeof x === 'object'; });
    if (a.aracSayisi > 0 && !l.length) throw new Error('Araç sorgusu ' + a.aracSayisi + ' araç bildirdi ama listeyi vermedi');
    if (l.some(function (x) { return !metin(x.plakaSifreli); })) throw new Error('Araç kaydında talep için gereken plaka bilgisi yok');
    return { liste: l, toplam: Math.max(a.aracSayisi, l.length) };
  }
  function tasinmazListesi(veri) {
    if (kayitYokMu(veri)) return [];
    const s = veri && veri.sorguSonucDVO;
    if (typeof s === 'string' && YOK_KALIBI.test(buyuk(s))) return [];
    if (!Array.isArray(s)) throw new Error('Taşınmaz sorgusunun yanıtı tanınmadı');
    const l = s.map(function (x) { return x && x.tasinmazDVO; });
    if (l.some(function (t) { return !t || !metin(t.tasinmazId) || !metin(t.parsel); })) throw new Error('Taşınmaz kaydında talep için gereken bilgi yok');
    return l;
  }

  function gercek(o) {
    o = o || {};
    const getir = o.fetch || (typeof fetch !== 'undefined' ? fetch.bind(kok) : null);
    const konum = o.konum || (typeof location !== 'undefined' ? location : { hostname: '', host: '' });
    const simdi = o.simdi || function () { return Date.now(); };
    const bekle = o.bekle || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const sureSiniri = o.sureSiniri || function (ms) { return new Promise(function (_, red) { setTimeout(function () { red(new Error('süre doldu')); }, ms); }); };
    let aralik = 8000, sonIstek = 0, istekSay = 0, birimler = null, serhler = null, onek = o.taban || null;
    const sorgular = new Map();                      /* oturum içi mal sorguları: dosya + borçlu + tür -> { an, sonuc } */

    /* İmza Pro portalı kendi adresi altında bir önekle çağırır; önek portalın kendi isteklerinden okunur */
    function yolOneki() {
      if (onek) return onek;
      try {
        const pencereler = [];
        kok.document.querySelectorAll('iframe').forEach(function (f) { try { if (f.contentWindow) pencereler.push(f.contentWindow); } catch (e) { /* başka kökenli çerçeve */ } });
        pencereler.push(kok);
        for (let p = 0; p < pencereler.length; p++) {
          const g = pencereler[p].performance.getEntriesByType('resource');
          for (let i = g.length - 1; i >= 0; i--) {
            const ad = String(g[i].name);
            if (/ptt_barkod/.test(ad)) continue;
            const m = ad.match(/^(https?:\/\/[^\/]+)(\/(?:[^\/?#]+\/)*)[A-Za-z0-9_]+\.(?:ajx|uyap)(?:[?#]|$)/);
            if (m && m[1] === kok.location.origin) { onek = m[2]; return onek; }
          }
        }
      } catch (e) { /* sayfa dışı ortam */ }
      return '/' + konum.host + '/';
    }
    function basliklar(b, tur) {
      const k = function (v) { return encodeURIComponent(v === undefined || v === null || v === '' ? 'undefined' : v); };
      b = b || {};
      const h = { 'X-Dosya-No': k(b.dosyaNo), 'X-Birim-Turu2': k(b.birimTuru2), 'X-Birim-Id': k(b.birimId), 'X-Birim-Adi': k(b.birimAdi), 'X-Borclu': k(b.borclu), 'X-Dosya-Durum': k(b.dosyaDurum) };
      if (tur) { h['Content-Type'] = tur; h['Cache-Control'] = 'no-cache'; h['Pragma'] = 'no-cache'; }
      if (tur === 'application/json') h['Accept'] = 'application/json, text/plain, */*';
      return h;
    }
    /*
     * İmza Pro sunucusu isteği UYAP'a iletmediyse bunu yanıtın "Error-Code" başlığında bildirir; kendi ekranı bu durumda
     * aynı isteği geçene kadar yineler. Araç yinelemez: sorguda bekleyip en çok iki kez dener, gönderimde durur.
     */
    function imzaProBak(y) {
      const k = String((y.headers && y.headers.get('Error-Code')) || '').toUpperCase();
      if (k.indexOf('IMZA_PRO_CONCURRENCY') !== -1) throw { kod: 'MESGUL' };
      if (k.indexOf('IMZA_PRO_NO_SESSION') !== -1) throw { kod: 'OTURUM', gecici: true };
    }
    /* Her istek bir öncekinden en az "aralik" kadar sonra gider */
    async function cagri(url, secenek) {
      const gecen = simdi() - sonIstek;
      if (sonIstek && gecen < aralik) await bekle(aralik - gecen);
      sonIstek = simdi(); istekSay++;
      let y;
      try { y = await getir(url, secenek); } catch (e) { throw new Error('Bağlantı kurulamadı'); }
      imzaProBak(y);
      if (y.status === 429 || y.status === 403) throw { kod: 'KISIT' };
      if (y.status === 401) throw { kod: 'OTURUM' };
      return y;
    }
    function hataKoduBak(v) {
      const kod = v && !Array.isArray(v) && v.errorCode;
      const m = metin(v && !Array.isArray(v) && (v.error || v.message));
      if (m && ENGEL_KALIBI.test(buyuk(m))) throw { kod: 'KISIT', message: duzMetin(m).slice(0, 200) };
      if (!kod) return;
      if (CAPTCHA_KODLARI.indexOf(kod) !== -1) throw { kod: 'CAPTCHA' };
      if (kod === MESGUL_KODU) throw { kod: 'MESGUL' };
      if (OTURUM_KODLARI.indexOf(kod) !== -1) throw { kod: 'OTURUM' };
      throw new Error(duzMetin(m || 'UYAP hata döndürdü') + ' (' + kod + ')');
    }
    function duzYanitBak(ham) {
      if (/nosessionobject/i.test(ham)) throw { kod: 'OTURUM' };
      if (ENGEL_KALIBI.test(buyuk(duzMetin(ham.slice(0, 20000))))) throw { kod: 'KISIT' };
      if (/zamanl/i.test(ham.slice(0, 200)) && /sorgulama/i.test(ham.slice(0, 200))) throw { kod: 'MESGUL' };
      if (/<html|<!doctype/i.test(ham.slice(0, 400))) throw { kod: 'OTURUM' };
    }
    async function mesguldeBekle(is) {
      for (let deneme = 0; ; deneme++) {
        try { return await is(); }
        catch (hata) { if (!hata || (hata.kod !== 'MESGUL' && !hata.gecici) || deneme >= MESGUL_DENEME) throw hata; await bekle(MESGUL_BEKLEME_MS); }
      }
    }
    function istek(uc, govde, baglam) {
      return mesguldeBekle(async function () {
        const y = await cagri(yolOneki() + uc, { method: 'POST', credentials: 'include', headers: basliklar(baglam, 'application/json'), body: JSON.stringify(govde || {}) });
        let ham, v;
        try { ham = await y.text(); } catch (e) { throw new Error('Bağlantı kurulamadı'); }
        try { v = JSON.parse(ham); } catch (e) { duzYanitBak(ham); throw new Error('UYAP anlaşılır yanıt vermedi (durum ' + y.status + ')'); }
        hataKoduBak(v);
        if (!y.ok) throw new Error('UYAP hata durumu döndürdü (' + y.status + ')');
        return v;
      });
    }
    async function baytOku(y) {
      let b;
      try { b = new Uint8Array(await y.arrayBuffer()); } catch (e) { throw new Error('Evrak indirilemedi'); }
      if (zipMi(b)) return b;
      const ham = new TextDecoder('utf-8').decode(b.subarray(0, 20000));
      if (duzUdfMi(ham)) {
        if (!/<\/template>\s*$/.test(new TextDecoder('utf-8').decode(b.subarray(Math.max(0, b.length - 200))))) throw new Error('Talep evrakı yarım geldi');
        return b;
      }
      let v = null;
      try { v = JSON.parse(ham); } catch (e) { duzYanitBak(ham); }
      if (v) hataKoduBak(v);
      /* Portal evrak isteklerinde hatayı başlıkta bildirir; yanıtın ne olduğu nota yazılır ki neden anlaşılsın */
      const baslik = function (a) { const d = String((y.headers && y.headers.get(a)) || ''); try { return duzMetin(decodeURIComponent(d)); } catch (e) { return duzMetin(d); } };
      if (baslik('Error-Code')) hataKoduBak({ errorCode: baslik('Error-Code'), error: baslik('Error-Msg') });
      throw new Error('UYAP evrak yerine başka bir yanıt verdi (' + ['durum ' + y.status, baslik('Content-Type'), b.length + ' bayt', v && (v.error || v.message) ? duzMetin(v.error || v.message).slice(0, 160) : (duzMetin(ham) || metin(ham)).slice(0, 160)].filter(Boolean).join(' · ') + ')');
    }
    async function udfOku(bayt) {
      const zip = kok.ExcelOkuyucu && kok.ExcelOkuyucu._ic;
      if (!zip) throw new Error('UDF okuyucu yüklenmedi');
      if (!zipMi(bayt)) return udfVerisi(new TextDecoder('utf-8').decode(bayt));
      try {
        const g = zip.zipAc(bayt).get('content.xml');
        if (!g) throw new Error('content.xml yok');
        return udfVerisi(new TextDecoder('utf-8').decode(await zip.ac(bayt, g)));
      } catch (e) { throw new Error('Talep evrakı açılamadı'); }
    }

    async function birimBul(daire) {
      if (!birimler) {
        const l = await istek(UCLAR.birimler, { yargiTuru: ICRA.yargiTuru, yargiBirimi: ICRA.birimTuru2, dosyaKapaliMi: false });
        if (!Array.isArray(l)) throw new Error('İcra dairesi listesi alınamadı');
        birimler = l.filter(function (b) { return b && b.birimId; }).map(function (b) { return { ad: metin(b.birimAdi), duz: daireDuzelt(b.birimAdi), birimId: String(b.birimId) }; });
      }
      const aranan = daireDuzelt(daire);
      if (!aranan) return null;
      /* Yazma yapan araçta benzer ada güvenilmez: birebir ad ya da yalnız "İCRA" sözcüğü eksik ad */
      const tek = function (l) { return l.length === 1 ? l[0] : null; };
      return tek(birimler.filter(function (b) { return b.duz === aranan; })) || tek(birimler.filter(function (b) { return b.duz === aranan + ' İCRA'; }));
    }
    async function dosyaBul(is) {
      const m = metin(is.dosyaNo).match(/^(\d{4})\/(\d+)$/);
      if (!m) return { atla: 'NUMARA', not: 'Dosya numarası yıl/sıra biçiminde değil.' };
      const birim = await birimBul(is.daire);
      if (!birim) return { atla: 'DAIRE', not: 'İcra dairesi UYAP\'taki daire listesinde birebir bulunamadı.' };
      const baglam = { dosyaNo: m[0], birimTuru2: ICRA.birimTuru2, birimId: birim.birimId, birimAdi: birim.ad, dosyaDurum: 'Açık' };
      const ara = async function (durumKod) {
        const r = await istek(UCLAR.ara, { dosyaDurumKod: durumKod, pageSize: 500, pageNumber: 1, dosyaYil: m[1], dosyaSira: m[2], birimId: birim.birimId, birimTuru2: ICRA.birimTuru2, birimTuru3: ICRA.birimTuru3 }, baglam);
        const l = (Array.isArray(r) && Array.isArray(r[0]) ? r[0] : []).filter(function (d) { return d && metin(d.dosyaNo) === m[0]; });
        /* Tür kodu yalnız aynı numarayla birden çok dosya çıkınca ayırt edicidir (abonelik dosyalarının kodu farklı olabilir) */
        return l.length > 1 ? l.filter(function (d) { return d.dosyaTurKod === ICRA.icraDosyasiTurKod; }) : l;
      };
      const uyan = await ara(0);
      if (!uyan.length) {
        const kapali = await ara(1);
        return kapali.length ? { atla: 'KAPALI', not: 'Dosya kapalı: ' + (metin(kapali[0].dosyaDurum) || 'Kapalı') + '.' } : { atla: 'BULUNAMADI', not: 'Dosya UYAP\'ta bulunamadı.' };
      }
      if (uyan.length > 1) return { atla: 'COK_DOSYA', not: 'Aynı numarayla birden çok dosya çıktı.' };
      if (uyan[0].dosyaTurKod === TALIMAT_TURU) return { atla: 'TALIMAT', not: 'Portal bu dosya türünde haciz talebine izin vermiyor.' };
      return { dosya: Object.assign(baglam, { dosyaId: uyan[0].dosyaId, dosyaDurum: metin(uyan[0].dosyaDurum) || 'Açık' }) };
    }
    async function borclulariAl(dosya) {
      const l = await istek(UCLAR.borclular, { dosyaId: dosya.dosyaId }, dosya);
      if (!Array.isArray(l)) throw new Error('Borçlu listesi alınamadı');
      return l.map(function (t) {
        const kisi = t.turu === 0 || (!t.kurumDVO && !!t.kisiTumDVO), ku = t.kurumDVO || {}, k = t.kisiTumDVO || {};
        const ad = kisi ? metin(metin(k.adi) + ' ' + metin(k.soyadi)) : metin(ku.kurumAdi), no = metin(kisi ? k.tcKimlikNo : ku.vergiNo);
        return { kisiKurumId: t.kisiKurumId, ad: ad, no: no, taraf: ad + (no ? ' - ' + no : '') };
      });
    }
    async function evraklariAl(dosya) {
      const hepsi = [];
      for (let s = 1; s <= EVRAK_SAYFASI; s++) {
        const v = await istek(UCLAR.evraklar, { dosyaId: dosya.dosyaId, pageNumber: s }, dosya);
        const t = v && v.tumEvraklar;
        if (!t || typeof t !== 'object') throw new Error('Evrak listesi alınamadı; aynı talebin gönderilip gönderilmediği denetlenemedi');
        Object.keys(t).forEach(function (g) { (Array.isArray(t[g]) ? t[g] : []).forEach(function (e) { hepsi.push(e); }); });
        if (!(Number(v.pageTotal) > s)) return hepsi;
      }
      throw new Error('Evrak listesi çok uzun; aynı talebin gönderilip gönderilmediği denetlenemedi');
    }
    function talepOku(dosya, evrak, baglam) {
      return mesguldeBekle(async function () {
        const y = await cagri(yolOneki() + UCLAR.belge + '?evrakId=' + encodeURIComponent(evrak.evrakId) + '&dosyaId=' + encodeURIComponent(dosya.dosyaId), { method: 'GET', credentials: 'include', headers: basliklar(baglam, 'application/octet-stream') });
        return talepIcerigi(await udfOku(await baytOku(y)));
      });
    }
    /* Talep evrakını UYAP'a ürettirir, içini istenenle karşılaştırır. Dönen baytlar olduğu gibi gönderilir */
    async function evrakUret(h) {
      const udf = await mesguldeBekle(async function () {
        return baytOku(await cagri(yolOneki() + UCLAR.evrakHazirla, { method: 'POST', credentials: 'include', headers: basliklar(h.baglam, 'application/json'), body: JSON.stringify({ dosyaId: h.dosya.dosyaId, filename: h.dosya.dosyaNo, kisiKurumId: h.borclu.kisiKurumId, talepBilgileri: JSON.stringify(h.talepler) }) }));
      });
      const tasinmazlar = h.talepler.filter(function (t) { return Number(t.talepKodu) === TALEP_KODU.tasinmaz; });
      const uyusmazlik = evrakUyusmazliklari(await udfOku(udf), { dosyaNo: h.dosya.dosyaNo, borcluAdi: h.borclu.ad, aracSayisi: h.talepler.length - tasinmazlar.length, tasinmazlar: tasinmazlar });
      if (uyusmazlik.length) throw new Error('UYAP\'ın ürettiği talep evrakı istenenle uyuşmadı, gönderilmedi: ' + uyusmazlik.join('; '));
      return udf;
    }

    /*
     * Dosyayı gönderime hazırlar. Dönen: { atla, not } (gönderilmeyecek), { ertele, not } (bugün yapılamaz) ya da
     * { hazir: true, ... }. Durması gereken hallerde { kod } fırlatır: OTURUM, CAPTCHA, KISIT, MASRAF.
     * secenek: { enCokTasinmaz, enCokMasraf, gecmis: [bu dosyanın gönderim kayıtları] }
     */
    async function hazirla(is, secenek) {
      const bugun = bugunSayisi(simdi()), notlar = [];
      const b1 = await dosyaBul(is);
      if (!b1.dosya) return b1;
      const dosya = b1.dosya, borclular = await borclulariAl(dosya), borclu = borcluSec(borclular, is.borclu);
      if (!borclu) return { atla: 'BORCLU', not: 'Listedeki borçlu, dosyanın borçlularıyla eşleşmedi (' + borclular.length + ' borçlu).' };
      const baglam = Object.assign({}, dosya, { borclu: borclu.taraf });
      /* Dosyanın kaydı borçlu borçlu ayrılır: ortak taşınmazda her borçlunun payı için ayrı talep gerekir */
      const kendi = [], baska = [], gonderilen = new Set();
      (secenek.gecmis || []).forEach(function (g) { (adEslesir(g.borcluAdi || g.borclu, borclu.ad) ? kendi : baska).push(g); });
      kendi.forEach(function (g) { (g.kimlikler || []).forEach(function (x) { gonderilen.add(x); }); });
      const sonTasinmaz = kendi.filter(function (g) { return (g.turler || []).indexOf('tasinmaz') !== -1; }).slice(-1)[0];

      let kesin = kesinlesmeBak(borclu, borclular.length, await istek(UCLAR.kesinlesenler, { dosyaId: dosya.dosyaId }, dosya));
      if (kesin === 'belirsiz') {
        const v = await istek(UCLAR.kesinlesme, { dosyaId: dosya.dosyaId, kisiKurumId: borclu.kisiKurumId }, baglam);
        if (v && typeof v.basarilimi === 'boolean') kesin = v.basarilimi ? 'kesin' : 'degil';
      }
      if (kesin !== 'kesin') return { atla: 'KESINLESMEMIS', not: kesin === 'degil' ? 'Takip bu borçlu için kesinleşmemiş.' : 'Takibin kesinleşip kesinleşmediği okunamadı.' };

      const denetim = evrakDenetle(await evraklariAl(dosya), bugun);
      /* Kendi kaydımıza göre bu dosyada sığmayan taşınmaz kaldıysa yeni talep serbesttir: aynı taşınmazı mal kimliği eler */
      const serbest = function (t) { return t === 'tasinmaz' && !!sonTasinmaz && sonTasinmaz.kalanTasinmaz > 0; };
      /* Şerh evrakı borçluyu yazmaz. Bu dosyada aynı tür haczi önce başka borçlu için bu araç istediyse, o günden sonraki şerh onundur */
      const baskasinin = function (t) {
        const ilk = Math.min.apply(null, baska.filter(function (g) { return (g.turler || []).indexOf(t) !== -1; }).map(function (g) { return bugunSayisi(g.zaman); }));
        return isFinite(ilk) && denetim.serhIlk[t] >= ilk;
      };
      let turler = is.turler.filter(function (t) {
        if (denetim.serh[t] === null || serbest(t) || baskasinin(t)) return true;
        notlar.push('Dosyada ' + (denetim.serh[t] > 0 ? gundenTarih(denetim.serh[t]) + ' tarihli ' : '') + TUR_ADI[t] + ' haciz şerhi evrakı zaten var.' +
          (borclular.length > 1 ? ' Dosyada ' + borclular.length + ' borçlu var; şerhin bu borçluya ait olup olmadığına elle bakın.' : ''));
        return false;
      });
      if (turler.length && denetim.yakin.length) {
        if (denetim.yakin.length > YAKIN_TALEP_EN_COK + borclular.length - 1) return { atla: 'YAKIN_TALEP', not: 'Son ' + YAKIN_TALEP_GUN + ' günde ' + denetim.yakin.length + ' haciz talebi gönderilmiş; elle bakın.' };
        for (const e of denetim.yakin) {
          let ic;
          try { ic = await talepOku(dosya, e, baglam); } catch (hata) { if (hata && hata.kod) throw hata; ic = { okundu: false }; }
          if (!ic.okundu) return { atla: 'YAKIN_TALEP', not: 'Son ' + YAKIN_TALEP_GUN + ' günde gönderilmiş bir haciz talebi var ama içeriği okunamadı; elle bakın.' };
          if (!ayniBorcluMu(ic, borclu)) continue;
          turler = turler.filter(function (t) {
            if (!ic[t] || serbest(t)) return true;
            const g = evrakGunu(e);
            notlar.push((g !== null ? gundenTarih(g) + ' tarihli' : 'Yakın tarihli') + ' haciz talebinde ' + TUR_ADI[t] + ' haczi zaten istenmiş.');
            return false;
          });
        }
      }
      if (!turler.length) return { atla: 'ZATEN_VAR', not: notlar.join(' ') };

      const govde = { dosyaId: dosya.dosyaId, kisiKurumId: borclu.kisiKurumId };
      /*
       * Aynı oturumda az önce (denemede) yapılmış mal sorgusu yinelenmez: ücretsiz hak korunur, denemede görülen mallar
       * istenir. UYAP her aramada dosyaya yeni bir kimlik verdiği için anahtara dosyaId konmaz (0.1.3'te bu yüzden tutmuyordu).
       */
      const sorguAnahtari = function (t) { return [daireDuzelt(dosya.birimAdi), dosya.dosyaNo, borclu.no, anahtar(borclu.ad), t].join('|'); };
      const elde = {};
      turler.forEach(function (t) { const s = sorgular.get(sorguAnahtari(t)); if (s && simdi() - s.an < SORGU_OMRU_MS) elde[t] = s.sonuc; });
      const unut = function () { turler.forEach(function (t) { sorgular.delete(sorguAnahtari(t)); }); };
      const sorgula = async function (t, uc, ek, coz) {
        if (elde[t]) return elde[t];
        const s = coz(await istek(uc, Object.assign({}, ek, govde), baglam));
        sorgular.set(sorguAnahtari(t), { an: simdi(), sonuc: s });
        return s;
      };
      const gereken = turler.filter(function (t) { return !elde[t]; }).length;
      if (gereken) {
        const hak = await istek(UCLAR.bakiye, { dosyaId: dosya.dosyaId }, dosya);
        if (!hak || typeof hak.sorguKalanIslemSayisi !== 'number') throw new Error('Kalan ücretsiz sorgu hakkı okunamadı; ücretli sorgu olmasın diye sorgu yapılmadı');
        if (hak.sorguKalanIslemSayisi < gereken) return { ertele: true, not: 'Bugünkü ücretsiz sorgu hakkı yetmiyor (kalan ' + hak.sorguKalanIslemSayisi + ', gereken ' + gereken + ').' };
      }

      let araclar = [], tasinmazlar = [], kalanTasinmaz = 0, kalanArac = 0;
      if (turler.indexOf('arac') !== -1) {
        const a = await sorgula('arac', UCLAR.arac, { pageIndex: 0 }, aracListesi);
        araclar = a.liste.filter(function (x) { return !gonderilen.has(aracKimligi(x)); });
        kalanArac = a.toplam - a.liste.length;
        if (!a.toplam) notlar.push('EGM sorgusunda araç çıkmadı.');
        else if (!araclar.length) notlar.push('Araçların hepsi için daha önce talep gönderilmiş.');
      }
      if (turler.indexOf('tasinmaz') !== -1) {
        const l = await sorgula('tasinmaz', UCLAR.tasinmaz, {}, tasinmazListesi);
        const yeni = l.filter(function (x) { return !gonderilen.has(tasinmazKimligi(x)); });
        tasinmazlar = yeni.slice(0, Math.min(PORTAL_TASINMAZ_SINIRI, secenek.enCokTasinmaz || PORTAL_TASINMAZ_SINIRI));
        kalanTasinmaz = yeni.length - tasinmazlar.length;
        if (!l.length) notlar.push('TAKBİS sorgusunda taşınmaz çıkmadı.');
        else if (!tasinmazlar.length) notlar.push('Taşınmazların hepsi için daha önce talep gönderilmiş.');
      }
      if (!araclar.length && !tasinmazlar.length) return { atla: 'MAL_YOK', not: notlar.join(' ') };

      const turListesi = await istek(UCLAR.talepTurleri, { dosyaId: dosya.dosyaId, islemTuru: 'haciz' }, baglam);
      const turBul = function (t) {
        const x = (Array.isArray(turListesi) ? turListesi : []).filter(function (y) { return y && metin(y.talepKodu) !== '' && Number(y.talepKodu) === TALEP_KODU[t]; })[0];
        if (!x) throw new Error('UYAP bu dosyada ' + TUR_ADI[t] + ' haczi talep türünü vermedi');
        if (metin(x.talepMasrafi) === '' || !isFinite(Number(x.talepMasrafi))) throw new Error('Talep masrafı okunamadı');
        return x;
      };
      const talepler = [];
      if (araclar.length) {
        const t = turBul('arac');
        if (!serhler) serhler = await istek(UCLAR.serhTurleri, {}, baglam);
        const serh = (Array.isArray(serhler) ? serhler : []).filter(function (x) { return x && metin(x.value) !== '' && Number(x.value) === HACIZ_SERHI; })[0];
        if (!serh || !/HACİZ/.test(buyuk(serh.name))) { serhler = null; throw new Error('Araç haczi şerh türü okunamadı'); }
        araclar.forEach(function (a) { talepler.push(aracTalebi(t, a, serh)); });
      }
      if (tasinmazlar.length) { const t = turBul('tasinmaz'); tasinmazlar.forEach(function (x) { talepler.push(tasinmazTalebi(t, x)); }); }
      talepler.forEach(function (t, i) { t.id = i; });
      const tutar = Math.round(talepler.reduce(function (s, t) { return s + Number(t.masraf); }, 0) * 100) / 100;
      if (tutar > (secenek.enCokMasraf || 0)) throw { kod: 'MASRAF', tutar: tutar, adet: talepler.length };

      let udf;
      try { udf = await evrakUret({ dosya: dosya, baglam: baglam, borclu: borclu, talepler: talepler }); }
      catch (e) {
        if (e && e.kod) throw e;
        unut();
        /* Denemeden kalan mal bilgisi UYAP'ta artık geçmiyor olabilir: dosya bir kez baştan, yeni sorguyla hazırlanır */
        if (gereken < turler.length) return hazirla(is, secenek);
        throw e;
      }

      if (kalanTasinmaz) notlar.push(kalanTasinmaz + ' taşınmaz bu talebe sığmadı.');
      if (kalanArac > 0) notlar.push('Sorgu ilk ' + (araclar.length) + ' aracı verdi; ' + kalanArac + ' araç daha var.');
      return {
        hazir: true, dosya: dosya, baglam: baglam, borclu: borclu, talepler: talepler, tutar: tutar, udf: udf, bugunku: denetim.bugunku, kalanTasinmaz: kalanTasinmaz, unut: unut,
        turler: (araclar.length ? ['arac'] : []).concat(tasinmazlar.length ? ['tasinmaz'] : []),
        araclar: araclar.map(aracYaz), tasinmazlar: tasinmazlar.map(tasinmazYaz),
        kimlikler: araclar.map(aracKimligi).concat(tasinmazlar.map(tasinmazKimligi)), not: notlar.join(' ')
      };
    }

    /* Geri çevrilen talebin evrakını aynı mallarla yeniden ürettirir. Mal sorgusu yapmaz, hiçbir şey göndermez */
    async function evrakYenile(h) { return Object.assign({}, h, { udf: await evrakUret(h) }); }

    /*
     * Talebi gönderir. Dönen sonuc: 'gonderildi' | 'reddedildi' | 'belirsiz'. "belirsiz": istek gitti ama UYAP'ın yanıtı
     * alınamadı; talep gönderilmiş olabilir. "reddedildi" imza: true ile gelirse UYAP imzayı kabul etmemiştir (an: isteğin
     * gittiği an). Bu işlev hiçbir koşulda isteği yinelemez.
     */
    async function gonder(h) {
      const evrakTuru = { tur: 'ICR_AVUKAT_PORTAL_HACIZ_TALEP', label: 'Haciz Talebi', mandatory: true, max: 1, ekEvrakMax: 2, sablonTurKodu: '', acceptTypeList: ['.udf', '.UDF'],
        ekEvrakAcceptTypeList: ['.udf', '.pdf', '.jpg', '.jpeg', '.png', '.tif', '.tiff', '.UDF', '.PDF', '.JPG', '.JPEG', '.PNG', '.TIF', '.TIFF'] };
      const f = new FormData();
      f.append('file_1', new File([h.udf], 'Talep.udf', { type: 'application/octet-stream', lastModified: simdi() }), 'Talep.udf');
      f.append('items', JSON.stringify([{ id: 1, evrakTuruOptionDVO: evrakTuru, tur: evrakTuru.tur, turAciklama: evrakTuru.label, mandatory: true, file: {}, path: 'C:/fakepath/Talep.udf', kullaniciEvrakAciklama: '', parentId: -1, isVekalet: false, isVekaletBilgiFormu: false, fileId: 1 }]));
      f.append('dosyaId', h.dosya.dosyaId);
      f.append('kisiKurumId', h.borclu.kisiKurumId);
      f.append('tutar', String(h.tutar));
      f.append('talepGrupId', HACIZ_GRUBU);
      f.append('talepBilgileri', JSON.stringify(h.talepler));
      if (h.tutar > 0) { f.append('vakifbankHesapBilgileri', 'null'); f.append('vakifbankOdemeIstekBilgileri', 'null'); f.append('smsSifre', 'null'); f.append('odemeTipi', ODEME_BAROBIRLIK); }

      const gecen = simdi() - sonIstek;
      if (sonIstek && gecen < aralik) await bekle(aralik - gecen);
      const gidis = sonIstek = simdi();
      istekSay++;
      let y, ham;
      try {
        const istekSozu = getir(yolOneki() + UCLAR.gonder, { method: 'POST', credentials: 'include', headers: basliklar(h.baglam), body: f });
        istekSozu.catch(function () { /* süre dolduktan sonra düşerse sessiz kalsın */ });
        y = await Promise.race([istekSozu, sureSiniri(GONDERIM_SURESI_MS)]);
        imzaProBak(y);
        if (y.status === 429 || y.status === 403) throw { kod: 'KISIT' };
        if (y.status === 401) throw { kod: 'OTURUM' };
        ham = await y.text();
      } catch (e) { if (e && e.kod) throw e; return { sonuc: 'belirsiz', mesaj: 'Gönderim isteğine yanıt alınamadı.' }; }
      let v;
      try { v = JSON.parse(ham); } catch (e) {
        if (/nosessionobject/i.test(ham)) throw { kod: 'OTURUM' };
        return { sonuc: 'belirsiz', mesaj: 'UYAP gönderime anlaşılır yanıt vermedi (durum ' + y.status + ').' };
      }
      if (v && v.type === 'success') return { sonuc: 'gonderildi', mesaj: duzMetin(v.message) || 'Talep evrakı gönderildi.' };
      const kod = v && v.errorCode, m = duzMetin(v && (v.error || v.message));
      if (ENGEL_KALIBI.test(buyuk(m))) throw { kod: 'KISIT', message: m.slice(0, 200) };
      if (CAPTCHA_KODLARI.indexOf(kod) !== -1) throw { kod: 'CAPTCHA' };
      if (OTURUM_KODLARI.indexOf(kod) !== -1) throw { kod: 'OTURUM' };
      if (kod === MESGUL_KODU) throw { kod: 'MESGUL' };
      if (m) {
        const imza = IMZA_KALIBI.test(buyuk(m));
        if (!imza) h.unut();   /* imza reddinin mallarla ilgisi yok: sorgu sonucu geçerli kalır */
        return { sonuc: 'reddedildi', imza: imza, an: gidis, mesaj: m.slice(0, 300) };
      }
      return { sonuc: 'belirsiz', mesaj: 'UYAP gönderime tanınmayan bir yanıt verdi (durum ' + y.status + ').' };
    }

    /* Belirsiz gönderimden sonra: evrak listesinde bugün tarihli haciz talebi arttı mı */
    async function gonderildiMi(h) { return evrakDenetle(await evraklariAl(h.dosya), bugunSayisi(simdi())).bugunku > h.bugunku; }

    return {
      ad: 'UYAP Avukat Portal (İmza Pro üzerinden)', sahte: false, hazirla: hazirla, evrakYenile: evrakYenile, gonder: gonder, gonderildiMi: gonderildiMi,
      aralikAyarla: function (ms) { aralik = Math.max(3000, ms); }, istekSayisi: function () { return istekSay; }
    };
  }

  kok.HacizBaglanti = {
    gercek: gercek, UCLAR: UCLAR, TUR_ADI: TUR_ADI, metin: metin, buyuk: buyuk, anahtar: anahtar, gunSayisi: gunSayisi, bugunSayisi: bugunSayisi, adEslesir: adEslesir, borcluSec: borcluSec,
    kesinlesmeBak: kesinlesmeBak, evrakSinifi: evrakSinifi, evrakDenetle: evrakDenetle, udfVerisi: udfVerisi, duzUdfMi: duzUdfMi, talepIcerigi: talepIcerigi, ayniBorcluMu: ayniBorcluMu, evrakUyusmazliklari: evrakUyusmazliklari,
    aracTalebi: aracTalebi, tasinmazTalebi: tasinmazTalebi, aracKimligi: aracKimligi, tasinmazKimligi: tasinmazKimligi, aracListesi: aracListesi, tasinmazListesi: tasinmazListesi
  };
})(typeof window !== 'undefined' ? window : globalThis);


  /* ===== motor.js (eklenti 0.1.4, değiştirilmeden) ===== */
/*
 * UYAP Haciz Talebi: motor
 *
 * Listeyi sıraya koyar, dosyaları birer birer ve yavaş işler, her gönderimin kaydını tutar.
 *
 * Hız kuralı: iki bekleme de panelden ayarlanır ve ikisinin de varsayılanı 8 saniyedir (kullanıcının seçimi, 0.1.1):
 * bir dosya bitince ötekine geçmeden önceki bekleme ve bir dosyanın istekleri arasındaki bekleme. Ayrıca günde 20 dosya,
 * yalnız hafta içi 09.00-17.30. UYAP'ın yayımladığı bir sayısal sınır yoktur; bu ayarlar engellenmeyeceğinin güvencesi
 * değildir. Motor kendini gizlemez, engel ya da doğrulama işareti görünce durur ve kendiliğinden yeniden başlamaz.
 *
 * Çifte gönderim kuralı: gönderim isteği atılmadan önce satır "gonderiliyor" diye kaydedilir. O sırada sekme kapanırsa
 * satır açılışta "belirsiz" olur. Belirsiz satır hiçbir koşulda kendiliğinden yeniden gönderilmez. Kayıt yazılamıyorsa
 * gönderilmez, motor durur.
 *
 * Kendiliğinden yinelenen tek gönderim, UYAP'ın açıkça imza nedeniyle geri çevirdiğidir: talep oluşmamıştır, evrak
 * listesine de bakıldıktan sonra bir kez daha gönderilir (yenidenGonder).
 */
(function (kok) {
  'use strict';

  const VARSAYILAN = { aralikSn: 8, istekSn: 8, gunluk: 20, enCokTasinmaz: 5, enCokMasraf: 0 };
  const SINIR = { aralikSn: [3, 1800], istekSn: [3, 60], gunluk: [1, 40], enCokTasinmaz: [1, 5], enCokMasraf: [0, 10000] };
  const DOSYA_ISTEGI = 9;                /* tek tür mal isteyen bir dosyanın istek sayısı (süre tahmini için; ilk dosyada iki istek fazladır) */
  const MESAI = { bas: 9 * 60, bit: 17 * 60 + 30 };
  const ARDARDA_HATA = 3;
  const DOGRULAMA_BEKLEMESI = [20000, 40000];
  const ADIM_MS = 5000;
  /*
   * İmza reddinin 29.12.2026'da ölçülen düzeni (on gerçek gönderim): ilk gönderim ve öncekinden en az 76 saniye sonra
   * gidenler geri çevrildi, 30-46 saniye sonra gidenler kabul edildi; retten sonra gidenler de buna dahil (üçte üç). Olası
   * neden İmza Pro'da e-imza oturumunun boşta kapanmasıdır, doğrulanmadı. İkinci gönderim kabul görülen aralığa denk
   * getirilir: evrak, geri çevrilen gönderimden 27 saniye sonra yeniden hazırlanır, en az 3 saniye sonra gönderilir.
   */
  const YENIDEN_HAZIRLA_MS = 27000, IMZA_ARASI_SN = 45;

  const NEDEN = {
    BITTI: 'Liste bitti.',
    DENEME: 'Deneme bitti; hiçbir talep gönderilmedi. "Sonucu indir" ile bütün dosyaların sonucuna bakın, göndermek için "Başlat"a basın.',
    ERTELENEN: 'Bugün yapılabilecek dosya kalmadı. Ücretsiz sorgu hakkı bitmiş dosyalar yarına kaldı; yarın "Sürdür"e basın.',
    DURAKLATILDI: 'Duraklatıldı.',
    GUNLUK: 'Bugünün dosya sınırı doldu. Yarın İmza Pro\'ya girip "Sürdür"e basın.',
    MESAI: 'Araç yalnız hafta içi 09.00-17.30 arasında gönderir.',
    KONTROL: 'İlk talep gönderildi. UYAP\'ta dosyanın Evrak sekmesinden talebi açıp kontrol edin; doğruysa "Kontrol ettim, sürdür"e basın.',
    OTURUM: 'UYAP oturumu kapanmış. İmza Pro\'ya yeniden girip "Sürdür"e basın.',
    CAPTCHA: 'UYAP güvenlik doğrulaması istiyor. Doğrulamayı UYAP ekranında kendiniz yapın, sonra "Sürdür"e basın.',
    KISIT: 'UYAP isteği reddetti ya da erişimi kısıtladı. Bugün yeniden başlatmayın; UYAP ekranındaki uyarıyı okuyun.',
    MESGUL: 'Aynı hesapla başka bir sorgu çalışıyor. O bitince "Sürdür"e basın.',
    MASRAF: 'Talep için masraf çıktı, gönderilmedi.',
    BELIRSIZ: 'Son gönderimin sonucu belirsiz. UYAP İşlemlerim\'den talebin gidip gitmediğine bakmadan sürdürmeyin.',
    HATA: 'Art arda ' + ARDARDA_HATA + ' dosyada hata oldu. Nedenlerine bakmadan sürdürmeyin.',
    IMZA: 'UYAP aynı talebi iki kez imza nedeniyle geri çevirdi, öteki dosyalara geçilmedi. İmza Pro\'da elle bir evrak gönderip e-imzanın çalıştığına bakın, sonra listeyi yeniden yükleyip başlatın.',
    KAYIT: 'Kayıt tarayıcıya yazılamadığı için araç durdu; neyin gittiği kaydedilmeden göndermez. Sayfayı yenileyip yeniden deneyin.',
    KILIT: 'Araç başka bir sekmede çalışıyor.'
  };
  const DURUM_ADI = { bekliyor: 'Bekliyor', hazirlaniyor: 'Hazırlanıyor', gonderiliyor: 'Gönderiliyor', denendi: 'HAZIR (DENEME, GÖNDERİLMEDİ)', gonderildi: 'GÖNDERİLDİ', atlandi: 'GÖNDERİLMEDİ', hata: 'HATA', belirsiz: 'BELİRSİZ: ELLE BAKIN' };
  const ATLAMA_ADI = {
    NUMARA: 'Dosya numarası hatalı', DAIRE: 'Daire bulunamadı', BULUNAMADI: 'Dosya bulunamadı', KAPALI: 'Dosya kapalı', COK_DOSYA: 'Birden çok dosya', BORCLU: 'Borçlu eşleşmedi',
    TALIMAT: 'Bu dosya türünde haciz talebi yok', KESINLESMEMIS: 'Kesinleşmemiş', ZATEN_VAR: 'Haciz ya da talep zaten var', YAKIN_TALEP: 'Yakın tarihli talep var, elle bakın', MAL_YOK: 'İstenecek mal çıkmadı'
  };
  const TUR_YAZ = { arac: 'Araç', tasinmaz: 'Taşınmaz' };

  function metin(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function buyuk(v) { return metin(v).toLocaleUpperCase('tr'); }
  function iki(n) { return ('0' + n).slice(-2); }
  function gunYaz(ms) { const d = new Date(ms); return iki(d.getDate()) + '.' + iki(d.getMonth() + 1) + '.' + d.getFullYear(); }
  function zamanYaz(ms) { if (!ms) return ''; const d = new Date(ms); return gunYaz(ms) + ' ' + iki(d.getHours()) + '.' + iki(d.getMinutes()); }
  function para(n) { return (Math.round(n * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL'; }
  /* "X 1. İcra Dairesi", "X 1. İcra Müdürlüğü" ve "X 1. İcra" aynı dairedir: listeler farklı yazsa da gönderim kaydı eşleşir */
  function dosyaAnahtari(i) { return buyuk(i.daire).replace(/^T\.? ?C\.? /, '').replace(/MÜDÜRLÜĞÜ|DAİRESİ/g, '').trim().replace(/ İCRA$/, '').replace(/[^A-ZÇĞİÖŞÜ0-9]/g, '') + '|' + metin(i.dosyaNo); }
  function mesaideMi(ms) { const d = new Date(ms), dk = d.getHours() * 60 + d.getMinutes(); return d.getDay() >= 1 && d.getDay() <= 5 && dk >= MESAI.bas && dk < MESAI.bit; }
  function ayarDuzelt(a) {
    const s = {};
    Object.keys(VARSAYILAN).forEach(function (k) {
      const ham = a && a[k] !== '' && a[k] !== null && a[k] !== undefined ? Number(String(a[k]).replace(',', '.')) : NaN;
      s[k] = isFinite(ham) ? Math.min(SINIR[k][1], Math.max(SINIR[k][0], ham)) : VARSAYILAN[k];
    });
    s.gunluk = Math.round(s.gunluk); s.enCokTasinmaz = Math.round(s.enCokTasinmaz);
    return s;
  }
  /* Bu ayarla bir dosyanın yaklaşık süresi (saniye): istekler arası beklemeler + öteki dosyaya geçiş + yanıt başına bir saniye (varsayım) */
  function dosyaSuresi(a) { return Math.round((DOSYA_ISTEGI - 1) * a.istekSn + Math.max(a.aralikSn, a.istekSn) + DOSYA_ISTEGI); }

  /*
   * Liste satırlarını işe çevirir. Beş sütunun hepsi zorunludur; özellikle "Gönderilsin mi" yoksa liste hiç alınmaz ki
   * yanlışlıkla yüklenen başka bir Excel'in (ör. ana Excel) bütün dosyalarına talep gitmesin.
   */
  const SUTUN = { daire: /^(?:İCRA DAİRESİ|BİRİM)$/, no: /^(?:DOSYA NO|ESAS NO|ESASNO)$/, borclu: /^BORÇLU(?: ADI)?$/, tur: /^HACİZ TÜRÜ$/, gonder: /^GÖNDERİLSİN Mİ\??$/ };
  function isleriCikar(satirlar) {
    const sonuc = { isler: [], hayir: 0, bos: 0, hatali: [], eksik: null };
    let bas = -1, yer = null;
    for (let i = 0; i < Math.min(10, (satirlar || []).length) && bas === -1; i++) {
      const h = (satirlar[i] || []).map(buyuk), y = {};
      Object.keys(SUTUN).forEach(function (k) { y[k] = h.findIndex(function (x) { return SUTUN[k].test(x); }); });
      if (y.no !== -1 && y.gonder !== -1) { bas = i; yer = y; }
      else if (!sonuc.eksik && y.no !== -1) sonuc.eksik = ['Gönderilsin mi'];
    }
    if (bas === -1) { if (!sonuc.eksik) sonuc.eksik = ['Dosya No', 'Gönderilsin mi']; return sonuc; }
    const AD = { daire: 'İcra Dairesi', no: 'Dosya No', borclu: 'Borçlu', tur: 'Haciz Türü', gonder: 'Gönderilsin mi' };
    const yok = Object.keys(SUTUN).filter(function (k) { return yer[k] === -1; });
    if (yok.length) { sonuc.eksik = yok.map(function (k) { return AD[k]; }); return sonuc; }
    sonuc.eksik = null;
    const gorulen = new Set();
    satirlar.slice(bas + 1).forEach(function (r, n) {
      r = r || [];
      const no = metin(r[yer.no]), g = buyuk(r[yer.gonder]), t = buyuk(r[yer.tur]);
      if (!no && !metin(r[yer.borclu])) return;
      if (g === 'HAYIR') { sonuc.hayir++; return; }
      if (g !== 'EVET') { sonuc.bos++; return; }
      const is = { daire: metin(r[yer.daire]), dosyaNo: no, borclu: metin(r[yer.borclu]), turler: [] };
      if (/ARAÇ/.test(t)) is.turler.push('arac');
      if (/TAŞINMAZ/.test(t)) is.turler.push('tasinmaz');
      const k = dosyaAnahtari(is) + '|' + buyuk(is.borclu);
      if (!/^\d{4}\/\d+$/.test(no) || !is.daire || !is.borclu || !is.turler.length || gorulen.has(k)) { sonuc.hatali.push(bas + 2 + n); return; }
      gorulen.add(k); sonuc.isler.push(is);
    });
    return sonuc;
  }

  /*
   * o: { baglanti, ayar, durum, gecmis, kaydet(durum), gecmisKaydet(gecmis), bildir(), simdi(), bekle(ms), kilit: { al, tazele, birak } }
   */
  function olustur(o) {
    const B = o.baglanti, simdi = o.simdi || function () { return Date.now(); };
    const bekle = o.bekle || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const bildir = o.bildir || function () {}, kilit = o.kilit || { al: async function () { return true; }, tazele: async function () {}, birak: async function () {} };
    let ayar = ayarDuzelt(o.ayar), calisiyor = false, dongude = false, denemede = false, ardArda = 0, simdikiAdim = '';
    const d = Object.assign({ isler: [], gun: '', islenen: 0, denenen: 0, sonBitis: 0, onayli: {}, kontrol: null, durma: null, sonNo: 0 }, o.durum || {});
    const gecmis = Array.isArray(o.gecmis) ? o.gecmis : [];
    /* Yarım kalmış satırlar: hazırlanan yeniden sıraya girer, gönderilmekte olan belirsizdir */
    d.isler.forEach(function (i) {
      if (i.durum === 'hazirlaniyor') i.durum = 'bekliyor';
      if (i.durum === 'gonderiliyor') { i.durum = 'belirsiz'; i.not = 'Gönderim sürerken sayfa kapandı ya da yenilendi. Talebin gidip gitmediğine UYAP İşlemlerim\'den bakın; araç bu dosyaya yeniden göndermez.'; }
    });
    B.aralikAyarla(ayar.istekSn * 1000);

    async function yaz(is) { try { await is(); } catch (e) { throw { kod: 'KAYIT', message: metin(e && e.message) }; } }
    async function kaydet() { if (o.kaydet) await yaz(function () { return o.kaydet(d); }); }
    function gunDenetle() { const g = gunYaz(simdi()); if (d.gun !== g) { d.gun = g; d.islenen = 0; d.denenen = 0; } }
    /* Deneme ile gönderim günlük sınırı ayrı ayrı sayar */
    function say(n) { const s = denemede ? 'denenen' : 'islenen'; d[s] = Math.max(0, (d[s] || 0) + n); }
    function dur(kod, ek) { calisiyor = false; d.durma = { kod: kod, metin: NEDEN[kod] + (ek ? ' ' + ek : ''), an: simdi() }; }
    function siradaki() { return d.isler.filter(function (i) { return i.durum === 'bekliyor' && i.ertelendi !== d.gun; })[0] || null; }
    function dosyaGecmisi(is) { const k = dosyaAnahtari(is); return gecmis.filter(function (g) { return dosyaAnahtari(g) === k; }); }

    function yukle(isler) {
      const r = { eklenen: 0, yinelenen: 0, listede: 0, gonderilmis: 0, cikan: 0 };
      const anahtar = function (i) { return dosyaAnahtari(i) + '|' + buyuk(i.borclu); };
      /* Sıra, son yüklenen listedir: önceki listeden bekleyen ama yenisinde EVET olmayan dosyaya talep gitmez */
      const bekleyen = new Map();
      d.isler = d.isler.filter(function (i) { if (i.durum !== 'bekliyor' && i.durum !== 'denendi') return true; bekleyen.set(anahtar(i), i); return false; });
      isler.forEach(function (y) {
        const k = anahtar(y), b = bekleyen.get(k);
        if (b) { bekleyen.delete(k); if (b.turler.join() !== y.turler.join()) b.durum = 'bekliyor'; b.turler = y.turler.slice(); d.isler.push(b); r.listede++; return; }
        /* Aynı dosyanın birden çok satırı olabilir (kalan taşınmazlar için ikinci talep): son satır geçerlidir */
        const e = d.isler.filter(function (i) { return anahtar(i) === k; }).slice(-1)[0];
        /* Gönderilmiş dosya yalnız bu talebe sığmayan taşınmazı kaldıysa yeniden sıraya girer; belirsiz dosya hiç girmez */
        if (e && e.durum === 'belirsiz') { r.gonderilmis++; return; }
        if (e && e.durum === 'gonderildi' && !(e.kalanTasinmaz > 0 && y.turler.indexOf('tasinmaz') !== -1)) { r.gonderilmis++; return; }
        const yeni = { id: ++d.sonNo, daire: y.daire, dosyaNo: y.dosyaNo, borclu: y.borclu, turler: e && e.durum === 'gonderildi' ? ['tasinmaz'] : y.turler.slice(), durum: 'bekliyor', not: '' };
        if (e && e.durum !== 'gonderildi') { d.isler.splice(d.isler.indexOf(e), 1, yeni); r.yinelenen++; } else { d.isler.push(yeni); r.eklenen++; }
      });
      r.cikan = bekleyen.size;
      if (r.eklenen || r.yinelenen || r.cikan) d.durma = null;
      return r;
    }

    function hataliDurma(is, e) {
      is.durum = 'bekliyor'; say(-1);
      if (e.kod === 'MASRAF') dur('MASRAF', is.dosyaNo + ' için ' + e.adet + ' malın masrafı ' + para(e.tutar) + '. Bu tutar İmza Pro bakiyesinden kesilir. Kabul ediyorsanız "Talep başına en çok masraf" alanına yazıp sürdürün.');
      else dur(NEDEN[e.kod] ? e.kod : 'HATA', e.message);
    }

    /* Önce kayda "gonderiliyor" yazar, sonra gönderir. null: motor durdu, satır sıraya döndü */
    async function gonderBir(is, h) {
      is.durum = 'gonderiliyor'; is.zaman = simdi(); simdikiAdim = 'gönderiliyor';
      try { await kaydet(); } catch (e) { is.durum = 'bekliyor'; is.zaman = 0; say(-1); throw e; }
      bildir();
      try { return await B.gonder(h); }
      catch (e) {
        if (e && e.kod) { is.zaman = 0; hataliDurma(is, e); await kaydet(); return null; }
        return { sonuc: 'belirsiz', mesaj: metin(e && e.message) };
      }
    }

    /*
     * İmza reddinden sonra: evrak listesinde yeni talep oluşmadığına bakar, evrakı yeniden hazırlatır, talebi bir kez daha
     * gönderir. Dönen sonuç ilk gönderiminki gibi işlenir; null: motor durdu, satırın durumu yazıldı.
     */
    async function yenidenGonder(is, h, ret) {
      const olmadi = function (neden) { return { sonuc: 'reddedildi', mesaj: ret.mesaj + ' ' + neden }; };
      /* Geri çevrilen talepte ödeme alınıp alınmadığı bilinmiyor */
      if (h.tutar > 0) return olmadi('Masraflı talep kendiliğinden yeniden gönderilmez.');
      /* Şu an giden bir istek yok: sayfa bu arada kapanırsa satır belirsiz olmaz, sıraya döner */
      is.durum = 'hazirlaniyor'; is.zaman = 0; simdikiAdim = 'imza nedeniyle geri çevrildi, yarım dakika içinde yeniden gönderilecek';
      await kaydet(); bildir();
      /* İstekler arası bekleme uzun ayarlanmış olsa da ikinci gönderim aynı aralığa yetişir */
      B.aralikAyarla(SINIR.istekSn[0] * 1000);
      try {
        let gitmis = false, yeni = null;
        try {
          gitmis = await B.gonderildiMi(h);
          while (!gitmis && calisiyor && simdi() < ret.an + YENIDEN_HAZIRLA_MS) await bekle(Math.min(ret.an + YENIDEN_HAZIRLA_MS - simdi(), ADIM_MS));
          if (!gitmis && calisiyor) { await kilit.tazele(); yeni = await B.evrakYenile(h); }
        } catch (e) {
          if (e && e.kod) { hataliDurma(is, e); await kaydet(); return null; }
          return olmadi('Yeniden gönderilemedi: ' + (metin(e && e.message) || 'bilinmeyen hata'));
        }
        if (gitmis) {
          is.durum = 'belirsiz'; is.zaman = ret.an;
          is.not = 'UYAP talebi geri çevirdiğini bildirdi ama dosyanın evrak listesinde bugün tarihli yeni bir haciz talebi var. UYAP\'tan bakın; araç bu dosyaya yeniden göndermez.';
          dur('BELIRSIZ', 'Dosya: ' + is.dosyaNo + '.'); await kaydet(); return null;
        }
        if (!calisiyor) { is.durum = 'bekliyor'; is.not = 'UYAP ilk gönderimi imza nedeniyle geri çevirdi; yeniden gönderilmeden duraklatıldı.'; say(-1); await kaydet(); return null; }
        is.not = [h.not, 'UYAP ilk gönderimi imza nedeniyle geri çevirdi, talep yeniden gönderildi.'].filter(Boolean).join(' ');
        const r = await gonderBir(is, yeni);
        if (r && r.imza) { r.ara = Math.round((r.an - ret.an) / 1000); r.mesaj += ' İki kez gönderildi (' + r.ara + ' saniye arayla), ikisi de geri çevrildi.'; }
        return r;
      } finally { B.aralikAyarla(ayar.istekSn * 1000); }
    }

    async function isle(is) {
      say(1); d.durma = null;
      is.durum = 'hazirlaniyor'; is.not = ''; simdikiAdim = 'hazırlanıyor';
      await kaydet(); bildir();
      let h;
      try {
        /* Denemede masraf sınırı durdurmaz: amaç masrafı da görmektir */
        h = await B.hazirla(is, { enCokTasinmaz: ayar.enCokTasinmaz, enCokMasraf: denemede ? Infinity : ayar.enCokMasraf, gecmis: dosyaGecmisi(is) });
      } catch (e) {
        if (e && e.kod) hataliDurma(is, e);
        else {
          is.durum = 'hata'; is.not = metin(e && e.message) || 'Bilinmeyen hata';
          if (++ardArda >= ARDARDA_HATA) dur('HATA');
        }
        await kaydet(); return;
      }
      if (h.atla) { is.durum = 'atlandi'; is.kod = h.atla; is.not = h.not || ''; ardArda = 0; await kaydet(); return; }
      if (h.ertele) { is.durum = 'bekliyor'; is.ertelendi = d.gun; is.not = h.not || ''; await kaydet(); return; }
      /* Deneme burada biter: gönderim koduna hiç girilmez */
      if (denemede) {
        ardArda = 0; is.durum = 'denendi'; is.araclar = h.araclar; is.tasinmazlar = h.tasinmazlar; is.masraf = h.tutar; is.kalanTasinmaz = h.kalanTasinmaz;
        is.not = [h.not, h.tutar > ayar.enCokMasraf ? 'Masraf ' + para(h.tutar) + ': göndermek için "Talep başına en çok masraf" sınırını yükseltin.' : ''].filter(Boolean).join(' ');
        await kaydet(); return;
      }
      /* Hazırlık sırasında "Duraklat"a basıldıysa gönderilmez */
      if (!calisiyor) { is.durum = 'bekliyor'; say(-1); await kaydet(); return; }

      is.araclar = h.araclar; is.tasinmazlar = h.tasinmazlar; is.masraf = h.tutar; is.kalanTasinmaz = h.kalanTasinmaz; is.not = h.not;
      let r = await gonderBir(is, h), dogrulama = 'UYAP yanıtı';
      if (r && r.sonuc === 'reddedildi' && r.imza) r = await yenidenGonder(is, h, r);
      if (!r) return;
      if (r.sonuc === 'belirsiz') {
        simdikiAdim = 'gönderim doğrulanıyor';
        for (const ms of DOGRULAMA_BEKLEMESI) {
          bildir(); await bekle(ms);
          try { if (await B.gonderildiMi(h)) { r = { sonuc: 'gonderildi', mesaj: r.mesaj }; dogrulama = 'Evrak listesi'; break; } } catch (e) { /* denetlenemedi: belirsiz kalır */ }
        }
      }
      if (r.sonuc === 'gonderildi') {
        ardArda = 0; is.durum = 'gonderildi'; is.mesaj = r.mesaj; is.dogrulama = dogrulama;
        gecmis.push({ zaman: is.zaman, daire: is.daire, dosyaNo: is.dosyaNo, borclu: is.borclu, borcluAdi: h.borclu.ad, turler: h.turler, araclar: h.araclar, tasinmazlar: h.tasinmazlar, kimlikler: h.kimlikler, kalanTasinmaz: h.kalanTasinmaz, masraf: h.tutar, mesaj: r.mesaj, dogrulama: dogrulama });
        if (o.gecmisKaydet) await yaz(function () { return o.gecmisKaydet(gecmis); });
        const yeni = h.turler.filter(function (t) { return !d.onayli[t]; });
        if (yeni.length) { d.kontrol = { id: is.id, dosya: is.daire + ' ' + is.dosyaNo, turler: yeni }; dur('KONTROL', 'Dosya: ' + is.dosyaNo + ' (' + yeni.map(function (t) { return TUR_YAZ[t].toLocaleLowerCase('tr'); }).join(' ve ') + ' haczi).'); }
      } else if (r.sonuc === 'reddedildi') {
        is.durum = 'hata'; is.not = 'UYAP talebi kabul etmedi: ' + r.mesaj; is.zaman = 0;
        /* İki kez imza reddi: aynı şey öteki dosyalarda da olur, denemeye devam edilmez */
        if (r.imza) dur('IMZA', 'Dosya: ' + is.dosyaNo + '.' + (r.ara > IMZA_ARASI_SN ? ' İki gönderim arası ' + r.ara + ' saniye sürdü; İmza Pro sekmesi arka planda kaldıysa önde tutun.' : ''));
        else if (++ardArda >= ARDARDA_HATA) dur('HATA');
      } else { is.durum = 'belirsiz'; is.not = r.mesaj + ' Evrak listesinde de görünmedi. UYAP İşlemlerim\'den bakın; araç bu dosyaya yeniden göndermez.'; dur('BELIRSIZ', 'Dosya: ' + is.dosyaNo + '.'); }
      await kaydet();
    }

    /* deneme === true: her dosya gönderime hazırlanır, hiçbir talep gönderilmez */
    async function baslat(deneme) {
      if (dongude || d.kontrol) return false;
      gunDenetle();
      let aldi;
      try { aldi = await kilit.al(); } catch (e) { dur('KAYIT', metin(e && e.message)); bildir(); return false; }
      if (!aldi) { dur('KILIT'); bildir(); return false; }
      dongude = true; calisiyor = true; denemede = deneme === true; ardArda = 0; d.durma = null;
      /* Gönderime geçilince denenmiş dosyalar baştan denetlenir: arada durum değişmiş olabilir */
      if (!denemede) d.isler.forEach(function (i) { if (i.durum === 'denendi') { i.durum = 'bekliyor'; i.not = ''; i.araclar = i.tasinmazlar = undefined; i.masraf = undefined; } });
      try {
        while (calisiyor) {
          gunDenetle();
          const is = siradaki();
          const kalanVar = d.isler.some(function (i) { return i.durum === 'bekliyor'; });
          if (!is) { if (denemede) dur('DENEME', kalanVar ? 'Ücretsiz sorgu hakkı yetmeyen dosyalar denenemedi; notlarına bakın.' : ''); else dur(kalanVar ? 'ERTELENEN' : 'BITTI'); break; }
          if (!mesaideMi(simdi())) { dur('MESAI'); break; }
          if (denemede && d.denenen >= ayar.gunluk) { dur('DENEME', 'Günlük sınır kadar dosya denendi.'); break; }
          if (!denemede && d.islenen >= ayar.gunluk) { dur('GUNLUK'); break; }
          /* Bekleme dosya bitince başlar ve kayda yazılır: sayfa yenilense de kalan süre beklenir. Ayar sürerken değişirse hemen geçerli olur */
          const kalan = d.sonBitis ? d.sonBitis + ayar.aralikSn * 1000 - simdi() : 0;
          if (kalan > 0) { simdikiAdim = 'bekliyor'; bildir(); await bekle(Math.min(kalan, ADIM_MS)); await kilit.tazele(); continue; }
          await isle(is);
          d.sonBitis = simdi(); await kaydet();
          await kilit.tazele();
          bildir();
        }
      } catch (e) { dur(e && NEDEN[e.kod] ? e.kod : 'HATA', metin(e && e.message)); }
      finally {
        dongude = false; calisiyor = false; simdikiAdim = '';
        try { await kaydet(); await kilit.birak(); } catch (e) { dur('KAYIT', metin(e && e.message)); }
        bildir();
      }
      return true;
    }

    function durum() {
      const s = { toplam: d.isler.length, bekliyor: 0, denendi: 0, gonderildi: 0, atlandi: 0, hata: 0, belirsiz: 0 };
      d.isler.forEach(function (i) { if (i.durum === 'hazirlaniyor' || i.durum === 'gonderiliyor') s.bekliyor++; else s[i.durum]++; });
      gunDenetle();
      const bugunKalan = Math.max(0, ayar.gunluk - d.islenen);
      s.gonderilecek = s.bekliyor + s.denendi;
      return Object.assign(s, {
        calisiyor: dongude, deneme: dongude && denemede, duruyor: dongude && !calisiyor, adim: simdikiAdim, kontrol: d.kontrol, durma: d.durma, islenen: d.islenen, bugunKalan: bugunKalan,
        siradakiSn: dongude && d.sonBitis ? Math.max(0, Math.ceil((d.sonBitis + ayar.aralikSn * 1000 - simdi()) / 1000)) : 0,
        simdiki: d.isler.filter(function (i) { return i.durum === 'hazirlaniyor' || i.durum === 'gonderiliyor'; })[0] || null,
        kalanIsGunu: s.gonderilecek ? (bugunKalan > 0 ? 1 : 0) + Math.ceil(Math.max(0, s.gonderilecek - bugunKalan) / ayar.gunluk) : 0
      });
    }

    function sonucSayfalari() {
      const bas = ['Sıra', 'İcra Dairesi', 'Dosya No', 'Borçlu', 'İstenen Haciz', 'Sonuç', 'Gönderim Zamanı', 'Talepteki Araçlar', 'Talepteki Taşınmazlar', 'Masraf (TL)', 'UYAP Mesajı', 'Doğrulama', 'Not'];
      const satir = d.isler.map(function (i, n) {
        const sonuc = i.durum === 'atlandi' ? DURUM_ADI.atlandi + ': ' + (ATLAMA_ADI[i.kod] || i.kod) : DURUM_ADI[i.durum] || i.durum;
        return [n + 1, i.daire, i.dosyaNo, i.borclu, i.turler.map(function (t) { return TUR_YAZ[t]; }).join(' + '), sonuc, i.durum === 'gonderildi' || i.durum === 'belirsiz' ? zamanYaz(i.zaman) : '',
          (i.araclar || []).join(' / '), (i.tasinmazlar || []).join(' / '), typeof i.masraf === 'number' ? i.masraf : '', i.mesaj || '', i.dogrulama || '', i.not || ''];
      });
      const kb = ['Gönderim Zamanı', 'İcra Dairesi', 'Dosya No', 'Borçlu', 'Haciz', 'Araçlar', 'Taşınmazlar', 'Sığmayan Taşınmaz', 'Masraf (TL)', 'UYAP Mesajı', 'Doğrulama'];
      const kayit = gecmis.map(function (g) { return [zamanYaz(g.zaman), g.daire, g.dosyaNo, g.borclu, g.turler.map(function (t) { return TUR_YAZ[t]; }).join(' + '), g.araclar.join(' / '), g.tasinmazlar.join(' / '), g.kalanTasinmaz || 0, g.masraf, g.mesaj, g.dogrulama]; });
      return [
        { ad: 'Haciz Talebi Sonuçları', satirlar: [bas].concat(satir), baslikSatirlari: [0], genislikler: [6, 32, 14, 34, 17, 34, 17, 40, 60, 11, 44, 14, 60], dondur: true, filtre: true },
        { ad: 'Gönderim Kaydı', satirlar: [kb].concat(kayit), baslikSatirlari: [0], genislikler: [17, 32, 14, 34, 17, 40, 60, 12, 11, 44, 14], dondur: true, filtre: true }
      ];
    }

    return {
      yukle: yukle, baslat: baslat, durum: durum, sonucSayfalari: sonucSayfalari, kaydet: kaydet,
      duraklat: function () { if (calisiyor) { dur('DURAKLATILDI'); bildir(); } },
      kontrolOnayla: function () { if (d.kontrol) { d.kontrol.turler.forEach(function (t) { d.onayli[t] = true; }); d.kontrol = null; d.durma = null; } },
      temizle: function () { if (dongude) return false; d.isler = []; d.durma = null; d.kontrol = null; return true; },
      ayarla: function (a) { ayar = ayarDuzelt(Object.assign({}, ayar, a)); B.aralikAyarla(ayar.istekSn * 1000); return ayar; },
      ayar: function () { return ayar; }, veri: function () { return d; }, gecmis: function () { return gecmis; }
    };
  }

  kok.HacizMotoru = { olustur: olustur, isleriCikar: isleriCikar, ayarDuzelt: ayarDuzelt, dosyaSuresi: dosyaSuresi, mesaideMi: mesaideMi, zamanYaz: zamanYaz, para: para, NEDEN: NEDEN, DURUM_ADI: DURUM_ADI, ATLAMA_ADI: ATLAMA_ADI, TUR_YAZ: TUR_YAZ, VARSAYILAN: VARSAYILAN, SINIR: SINIR, IMZA_ARASI_SN: IMZA_ARASI_SN };
})(typeof window !== 'undefined' ? window : globalThis);



  kok.UyapHacizTalebi = { surum: SURUM, eklenti: false, panel: panel };
  if (TEST) {
    kok.UyapHacizTalebi._ic = { depo: chrome.storage.local, yer: yer, uyapIstegiVar: uyapIstegiVar, temizFetch: temizFetch };
    return;
  }

  stilEkle();

  
  /* ===== panel.js (eklenti 0.1.4, değiştirilmeden) ===== */
/*
 * UYAP Haciz Talebi: ekran
 *
 * İmza Pro sayfasının sol altına bir panel koyar: listeyi yükle, başlat, duraklat, ilk gönderimi onayla, sonucu indir.
 * Göndermeyi yalnız kullanıcı başlatır; sayfa açılınca ya da yenilenince hiçbir şey kendiliğinden gönderilmez.
 */
(function () {
  'use strict';
  if (window.__hacizTalebiPaneli) return;
  window.__hacizTalebiPaneli = true;

  const M = window.HacizMotoru, O = window.ExcelOkuyucu, Y = window.ExcelYazici;
  /* Deneme sayfası kendini bir meta etiketiyle tanıtır ve sahte portal verir; onun dışında her yerde gerçek bağlantı */
  const deneme = !!document.querySelector('meta[name="haciz-talebi-deneme"]') && window.HacizDeneme;
  const baglanti = deneme ? deneme.baglanti : window.HacizBaglanti.gercek();
  const SURUM = (function () { try { return String(chrome.runtime.getManifest().version || ''); } catch (e) { return ''; } })();
  const ANAHTAR = { durum: 'hacizTalebi.durum', ayar: 'hacizTalebi.ayar', gecmis: 'hacizTalebi.gecmis', kilit: 'hacizTalebi.kilit' };
  const KILIT_ESKI_MS = 180000, BEN = Math.random().toString(36).slice(2);

  const depo = (function () {
    const c = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : null;
    return {
      oku: async function (k) { if (c) { const r = await c.get(k); return r[k] === undefined ? null : r[k]; } return JSON.parse(localStorage.getItem(k) || 'null'); },
      yaz: async function (k, v) { if (c) await c.set({ [k]: v }); else localStorage.setItem(k, JSON.stringify(v)); }
    };
  })();
  /* Aynı anda iki sekmede çalışmasın */
  const kilit = {
    al: async function () {
      const k = await depo.oku(ANAHTAR.kilit);
      if (k && k.id !== BEN && Date.now() - k.an < KILIT_ESKI_MS) return false;
      await depo.yaz(ANAHTAR.kilit, { id: BEN, an: Date.now() });
      await new Promise(function (r) { setTimeout(r, 200); });
      const s = await depo.oku(ANAHTAR.kilit);
      return !!s && s.id === BEN;
    },
    tazele: function () { return depo.yaz(ANAHTAR.kilit, { id: BEN, an: Date.now() }); },
    birak: function () { return depo.yaz(ANAHTAR.kilit, null); }
  };

  function el(etiket, ozellik, cocuklar) {
    const e = document.createElement(etiket);
    Object.keys(ozellik || {}).forEach(function (k) {
      if (k === 'metin') e.textContent = ozellik[k]; else if (k === 'sinif') e.className = ozellik[k]; else if (k in e) e[k] = ozellik[k]; else e.setAttribute(k, ozellik[k]);
    });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function sayi(n) { return Number(n).toLocaleString('tr-TR'); }
  function sureYaz(sn) { return Math.floor(sn / 60) + ':' + ('0' + (sn % 60)).slice(-2); }
  function sureSoz(sn) { const dk = Math.floor(sn / 60), s = sn % 60; return [dk ? dk + ' dk' : '', s || !dk ? s + ' sn' : ''].filter(Boolean).join(' '); }
  /* UYAP aynı hesapla iki işi birden kabul etmez */
  function sorguAraciCalisiyor() { return Array.from(document.querySelectorAll('.usp button')).some(function (b) { return b.textContent === 'Duraklat' && !b.disabled; }); }

  let motor = null;
  const g = {};

  function kur() {
    const kutu = el('div', { sinif: 'uht-yuzen uht-kapali' });
    const dugme = el('button', { type: 'button', sinif: 'uht-ac', metin: 'Haciz Talebi', 'aria-expanded': 'false' });
    dugme.addEventListener('click', function () { dugme.setAttribute('aria-expanded', String(!kutu.classList.toggle('uht-kapali'))); });
    const kok = el('div', { sinif: 'uht', id: 'uyap-haciz-talebi' });
    kutu.appendChild(kok); kutu.appendChild(dugme);
    document.body.appendChild(kutu);
    g.dugme = dugme;

    g.dosya = el('input', { type: 'file', accept: '.xlsx', 'aria-label': 'Haciz listesi Excel\'i' });
    g.dosya.addEventListener('change', function () { if (g.dosya.files[0]) dosyaYukle(g.dosya.files[0]).then(function () { g.dosya.value = ''; }); });
    g.yuk = el('p', { sinif: 'uht-durum', role: 'status' });
    const S = M.SINIR;
    g.aralik = el('input', { type: 'number', min: String(S.aralikSn[0]), max: String(S.aralikSn[1]), step: '1' });
    g.istek = el('input', { type: 'number', min: String(S.istekSn[0]), max: String(S.istekSn[1]), step: '1' });
    g.hiz = el('p', { sinif: 'uht-hiz' });
    g.gunluk = el('input', { type: 'number', min: String(S.gunluk[0]), max: String(S.gunluk[1]), step: '1' });
    g.masraf = el('input', { type: 'number', min: '0', max: String(S.enCokMasraf[1]), step: '0.01' });
    [g.aralik, g.istek, g.gunluk, g.masraf].forEach(function (x) {
      x.addEventListener('change', function () { depo.yaz(ANAHTAR.ayar, motor.ayarla({ aralikSn: g.aralik.value, istekSn: g.istek.value, gunluk: g.gunluk.value, enCokMasraf: g.masraf.value })); ciz(); });
      /* Sınır dışı yazılan değer, kutudan çıkınca geçerli değere döner */
      x.addEventListener('blur', function () { setTimeout(ciz, 0); });
    });

    g.dene = el('button', { type: 'button', metin: 'Yalnız dene', title: 'Her dosyayı gönderime kadar hazırlar, hiçbir talep göndermez. Dosya başına 1-2 ücretsiz sorgu hakkı kullanır; ardından aynı sekmede gönderirseniz sorgu yinelenmez.' });
    g.baslat = el('button', { type: 'button', sinif: 'uht-ana', metin: 'Başlat' });
    g.duraklat = el('button', { type: 'button', metin: 'Duraklat' });
    g.kontrol = el('button', { type: 'button', sinif: 'uht-ana', metin: 'Kontrol ettim, sürdür', hidden: true });
    g.indir = el('button', { type: 'button', metin: 'Sonucu indir', title: 'Sonuçları ve bütün gönderim kaydını Excel olarak indirir' });
    g.temizle = el('button', { type: 'button', metin: 'Temizle', title: 'Listedeki dosyaları siler; gönderim kaydı durur' });
    g.dene.addEventListener('click', function () { calistir(true); });
    g.baslat.addEventListener('click', baslat);
    g.duraklat.addEventListener('click', function () { motor.duraklat(); });
    g.kontrol.addEventListener('click', function () {
      const k = motor.durum().kontrol;
      if (!k || !window.confirm(k.dosya + '\n\nBu dosyanın Evrak sekmesinde talebi açtınız mı; dosya, borçlu ve istenen mallar doğru mu?\n\nTamam derseniz kalan dosyalar otomatik gönderilir.')) return;
      motor.kontrolOnayla(); motor.kaydet(); calistir();
    });
    g.indir.addEventListener('click', indir);
    g.temizle.addEventListener('click', function () {
      if (!window.confirm('Listedeki dosyalar silinsin mi? Gönderim kaydı silinmez; daha önce gönderilmiş mal için yeniden talep gönderilmez.')) return;
      if (motor.temizle()) { motor.kaydet(); g.yuk.textContent = ''; ciz(); }
    });
    g.cubuk = el('div', { sinif: 'uht-cubuk-ic' });
    g.sayilar = el('p', { sinif: 'uht-sayilar' });
    g.neden = el('p', { sinif: 'uht-durum uht-neden', role: 'status' });
    g.tablo = el('table');

    [
      el('h2', { metin: 'Haciz Talebi' + (SURUM ? ' · sürüm ' + SURUM : '') }),
      el('p', { sinif: 'uht-uyari', metin: deneme ? 'DENEME: sahte portal, UYAP\'a hiçbir şey gitmez.' : 'Bu araç UYAP\'a gerçek haciz talebi gönderir. Gönderilen talep geri alınamaz.' }),
      el('label', { sinif: 'uht-alan' }, ['Haciz listesi ("Gönderilsin mi" sütunu olan Excel)', g.dosya]),
      g.yuk,
      el('div', { sinif: 'uht-ayarlar' }, [
        el('label', {}, ['İki dosya arası bekleme (saniye)', g.aralik]),
        el('label', { title: 'Bir dosyada art arda giden istekler (arama, evrak listesi, sorgu, talep) arasındaki bekleme' }, ['Dosya içindeki istekler arası (saniye)', g.istek]),
        g.hiz,
        el('label', {}, ['Günlük dosya sınırı', g.gunluk]),
        el('label', { title: 'Talebin masrafı bu tutarı aşarsa araç göndermeden durur. Masraf İmza Pro bakiyesinden kesilir.' }, ['Talep başına en çok masraf (TL)', g.masraf])
      ]),
      el('div', { sinif: 'uht-cubuk', role: 'progressbar', 'aria-label': 'İlerleme' }, [g.cubuk]),
      g.sayilar, el('div', { sinif: 'uht-tablo' }, [g.tablo]),
      /* Durum yazısı ve düğmeler panelin altında sabittir: uzun tabloda da görünür, yazı uzayınca düğmelerin yeri kaymaz */
      el('div', { sinif: 'uht-alt' }, [g.neden, el('div', { sinif: 'uht-dugmeler' }, [g.dene, g.baslat, g.kontrol, g.duraklat, g.indir, g.temizle])])
    ].forEach(function (x) { kok.appendChild(x); });
  }

  function yukYaz(m, hata) { g.yuk.textContent = m; g.yuk.className = 'uht-durum' + (hata ? ' uht-hata' : ''); }

  async function dosyaYukle(dosya) {
    try {
      const sayfalar = await O.oku(await dosya.arrayBuffer(), dosya.name);
      let c = null;
      for (const s of sayfalar) { const x = M.isleriCikar(s.satirlar || []); if (!x.eksik) { c = x; break; } if (!c || x.eksik.length < c.eksik.length) c = x; }
      if (!c || c.eksik) { yukYaz('"' + dosya.name + '" alınmadı. Eksik sütun: ' + (c && c.eksik ? c.eksik.join(', ') : 'Dosya No') + '. Araç yalnız haciz listesi biçimindeki Excel\'i kabul eder.', true); return; }
      const r = motor.yukle(c.isler);
      motor.veri().onaylandi = false;
      await motor.kaydet();
      yukYaz(sayi(r.eklenen + r.yinelenen) + ' dosya sıraya eklendi.' + (r.listede ? ' ' + sayi(r.listede) + ' dosya zaten sıradaydı.' : '') + (r.cikan ? ' Önceki listeden bekleyen ' + sayi(r.cikan) + ' dosya sıradan çıkarıldı.' : '') + (r.gonderilmis ? ' ' + sayi(r.gonderilmis) + ' dosya daha önce gönderildiği ya da sonucu belirsiz olduğu için eklenmedi.' : '') +
        (c.hayir ? ' HAYIR yazan ' + sayi(c.hayir) + ' satır alınmadı.' : '') + (c.bos ? ' "Gönderilsin mi" sütununda EVET ya da HAYIR yazmayan ' + sayi(c.bos) + ' satır alınmadı.' : '') +
        (c.hatali.length ? ' Bilgisi eksik ya da yinelenen satırlar alınmadı: ' + c.hatali.slice(0, 10).join(', ') + (c.hatali.length > 10 ? '…' : '') + '.' : ''));
      ciz();
    } catch (e) { yukYaz(e && e.message ? e.message : 'Dosya okunamadı.', true); }
  }

  function baslat() {
    const v = motor.veri(), a = motor.ayar(), bek = v.isler.filter(function (i) { return i.durum === 'bekliyor' || i.durum === 'denendi'; });
    if (!v.onaylandi) {
      const say = function (t) { return bek.filter(function (i) { return i.turler.indexOf(t) !== -1; }).length; };
      const m = bek.length + ' dosyaya otomatik haciz talebi gönderilecek:\n- araç haczi: ' + say('arac') + ' dosya\n- taşınmaz haczi: ' + say('tasinmaz') + ' dosya\n\n' +
        'Hız: iki dosya arası ' + a.aralikSn + ' saniye, istekler arası ' + a.istekSn + ' saniye (dosya başına yaklaşık ' + sureSoz(M.dosyaSuresi(a)) + '), günde en çok ' + a.gunluk + ' dosya, hafta içi 09.00-17.30.\nMasraf sınırı: talep başına ' + M.para(a.enCokMasraf) + '.\n\nGönderilen talep geri alınamaz. İlk talepten sonra araç durup kontrol etmenizi ister. Başlatılsın mı?';
      if (!window.confirm(m)) return;
      v.onaylandi = true;
    }
    calistir();
  }
  function calistir(deneme) {
    if (sorguAraciCalisiyor()) { g.neden.textContent = 'Sorgu Aracı çalışıyor. UYAP iki işi birden kabul etmediği için önce onu duraklatın.'; g.neden.className = 'uht-durum uht-neden uht-hata'; return; }
    motor.baslat(deneme === true); ciz();
  }

  async function indir() {
    const b = await Y.bayt(motor.sonucSayfalari(), { paylasimliMetin: true });
    const url = URL.createObjectURL(new Blob([b], { type: Y.MIME }));
    const a = el('a', { href: url, download: 'Haciz Talebi Sonuçları ' + M.zamanYaz(Date.now()).replace(' ', '_') + (deneme ? ' (DENEME)' : '') + '.xlsx' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function ciz() {
    const s = motor.durum(), a = motor.ayar(), odak = document.activeElement;
    if (odak !== g.aralik) g.aralik.value = String(a.aralikSn);
    if (odak !== g.istek) g.istek.value = String(a.istekSn);
    g.hiz.textContent = 'Bu ayarla bir dosya yaklaşık ' + sureSoz(M.dosyaSuresi(a)) + ' sürer.' + (M.dosyaSuresi(a) > M.IMZA_ARASI_SN ? ' ' + M.IMZA_ARASI_SN + ' saniyeyi aşınca UYAP her talebi önce geri çevirebilir; araç yarım dakika sonra yeniden gönderir.' : '');
    if (odak !== g.gunluk) g.gunluk.value = String(a.gunluk);
    if (odak !== g.masraf) g.masraf.value = String(a.enCokMasraf);
    const biten = s.toplam - s.bekliyor;
    g.cubuk.style.width = (s.toplam ? Math.round(biten / s.toplam * 100) : 0) + '%';
    g.sayilar.textContent = s.toplam
      ? 'Gönderildi ' + sayi(s.gonderildi) + ' · gönderilmedi ' + sayi(s.atlandi) + ' · hata ' + sayi(s.hata) + ' · belirsiz ' + sayi(s.belirsiz) + (s.denendi ? ' · denendi, hazır ' + sayi(s.denendi) : '') + ' · bekliyor ' + sayi(s.bekliyor) +
        ' · bugün ' + sayi(s.islenen) + '/' + sayi(a.gunluk) + (s.gonderilecek ? ' · kalan yaklaşık ' + sayi(s.kalanIsGunu) + ' iş günü' : '')
      : 'Sırada dosya yok.';
    if (s.duruyor) g.neden.textContent = 'Duruyor; başlanan adım bitiyor.';
    else if (s.calisiyor) g.neden.textContent = (s.deneme ? 'DENEME, gönderilmez: ' : '') + (s.simdiki ? s.simdiki.dosyaNo + ' ' + s.adim + '.' : 'Sıradaki dosya ' + sureYaz(s.siradakiSn) + ' sonra.');
    else g.neden.textContent = s.durma ? s.durma.metin : '';
    const iyi = !s.durma || ['BITTI', 'DENEME', 'DURAKLATILDI', 'GUNLUK', 'ERTELENEN', 'MESAI'].indexOf(s.durma.kod) !== -1;
    g.neden.className = 'uht-durum uht-neden' + (s.calisiyor || iyi ? '' : s.durma.kod === 'KONTROL' ? ' uht-dikkat' : ' uht-hata');
    g.kontrol.hidden = !s.kontrol; g.baslat.hidden = g.dene.hidden = !!s.kontrol;
    /* "Sürdür" yalnız bu listenin gönderimi onaylandıysa yazar: denemeden sonra göndermek yine "Başlat"tır */
    g.baslat.textContent = motor.veri().onaylandi && biten && s.gonderilecek ? 'Sürdür' : 'Başlat';
    g.baslat.disabled = s.calisiyor || !s.gonderilecek;
    g.dene.disabled = s.calisiyor || !s.bekliyor;
    g.duraklat.disabled = !s.calisiyor || s.duruyor;
    g.indir.disabled = !biten && !motor.gecmis().length;
    g.temizle.disabled = s.calisiyor || !s.toplam;
    g.dosya.disabled = s.calisiyor;
    g.dugme.textContent = 'Haciz Talebi' + (s.deneme ? ' · deniyor' : s.calisiyor ? ' · çalışıyor' : s.kontrol ? ' · kontrol bekliyor' : '');

    g.tablo.textContent = '';
    const son = motor.veri().isler.filter(function (i) { return i.durum !== 'bekliyor' || i.not; }).slice(-4).reverse();
    if (!son.length) return;
    g.tablo.appendChild(el('thead', {}, [el('tr', {}, ['Dosya', 'Sonuç', 'Ayrıntı'].map(function (b) { return el('th', { metin: b, scope: 'col' }); }))]));
    g.tablo.appendChild(el('tbody', {}, son.map(function (i) {
      const mal = (i.araclar || []).concat(i.tasinmazlar || []);
      return el('tr', {}, [el('td', { metin: i.dosyaNo }), el('td', { metin: i.durum === 'atlandi' ? M.ATLAMA_ADI[i.kod] || i.kod : M.DURUM_ADI[i.durum] }),
        el('td', { metin: [i.durum === 'gonderildi' ? M.zamanYaz(i.zaman) : '', mal.slice(0, 3).join(' / ') + (mal.length > 3 ? ' (+' + (mal.length - 3) + ')' : ''), i.mesaj || '', i.not || ''].filter(Boolean).join(' · ') })]);
    })));
  }

  async function basla() {
    /* Kayıt okunamıyorsa araç açılmaz: gönderim geçmişi bilinmeden göndermek çifte talebe yol açabilir */
    let k;
    try { k = [await depo.oku(ANAHTAR.durum), await depo.oku(ANAHTAR.ayar), await depo.oku(ANAHTAR.gecmis)]; }
    catch (e) { console.error('Haciz Talebi: kayıt okunamadı, araç açılmadı', e); return; }
    motor = M.olustur({
      baglanti: baglanti, durum: k[0] || undefined, ayar: k[1] || {}, gecmis: k[2] || [], kilit: kilit,
      kaydet: function (d) { return depo.yaz(ANAHTAR.durum, d); }, gecmisKaydet: function (x) { return depo.yaz(ANAHTAR.gecmis, x); },
      bildir: function () { ciz(); }, simdi: deneme ? deneme.simdi : undefined, bekle: deneme ? deneme.bekle : undefined
    });
    kur(); ciz();
    setInterval(function () { if (motor.durum().calisiyor) ciz(); }, 1000);
    window.HacizTalebiPaneli = { motor: motor, dosyaYukle: dosyaYukle };
  }
  basla();
})();



  panel();
})();
