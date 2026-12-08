/*
 * Mazeret Dilekçesi: arayüz
 * Ayarlar, haftalık liste ve imza listeleri, dilekçe kartları, önizleme, zip indirme.
 * Dosya içeriğindeki metinler sayfaya yalnızca textContent ile yazılır.
 */
(function () {
  'use strict';

  const M = window.Mazeret, U = window.Udf;
  const AYAR_ANAHTARI = 'mazeretDilekce.ayar.v1';
  const HATIRLA_ANAHTARI = 'mazeretDilekce.hatirla';
  const DURUSMA_SECENEK = ['duruşmasına', 'ön inceleme duruşmasına', 'keşif ve duruşmasına', 'tensip duruşmasına'];
  const $ = function (id) { return document.getElementById(id); };

  const uyg = {
    ayar: M.varsayilanAyarlar(),
    excel: null,          /* { ad, bayt } */
    pdfler: [],           /* [{ ad, bayt }] */
    sonuc: null,          /* M.hazirla sonucu */
    duzeltme: {},         /* elle değiştirilen alanlar: anahtar > { alan: değer } */
    acik: {},             /* açık kartlar */
    sayac: 0
  };

  function depoOku(a) { try { return window.localStorage.getItem(a); } catch (e) { return null; } }
  function depoYaz(a, v) { try { if (v === null) window.localStorage.removeItem(a); else window.localStorage.setItem(a, v); } catch (e) { /* izin yoksa yalnız bu oturumda */ } }

  function el(etiket, ozellik, cocuklar) {
    const e = document.createElement(etiket);
    if (ozellik) {
      Object.keys(ozellik).forEach(function (k) {
        const v = ozellik[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'sinif') e.className = v;
        else if (k === 'metin') e.textContent = v;
        else if (k.indexOf('on') === 0 && typeof v === 'function') e.addEventListener(k.slice(2), v);
        else if (k in e && k !== 'list') e[k] = v;
        else e.setAttribute(k, v === true ? '' : v);
      });
    }
    (cocuklar || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }
  function mesaj(id, metin, tur) { const k = $(id); k.textContent = metin || ''; k.className = 'durum' + (tur ? ' ' + tur : ''); }
  function hataMetni(e) { return (e && e.message) ? e.message : String(e); }
  function temizAd(s, uzanti) {
    let ad = String(s || '').replace(/[\\\/:*?"<>|\u0000-\u001F]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (uzanti && ad && !new RegExp('\\.' + uzanti + '$', 'i').test(ad)) ad += '.' + uzanti;
    return ad;
  }
  function indirBlob(bayt, ad, tur) {
    const url = URL.createObjectURL(new Blob([bayt], { type: tur || 'application/octet-stream' }));
    const a = el('a', { href: url, download: ad });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function birakmaAlani(alan, girdi, isle) {
    ['dragenter', 'dragover'].forEach(function (t) { alan.addEventListener(t, function (e) { e.preventDefault(); alan.classList.add('ustunde'); }); });
    ['dragleave', 'drop'].forEach(function (t) { alan.addEventListener(t, function (e) { e.preventDefault(); alan.classList.remove('ustunde'); }); });
    alan.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) isle(Array.from(e.dataTransfer.files)); });
    girdi.addEventListener('change', function () { const l = Array.from(girdi.files || []); girdi.value = ''; if (l.length) isle(l); });
  }
  function gecikmeli(f, ms) {
    let z = null;
    return function () { clearTimeout(z); z = setTimeout(f, ms || 400); };
  }

  /* ---------------- Ayarlar ---------------- */

  function ayarTemizle(a) {
    const v = M.varsayilanAyarlar();
    a = a && typeof a === 'object' ? a : {};
    const metin = function (x, d) { return typeof x === 'string' ? x : d; };
    return {
      vekil: metin(a.vekil, v.vekil),
      sorumlu: metin(a.sorumlu, v.sorumlu),
      tarih: '',
      gerekce: metin(a.gerekce, v.gerekce) || v.gerekce,
      talep: metin(a.talep, v.talep) || v.talep,
      muvekkiller: (Array.isArray(a.muvekkiller) ? a.muvekkiller : []).map(function (m) {
        return { kod: metin(m && m.kod, ''), ad: metin(m && m.ad, ''), ara: metin(m && m.ara, '') };
      }).filter(function (m) { return m.kod || m.ad || m.ara; })
    };
  }
  function ayarKaydet() {
    if (!$('hatirla').checked) return;
    const a = Object.assign({}, uyg.ayar);
    delete a.tarih;
    depoYaz(AYAR_ANAHTARI, JSON.stringify(a));
  }
  function ayarFormaYaz() {
    $('vekil').value = uyg.ayar.vekil;
    $('sorumlu').value = uyg.ayar.sorumlu;
    $('gerekce').value = uyg.ayar.gerekce;
    $('talep').value = uyg.ayar.talep;
    muvekkilTablosu();
  }
  function muvekkilTablosu() {
    const tb = $('muvekkil-satirlar');
    tb.textContent = '';
    if (!uyg.ayar.muvekkiller.length) {
      tb.appendChild(el('tr', null, [el('td', { colSpan: 4, sinif: 'soluk kucuk', metin: 'Henüz müvekkil yok. Listede kısa adla yazılan müvekkiller için tam unvanı buraya ekleyin.' })]));
    }
    uyg.ayar.muvekkiller.forEach(function (m, i) {
      const g = function (alan, etiket, yer) {
        return el('input', {
          type: 'text', value: m[alan], placeholder: yer, 'aria-label': etiket,
          oninput: function (e) { m[alan] = e.target.value; ayarDegisti(true); }
        });
      };
      tb.appendChild(el('tr', null, [
        el('td', null, [g('kod', 'Listedeki kısa ad', 'ör. ÖRNEK')]),
        el('td', null, [g('ad', 'Dilekçede yazılacak tam unvan', 'ör. ÖRNEK ENERJİ ANONİM ŞİRKETİ')]),
        el('td', null, [g('ara', 'İmza listesinde aranacak ifade', 'ör. ÖRNEK ENERJİ')]),
        el('td', null, [el('button', {
          type: 'button', sinif: 'kaldir', metin: '×', title: 'Satırı sil', 'aria-label': 'Satırı sil',
          onclick: function () { uyg.ayar.muvekkiller.splice(i, 1); muvekkilTablosu(); ayarDegisti(true); }
        })])
      ]));
    });
  }
  const yenidenHazirla = gecikmeli(function () { hazirla(); }, 450);
  function ayarDegisti(taslakEtkiler) {
    ayarKaydet();
    if (taslakEtkiler) yenidenHazirla();
    else kartlariCiz();
  }
  async function ayarIceAl(dosyalar) {
    try {
      const metin = await dosyalar[0].text();
      const a = ayarTemizle(JSON.parse(metin));
      a.tarih = uyg.ayar.tarih;
      uyg.ayar = a;
      ayarFormaYaz();
      ayarKaydet();
      mesaj('ayar-durum', 'Ayarlar yüklendi: ' + a.muvekkiller.length + ' müvekkil.', 'iyi');
      hazirla();
    } catch (e) {
      mesaj('ayar-durum', 'Ayar dosyası okunamadı: ' + hataMetni(e), 'hata');
    }
  }
  function ayarDisaVer() {
    const a = Object.assign({}, uyg.ayar);
    delete a.tarih;
    indirBlob(new TextEncoder().encode(JSON.stringify(a, null, 2)), 'Mazeret ayarları.json', 'application/json');
  }

  /* ---------------- Dosyalar ---------------- */

  async function excelSec(dosyalar) {
    const d = dosyalar[0];
    if (!/\.xlsx$/i.test(d.name)) {
      mesaj('excel-durum', d.name + ': yalnız .xlsx okunur. Eski .xls dosyasını Excel\'de "Farklı Kaydet > Excel Çalışma Kitabı" ile kaydedin.', 'hata');
      return;
    }
    uyg.excel = { ad: d.name, bayt: new Uint8Array(await d.arrayBuffer()) };
    uyg.duzeltme = {};
    uyg.acik = {};
    hazirla();
  }
  async function pdfEkle(dosyalar) {
    const hatalar = [];
    for (const d of dosyalar) {
      if (!/\.pdf$/i.test(d.name)) { hatalar.push(d.name + ': PDF değil.'); continue; }
      const bayt = new Uint8Array(await d.arrayBuffer());
      if (uyg.pdfler.some(function (p) { return p.ad === d.name && p.bayt.length === bayt.length; })) continue;
      uyg.pdfler.push({ id: ++uyg.sayac, ad: d.name, bayt: bayt });
    }
    if (hatalar.length) mesaj('pdf-durum', hatalar.join(' '), 'hata');
    hazirla();
  }

  /* ---------------- Hazırlama ---------------- */

  function anahtar(t) { return t.kayit.no + '|' + t.kayit.tarih + '|' + t.kayit.birim + '|' + t.kayit.satir; }
  function duzeltmeUygula(t) {
    const d = uyg.duzeltme[anahtar(t)];
    if (!d) return;
    Object.keys(d).forEach(function (k) { t[k] = Array.isArray(d[k]) ? d[k].map(function (x) { return Object.assign({}, x); }) : d[k]; });
  }
  function duzelt(t, alan, deger) {
    const k = anahtar(t);
    (uyg.duzeltme[k] = uyg.duzeltme[k] || {})[alan] = deger;
    t[alan] = deger;
  }

  let hazirlaNo = 0;
  async function hazirla() {
    const no = ++hazirlaNo;
    pdfListesi();
    if (!uyg.excel) { uyg.sonuc = null; gunDurumu(); kartlariCiz(); return; }
    mesaj('excel-durum', 'Okunuyor...', 'bilgi');
    try {
      const s = await M.hazirla(uyg.excel.bayt, uyg.pdfler.map(function (p) { return { ad: p.ad, bayt: p.bayt }; }), uyg.ayar);
      if (no !== hazirlaNo) return;
      s.taslaklar.forEach(duzeltmeUygula);
      uyg.sonuc = s;
      const n = s.taslaklar.length;
      const filtre = M.katla(uyg.ayar.sorumlu).trim();
      mesaj('excel-durum', uyg.excel.ad + ': ' + s.kayitlar.length + ' duruşma, ' + n + ' mazeret' +
        (filtre ? ' (' + uyg.ayar.sorumlu.trim() + ' için)' : '') + '.', n ? 'iyi' : 'uyari');
      if (!s.kayitlar.length) mesaj('excel-durum', uyg.excel.ad + ': duruşma satırı bulunamadı. Başlık satırında "Dosya No" ve "Tarih" sütunları olmalı.', 'hata');
      else if (!n) mesaj('excel-durum', uyg.excel.ad + ': ' + s.kayitlar.length + ' duruşma var ama açıklamasında "MAZERET"' + (filtre ? ' ve "' + uyg.ayar.sorumlu.trim() + '"' : '') + ' geçen satır yok.', 'uyari');
      mesaj('pdf-durum', s.uyarilar.join(' '), s.uyarilar.length ? 'uyari' : '');
    } catch (e) {
      if (no !== hazirlaNo) return;
      uyg.sonuc = null;
      mesaj('excel-durum', uyg.excel.ad + ' okunamadı: ' + hataMetni(e), 'hata');
    }
    gunDurumu();
    kartlariCiz();
  }

  function pdfListesi() {
    const k = $('pdf-liste');
    k.textContent = '';
    uyg.pdfler.forEach(function (p) {
      const l = uyg.sonuc && uyg.sonuc.listeler.find(function (x) { return x.ad === p.ad; });
      k.appendChild(el('div', { sinif: 'dosya-satir' }, [
        el('span', { sinif: 'dosya-ad', metin: p.ad }),
        el('span', { sinif: 'soluk kucuk', metin: l ? l.tarihler.join(', ') + ' · ' + l.adet + ' duruşma' : '' }),
        el('button', {
          type: 'button', sinif: 'kaldir', metin: '×', title: 'Listeyi kaldır', 'aria-label': p.ad + ' listesini kaldır',
          onclick: function () { uyg.pdfler = uyg.pdfler.filter(function (x) { return x !== p; }); hazirla(); }
        })
      ]));
    });
  }

  /* Hangi günlerin imza listesi gerekli, hangisi yüklendi */
  function gunDurumu() {
    pdfListesi();
    const k = $('gunler');
    k.textContent = '';
    if (!uyg.sonuc || !uyg.sonuc.taslaklar.length) return;
    const say = {};
    uyg.sonuc.taslaklar.forEach(function (t) { say[t.kayit.tarih] = (say[t.kayit.tarih] || 0) + 1; });
    const gunler = Object.keys(say).sort(function (a, b) { return a.split('.').reverse().join('').localeCompare(b.split('.').reverse().join('')); });
    k.appendChild(el('p', { sinif: 'kucuk', metin: 'İmza listesi gereken günler:' }));
    k.appendChild(el('div', { sinif: 'cipler' }, gunler.map(function (g) {
      const var_ = !!uyg.sonuc.gunler[g];
      return el('span', { sinif: 'gun ' + (var_ ? 'var' : 'yok'), metin: (var_ ? '✓ ' : '✗ ') + g + ' · ' + say[g] + ' dosya' });
    })));
  }

  /* ---------------- Dilekçe kartları ---------------- */

  function karsiMetni(karsilar) { return karsilar.map(function (k) { return k.sifat + ': ' + k.ad; }).join('\n'); }
  function karsiCoz(s) {
    return String(s || '').split(/\n/).map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) {
      const m = /^([^:]{2,30}):\s*(.+)$/.exec(x);
      return m ? { sifat: m[1].trim().toLocaleUpperCase('tr-TR'), ad: m[2].trim() } : { sifat: M.KONTROL, ad: x };
    });
  }
  function kontrolVar(t) {
    const P = M.dilekceMetni(t, uyg.ayar);
    return P.indexOf(M.KONTROL) >= 0;
  }

  function kartlariCiz() {
    const k = $('kartlar');
    k.textContent = '';
    const s = uyg.sonuc;
    if (!s || !s.taslaklar.length) {
      k.appendChild(el('p', { sinif: 'soluk', metin: uyg.excel ? 'Hazırlanacak mazeret yok.' : 'Önce haftalık listeyi seçin.' }));
      ozet();
      return;
    }
    const ust = el('div', { sinif: 'dugmeler', style: 'margin:6px 0 10px' }, [
      el('button', { type: 'button', sinif: 'ufak', metin: 'Tümünü seç', onclick: function () { s.taslaklar.forEach(function (t) { duzelt(t, 'dahil', true); }); kartlariCiz(); } }),
      el('button', { type: 'button', sinif: 'ufak', metin: 'Hiçbirini seçme', onclick: function () { s.taslaklar.forEach(function (t) { duzelt(t, 'dahil', false); }); kartlariCiz(); } }),
      el('button', { type: 'button', sinif: 'ufak', metin: 'Tümünü aç', onclick: function () { s.taslaklar.forEach(function (t) { uyg.acik[anahtar(t)] = true; }); kartlariCiz(); } }),
      el('button', { type: 'button', sinif: 'ufak', metin: 'Tümünü kapat', onclick: function () { uyg.acik = {}; kartlariCiz(); } })
    ]);
    k.appendChild(ust);
    s.taslaklar.forEach(function (t) { k.appendChild(kart(t)); });
    ozet();
  }

  function kart(t) {
    const kontrol = kontrolVar(t);
    const ky = anahtar(t);
    const kutu = el('details', { sinif: 'kart' + (t.dahil ? '' : ' disarida') + (kontrol || t.uyarilar.length ? ' dikkat' : ''), open: !!uyg.acik[ky] });
    kutu.addEventListener('toggle', function () { uyg.acik[ky] = kutu.open; });
    const sec = el('input', {
      type: 'checkbox', checked: t.dahil, 'aria-label': 'Bu dilekçeyi zip\'e kat',
      onclick: function (e) { e.stopPropagation(); },
      onchange: function (e) { duzelt(t, 'dahil', e.target.checked); kutu.classList.toggle('disarida', !t.dahil); ozet(); }
    });
    const rozetler = [];
    if (kontrol) rozetler.push(el('span', { sinif: 'rozet kontrol', metin: 'kontrol edin' }));
    if (!uyg.sonuc.gunler[t.tarih]) rozetler.push(el('span', { sinif: 'rozet eksik', metin: 'liste yok' }));
    if (t.ek) rozetler.push(el('span', { sinif: 'rozet ek', metin: 'ek paragraf' }));
    kutu.appendChild(el('summary', null, [
      sec,
      el('span', { sinif: 'kart-baslik', metin: t.klasor }),
      el('span', { sinif: 'kart-rozetler' }, rozetler)
    ]));

    const govde = el('div', { sinif: 'kart-govde' });
    if (t.not) govde.appendChild(el('p', { sinif: 'not', metin: 'Listedeki not: ' + t.not }));
    if (t.uyarilar.length) govde.appendChild(el('ul', { sinif: 'uyarilar' }, t.uyarilar.map(function (u) { return el('li', { metin: u }); })));

    const onizleme = el('div', { sinif: 'onizleme' });
    const yenile = function () {
      onizlemeYaz(onizleme, t);
      const kv = kontrolVar(t);
      kutu.classList.toggle('dikkat', kv || t.uyarilar.length > 0);
      const r = kutu.querySelector('.rozet.kontrol');
      if (kv && !r) kutu.querySelector('.kart-rozetler').prepend(el('span', { sinif: 'rozet kontrol', metin: 'kontrol edin' }));
      if (!kv && r) r.remove();
      ozet();
    };
    const metinAlan = function (alan, etiket, genis, ipucu) {
      const g = el('input', { type: 'text', value: t[alan], oninput: function (e) { duzelt(t, alan, e.target.value); yenile(); } });
      const id = 'a' + (++uyg.sayac);
      g.id = id;
      return el('div', { sinif: 'alan' + (genis ? ' genis' : '') }, [
        el('label', { htmlFor: id, metin: etiket }), g, ipucu ? el('p', { sinif: 'soluk kucuk', metin: ipucu }) : null
      ]);
    };
    const durusmaId = 'a' + (++uyg.sayac);
    const durusmaSec = el('select', {
      id: durusmaId,
      onchange: function (e) { duzelt(t, 'durusma', e.target.value); yenile(); }
    }, DURUSMA_SECENEK.concat(DURUSMA_SECENEK.indexOf(t.durusma) < 0 ? [t.durusma] : []).map(function (d) {
      return el('option', { value: d, metin: d, selected: d === t.durusma });
    }));
    const karsiId = 'a' + (++uyg.sayac);
    const karsi = el('textarea', {
      id: karsiId, rows: Math.max(2, t.karsilar.length + 1), value: karsiMetni(t.karsilar),
      oninput: function (e) { duzelt(t, 'karsilar', karsiCoz(e.target.value)); yenile(); }
    });
    const ekId = 'a' + (++uyg.sayac);
    const ek = el('textarea', {
      id: ekId, rows: 3, value: t.ek, placeholder: 'Gerekçeden sonra eklenecek paragraf (boş bırakılabilir). Boş satırla ayrılan her bölüm ayrı paragraf olur.',
      oninput: function (e) { duzelt(t, 'ek', e.target.value); yenile(); }
    });
    govde.appendChild(el('div', { sinif: 'alanlar' }, [
      metinAlan('mahkeme', 'Mahkeme', true),
      metinAlan('no', 'Esas no'),
      el('div', { sinif: 'alan' }, [el('label', { htmlFor: durusmaId, metin: 'Duruşma türü' }), durusmaSec]),
      metinAlan('tarih', 'Duruşma tarihi', false, 'gg.aa.yyyy'),
      metinAlan('saat', 'Saat', false, 'ss:dd'),
      metinAlan('muvSifat', 'Müvekkilin sıfatı'),
      metinAlan('vekil', 'Vekil'),
      metinAlan('muvAd', 'Müvekkil', true),
      el('div', { sinif: 'alan genis' }, [
        el('label', { htmlFor: karsiId, metin: 'Karşı taraf' }), karsi,
        el('p', { sinif: 'soluk kucuk', metin: 'Her satıra "SIFAT: AD" yazın (ör. "SANIK: AD SOYAD"). Aynı sıfattakiler numaralanır.' })
      ]),
      el('div', { sinif: 'alan genis' }, [
        el('div', { sinif: 'alan-ust' }, [
          el('label', { htmlFor: ekId, metin: 'Ek paragraf' }),
          el('button', {
            type: 'button', sinif: 'ufak', metin: 'Vekillikten çekilme paragrafını ekle',
            onclick: function () { const c = M.CEKILME; if (c && t.ek.indexOf(c) < 0) { const y = (t.ek ? t.ek.trim() + '\n\n' : '') + c; duzelt(t, 'ek', y); ek.value = y; yenile(); } }
          })
        ]),
        ek
      ]),
      metinAlan('klasor', 'Klasör adı', true)
    ]));
    govde.appendChild(el('div', { sinif: 'dugmeler', style: 'margin-top:10px' }, [
      el('button', { type: 'button', metin: 'Yalnız bu dilekçeyi indir (.udf)', onclick: function () { tekIndir(t); } })
    ]));
    govde.appendChild(onizleme);
    onizlemeYaz(onizleme, t);
    kutu.appendChild(govde);
    return kutu;
  }

  function onizlemeYaz(k, t) {
    k.textContent = '';
    const P = M.paragraflar(t, uyg.ayar);
    const hiza = { 1: 'center', 2: 'right', 3: 'justify' };
    P.forEach(function (p) {
      const d = el('div', { sinif: 'p', style: 'text-align:' + (hiza[p.hiza] || 'left') });
      p.parcalar.forEach(function (x) {
        const parca = String(x.m);
        if (!parca) return;
        const bol = parca.split(M.KONTROL);
        bol.forEach(function (b, i) {
          if (b) {
            const s = el('span', { metin: b });
            if (x.kalin) s.style.fontWeight = '700';
            if (x.alti) s.style.textDecoration = 'underline';
            d.appendChild(s);
          }
          if (i < bol.length - 1) d.appendChild(el('mark', { metin: M.KONTROL }));
        });
      });
      if (!d.childNodes.length) d.appendChild(document.createTextNode(' '));
      k.appendChild(d);
    });
  }

  function ozet() {
    const s = uyg.sonuc;
    const secili = s ? s.taslaklar.filter(function (t) { return t.dahil; }) : [];
    const kontrollu = secili.filter(kontrolVar);
    const listesiz = s ? secili.filter(function (t) { return !s.gunler[t.tarih]; }) : [];
    $('indir').disabled = !secili.length;
    const k = $('ozet');
    k.textContent = '';
    if (!s || !s.taslaklar.length) return;
    k.appendChild(el('p', { sinif: 'tamam', metin: secili.length + ' / ' + s.taslaklar.length + ' dilekçe zip\'e konacak.' }));
    if (kontrollu.length) k.appendChild(el('p', { sinif: 'not', metin: kontrollu.length + ' dilekçede [KONTROL] işareti var: ' + kontrollu.map(function (t) { return t.klasor; }).join('; ') + '. İndirmeden önce düzeltin ya da UYAP\'ta düzeltin.' }));
    if (listesiz.length) k.appendChild(el('p', { sinif: 'not', metin: listesiz.length + ' dilekçenin gününe ait imza listesi yüklenmedi; bu klasörlerde liste olmayacak.' }));
    if (!$('zip-adi').dataset.elle) $('zip-adi').value = zipAdi();
  }

  function zipAdi() {
    const s = uyg.sonuc;
    if (!s || !s.kayitlar.length) return 'Mazeretler.zip';
    const t = s.kayitlar.map(function (k) { return k.tarih; }).filter(Boolean)
      .sort(function (a, b) { return a.split('.').reverse().join('').localeCompare(b.split('.').reverse().join('')); });
    if (!t.length) return 'Mazeretler.zip';
    const ilk = t[0], son = t[t.length - 1];
    return 'Mazeretler ' + (ilk === son ? ilk : ilk.slice(0, 5) + '-' + son) + '.zip';
  }

  /* ---------------- İndirme ---------------- */

  async function zipIndir() {
    const d = $('indir');
    d.disabled = true;
    mesaj('indir-durum', 'Hazırlanıyor...', 'bilgi');
    try {
      const p = await M.paketle(uyg.sonuc, uyg.ayar);
      if (p.sorunlar.length) { mesaj('indir-durum', 'Dosya oluşturulamadı: ' + p.sorunlar.join(' '), 'hata'); return; }
      indirBlob(p.zip, temizAd($('zip-adi').value, 'zip') || 'Mazeretler.zip', 'application/zip');
      const n = uyg.sonuc.taslaklar.filter(function (t) { return t.dahil; }).length;
      mesaj('indir-durum', n + ' klasör indirildi. Zip\'i açıp her klasördeki .udf dosyasını UYAP Doküman Editörü\'nde kontrol ederek imzalayın.', 'iyi');
    } catch (e) {
      mesaj('indir-durum', 'Zip oluşturulamadı: ' + hataMetni(e), 'hata');
    } finally {
      d.disabled = false;
    }
  }
  async function tekIndir(t) {
    try {
      const xml = M.udfXml(M.paragraflar(t, uyg.ayar));
      const d = U.denetle(xml);
      if (d.length) throw new Error(d.join(' '));
      indirBlob(await U.paketle(xml), temizAd(t.klasor + ' - Mazeret', 'udf'));
    } catch (e) {
      mesaj('indir-durum', 'Dilekçe oluşturulamadı: ' + hataMetni(e), 'hata');
    }
  }

  /* ---------------- Başlangıç ---------------- */

  function baslat() {
    const hatirla = depoOku(HATIRLA_ANAHTARI) !== '0';
    $('hatirla').checked = hatirla;
    if (hatirla) {
      const k = depoOku(AYAR_ANAHTARI);
      if (k) { try { uyg.ayar = ayarTemizle(JSON.parse(k)); } catch (e) { /* bozuk kayıt yok sayılır */ } }
    }
    uyg.ayar.tarih = M.bugun();
    ayarFormaYaz();
    $('dilekce-tarihi').value = uyg.ayar.tarih;

    $('vekil').addEventListener('input', function (e) { uyg.ayar.vekil = e.target.value; ayarDegisti(true); });
    $('sorumlu').addEventListener('input', function (e) { uyg.ayar.sorumlu = e.target.value; ayarDegisti(true); });
    $('gerekce').addEventListener('input', function (e) { uyg.ayar.gerekce = e.target.value; ayarKaydet(); gecikmeliCiz(); });
    $('talep').addEventListener('input', function (e) { uyg.ayar.talep = e.target.value; ayarKaydet(); gecikmeliCiz(); });
    $('dilekce-tarihi').addEventListener('input', function (e) { uyg.ayar.tarih = e.target.value; gecikmeliCiz(); });
    $('metin-sifirla').addEventListener('click', function () {
      const v = M.varsayilanAyarlar();
      uyg.ayar.gerekce = v.gerekce; uyg.ayar.talep = v.talep;
      $('gerekce').value = v.gerekce; $('talep').value = v.talep;
      ayarKaydet(); kartlariCiz();
    });
    $('muvekkil-ekle').addEventListener('click', function () {
      uyg.ayar.muvekkiller.push({ kod: '', ad: '', ara: '' });
      muvekkilTablosu();
      const g = $('muvekkil-satirlar').querySelectorAll('tr:last-child input')[0];
      if (g) g.focus();
    });
    $('hatirla').addEventListener('change', function (e) {
      depoYaz(HATIRLA_ANAHTARI, e.target.checked ? '1' : '0');
      if (e.target.checked) ayarKaydet(); else depoYaz(AYAR_ANAHTARI, null);
    });
    $('ayar-disa').addEventListener('click', ayarDisaVer);
    $('ayar-ice-girdi').addEventListener('change', function (e) { const l = Array.from(e.target.files || []); e.target.value = ''; if (l.length) ayarIceAl(l); });

    birakmaAlani($('excel-birak'), $('excel-girdi'), excelSec);
    birakmaAlani($('pdf-birak'), $('pdf-girdi'), pdfEkle);
    $('zip-adi').addEventListener('input', function (e) { e.target.dataset.elle = e.target.value ? '1' : ''; });
    $('indir').addEventListener('click', zipIndir);
    kartlariCiz();
  }
  const gecikmeliCiz = gecikmeli(kartlariCiz, 300);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', baslat);
  else baslat();
})();
