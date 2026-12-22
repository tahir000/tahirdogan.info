/*
 * Konut Haczi Sorgu: tarama okuyucu (OCR) istemcisi (UYAP Sorgu Aracı'nın okuyucusundan)
 *
 * Taranmış evrakın (metni olmayan PDF, TIFF, JPEG, PNG) metnini okutur. Okuma işi, sayfaya konan görünmeyen bir
 * çerçevede yapılır (cerceve.html): Tesseract'ın Türkçe modeli ve pdf.js orada çalışır. Bot bu dosyayı ilk taranmış
 * evrakta yükler. Evrak çerçeveye bu bilgisayarın içinde verilir; hiçbir yere gönderilmez.
 *
 *   KhOcr.oku(bayt, { enCokSayfa }) -> Promise<{ bicim, sayfaSayisi, sayfalar: [{ metin, guven, aci, ms }] }>
 */
(function (kok) {
  'use strict';

  const HAZIR_BEKLEME_MS = 30000;      /* çerçevenin açılması */
  const ACILIS_MS = 90000;             /* motorun ve dil verisinin ilk yüklenişi */
  const SAYFA_MS = 150000;             /* bir sayfanın okunması (en kötü durumda dört yön denenir) */
  let cerceve = null, hazir = null, sira = Promise.resolve(), sayac = 0;

  function yol() {
    return kok.__khOcrYol || '';
  }
  function varMi() { return typeof document !== 'undefined' && !!yol(); }

  function kapat() {
    if (cerceve && cerceve.parentNode) cerceve.parentNode.removeChild(cerceve);
    cerceve = null; hazir = null;
  }

  function ac() {
    if (hazir) return hazir;
    const bekleyen = new Promise(function (coz, red) {
      const taban = yol();
      if (!taban || typeof document === 'undefined') { red(new Error('Tarama okuyucu bu sayfada yok')); return; }
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.setAttribute('tabindex', '-1'); f.title = 'Konut Haczi Sorgu tarama okuyucu';
      f.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;border:0;opacity:0;pointer-events:none;z-index:-1';
      function dinle(e) {
        const v = e.data;
        if (e.source !== f.contentWindow || !v || v.tip !== 'kh-ocr-hazir') return;
        temizle(); coz(f);
      }
      function temizle() { clearTimeout(zaman); kok.removeEventListener('message', dinle); }
      const zaman = setTimeout(function () { temizle(); kapat(); red(new Error('Tarama okuyucu açılamadı (çerçeve yanıt vermedi)')); }, HAZIR_BEKLEME_MS);
      kok.addEventListener('message', dinle);
      f.src = taban + 'cerceve.html';
      cerceve = f;
      (document.body || document.documentElement).appendChild(f);
    });
    hazir = bekleyen;
    bekleyen.catch(function () { if (hazir === bekleyen) hazir = null; });
    return bekleyen;
  }

  function istek(is, ek, aktar, sure) {
    return ac().then(function (f) {
      return new Promise(function (coz, red) {
        const id = 'o' + (++sayac) + Math.random().toString(36).slice(2, 8);
        function dinle(e) {
          const v = e.data;
          if (e.source !== f.contentWindow || !v || v.tip !== 'kh-ocr-yanit' || v.id !== id) return;
          clearTimeout(zaman); kok.removeEventListener('message', dinle);
          if (v.hata) red(new Error(v.hata)); else coz(v);
        }
        /* Yanıt gelmediyse çerçeve takılmıştır: kaldırılır, sonraki evrak yeni çerçeveyle okunur */
        const zaman = setTimeout(function () { kok.removeEventListener('message', dinle); kapat(); red(new Error('Tarama okuyucu yanıt vermedi')); }, sure);
        kok.addEventListener('message', dinle);
        try { f.contentWindow.postMessage(Object.assign({ tip: 'kh-ocr', id: id, is: is }, ek), new URL(f.src).origin, aktar || []); }
        catch (hata) { clearTimeout(zaman); kok.removeEventListener('message', dinle); red(new Error('Tarama okuyucuya evrak verilemedi')); }
      });
    });
  }

  /* İstekler sırayla işlenir: aynı anda tek evrak okunur */
  function sirayla(is) { const s = sira.then(is, is); sira = s.catch(function () {}); return s; }

  function oku(bayt, secenek) {
    const enCok = Math.max(1, Math.min(6, (secenek && secenek.enCokSayfa) || 3));
    return sirayla(function () {
      const kopya = new Uint8Array(bayt).slice().buffer;
      return istek('oku', { veri: kopya, enCokSayfa: enCok }, [kopya], ACILIS_MS + enCok * SAYFA_MS);
    });
  }
  function hazirla() { return sirayla(function () { return istek('hazirla', {}, [], ACILIS_MS); }); }

  kok.KhOcr = { varMi: varMi, oku: oku, hazirla: hazirla, kapat: kapat };
})(typeof window !== 'undefined' ? window : globalThis);
