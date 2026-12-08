/*
 * main.js
 * Obsługa interfejsu użytkownika: zakładki, wczytywanie obrazów,
 * parametry algorytmu, rysowanie wyników oraz logika gry.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const MAKS_BOK = 900; // większe obrazy są zmniejszane, aby obliczenia trwały krótko

  /* =====================================================
   * Narzędzia pomocnicze
   * ===================================================== */

  function wczytajPlik(plik) {
    return new Promise((resolve, reject) => {
      if (!plik || !plik.type.startsWith('image/')) return reject(new Error('To nie jest plik graficzny.'));
      const url = URL.createObjectURL(plik);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => reject(new Error('Nie udało się wczytać obrazu.'));
      img.src = url;
    });
  }

  // Rysuje obraz na pomocniczym płótnie i zwraca tablicę pikseli (ImageData).
  // Skalowanie wykonuje przeglądarka – służy wyłącznie ujednoliceniu rozmiaru.
  function naPiksele(zrodlo, docelowy = null) {
    const sw = zrodlo.naturalWidth || zrodlo.width;
    const sh = zrodlo.naturalHeight || zrodlo.height;
    let w, h;
    if (docelowy) ({ w, h } = docelowy);
    else {
      const skala = Math.min(1, MAKS_BOK / Math.max(sw, sh));
      w = Math.round(sw * skala); h = Math.round(sh * skala);
    }
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(zrodlo, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  }

  function pokazNaPlotnie(plotno, imageData) {
    plotno.width = imageData.width;
    plotno.height = imageData.height;
    plotno.getContext('2d').putImageData(imageData, 0, 0);
  }

  function pobierzPlotno(plotno, nazwa) {
    plotno.toBlob(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nazwa;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  }

  function przygotujStrefe(strefa, input, poWczytaniu) {
    input.addEventListener('change', () => input.files[0] && poWczytaniu(input.files[0]));
    strefa.addEventListener('dragover', e => { e.preventDefault(); strefa.classList.add('przeciaganie'); });
    strefa.addEventListener('dragleave', () => strefa.classList.remove('przeciaganie'));
    strefa.addEventListener('drop', e => {
      e.preventDefault();
      strefa.classList.remove('przeciaganie');
      if (e.dataTransfer.files[0]) poWczytaniu(e.dataTransfer.files[0]);
    });
  }

  function ustawMiniature(strefa, plotno, imageData) {
    pokazNaPlotnie(plotno, imageData);
    plotno.hidden = false;
    strefa.classList.add('wczytana');
    strefa.querySelector('.strefa-opis').lastChild.textContent = 'Kliknij, aby zmienić';
  }

  /* =====================================================
   * Zakładki
   * ===================================================== */
  document.querySelectorAll('.zakladka').forEach(z => {
    z.addEventListener('click', () => {
      document.querySelectorAll('.zakladka').forEach(x => x.classList.toggle('aktywna', x === z));
      document.querySelectorAll('.sekcja').forEach(s => s.classList.toggle('aktywna', s.id === z.dataset.sekcja));
    });
  });

  /* =====================================================
   * TRYB: WYKRYWANIE RÓŻNIC
   * ===================================================== */
  const stan = { obrazA: null, obrazB: null, zrodloB: null, wynik: null, widok: 'B' };

  const suwaki = {
    sigma: { el: $('pSigma'), wyj: $('oSigma'), format: v => v.toFixed(1) },
    prog: { el: $('pProg'), wyj: $('oProg'), format: v => v },
    otwarcie: { el: $('pOtwarcie'), wyj: $('oOtwarcie'), format: v => v === 0 ? 'wył.' : `r = ${v}` },
    zamkniecie: { el: $('pZamkniecie'), wyj: $('oZamkniecie'), format: v => v === 0 ? 'wył.' : `r = ${v}` },
    minPole: { el: $('pMinPole'), wyj: $('oMinPole'), format: v => `${v} px` },
  };
  const poleOtsu = $('pOtsu');
  const poleKolor = $('pKolor');

  function ustawDomyslneParametry() {
    const d = Wykrywanie.DOMYSLNE_PARAMETRY;
    for (const [klucz, s] of Object.entries(suwaki)) s.el.value = d[klucz];
    poleOtsu.checked = d.otsu;
    poleKolor.checked = d.kolor;
    odswiezOpisyParametrow();
  }

  function odczytajParametry() {
    const p = {};
    for (const [klucz, s] of Object.entries(suwaki)) p[klucz] = parseFloat(s.el.value);
    p.otsu = poleOtsu.checked;
    p.kolor = poleKolor.checked;
    return p;
  }

  function odswiezOpisyParametrow() {
    for (const s of Object.values(suwaki)) s.wyj.textContent = s.format(parseFloat(s.el.value));
    suwaki.prog.el.disabled = poleOtsu.checked;
  }

  let opoznienie = null;
  function zaplanujPrzeliczenie() {
    odswiezOpisyParametrow();
    clearTimeout(opoznienie);
    opoznienie = setTimeout(przelicz, 120);
  }
  Object.values(suwaki).forEach(s => s.el.addEventListener('input', zaplanujPrzeliczenie));
  poleOtsu.addEventListener('change', zaplanujPrzeliczenie);
  poleKolor.addEventListener('change', zaplanujPrzeliczenie);
  $('resetParametrow').addEventListener('click', () => { ustawDomyslneParametry(); przelicz(); });

  // Obraz B jest dopasowywany do wymiarów obrazu A
  function przygotujPare() {
    if (!stan.obrazA || !stan.zrodloB) return false;
    stan.obrazB = naPiksele(stan.zrodloB, { w: stan.obrazA.width, h: stan.obrazA.height });
    return true;
  }

  async function wczytajDoWykrywania(plik, ktory) {
    try {
      const img = await wczytajPlik(plik);
      if (ktory === 'A') {
        stan.obrazA = naPiksele(img);
        ustawMiniature($('strefaA'), $('miniA'), stan.obrazA);
      } else {
        stan.zrodloB = img;
        ustawMiniature($('strefaB'), $('miniB'), naPiksele(img));
      }
      if (przygotujPare()) przelicz();
    } catch (e) { alert(e.message); }
  }

  przygotujStrefe($('strefaA'), $('plikA'), f => wczytajDoWykrywania(f, 'A'));
  przygotujStrefe($('strefaB'), $('plikB'), f => wczytajDoWykrywania(f, 'B'));

  $('przykladWykrywanie').addEventListener('click', () => {
    stan.obrazA = naPiksele(Przyklad.utworz(false));
    stan.zrodloB = Przyklad.utworz(true);
    ustawMiniature($('strefaA'), $('miniA'), stan.obrazA);
    ustawMiniature($('strefaB'), $('miniB'), naPiksele(stan.zrodloB));
    przygotujPare();
    przelicz();
  });

  // Podgląd na pustym ekranie: prawdziwy wynik algorytmu dla przykładowej pary
  function pokazPodglad() {
    const a = naPiksele(Przyklad.utworz(false));
    const b = naPiksele(Przyklad.utworz(true), { w: a.width, h: a.height });
    const t0 = performance.now();
    const w = Wykrywanie.wykryj(a, b, Wykrywanie.DOMYSLNE_PARAMETRY);
    const czas = performance.now() - t0;
    pokazNaPlotnie($('podgladA'), a);
    pokazNaPlotnie($('podgladB'), b);
    rysujRamki($('podgladB').getContext('2d'), w.obszary, '#1d5fbf');
    $('podgladOpis').textContent =
      `Algorytm zaznaczył ${w.obszary.length} różnic w ${czas.toFixed(0)} ms przy domyślnych parametrach. Otwórz przykład, aby zmieniać parametry i zobaczyć etapy przetwarzania.`;
  }
  setTimeout(pokazPodglad, 0);

  document.querySelectorAll('.przelacznik-obrazu .mini').forEach(b => {
    b.addEventListener('click', () => {
      stan.widok = b.dataset.widok;
      document.querySelectorAll('.przelacznik-obrazu .mini').forEach(x => x.classList.toggle('aktywna', x === b));
      rysujWynik();
    });
  });

  function przelicz() {
    if (!stan.obrazA || !stan.obrazB) return;
    const t0 = performance.now();
    stan.wynik = Wykrywanie.wykryj(stan.obrazA, stan.obrazB, odczytajParametry());
    const czas = performance.now() - t0;

    $('podglad').hidden = true;
    $('ukladWyniku').hidden = false;
    $('etapy').hidden = false;
    $('licznikRoznic').textContent = stan.wynik.obszary.length;
    $('czasObliczen').textContent =
      `Rozmiar obrazu: ${stan.wynik.szer} × ${stan.wynik.wys} px · czas obliczeń: ${czas.toFixed(0)} ms`;
    rysujWynik();
    rysujEtapy();
  }

  function rysujRamki(ctx, obszary, kolor, { numery = true, przerywana = false } = {}) {
    const grubosc = Math.max(2, ctx.canvas.width / 320);
    ctx.save();
    ctx.lineWidth = grubosc;
    ctx.strokeStyle = kolor;
    if (przerywana) ctx.setLineDash([grubosc * 3, grubosc * 2]);
    obszary.forEach((o, i) => {
      const m = 4;
      ctx.strokeRect(o.x - m, o.y - m, o.w + 2 * m, o.h + 2 * m);
      if (numery) {
        const r = Math.max(10, ctx.canvas.width / 80);
        const cx = Math.max(r, o.x - m), cy = Math.max(r, o.y - m);
        ctx.fillStyle = kolor;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = `700 ${Math.round(r * 1.1)}px Geist, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(i + 1, cx, cy + 1);
      }
    });
    ctx.restore();
  }

  function rysujWynik() {
    if (!stan.wynik) return;
    const plotno = $('plotnoWyniku');
    pokazNaPlotnie(plotno, stan.widok === 'A' ? stan.obrazA : stan.obrazB);
    rysujRamki(plotno.getContext('2d'), stan.wynik.obszary, '#1d5fbf');
  }

  function rysujEtapy() {
    const { etapy, szer, wys, obszary, prog } = stan.wynik;
    const P = Przetwarzanie;
    pokazNaPlotnie($('etap1'), P.naImageData(etapy.szaryA, szer, wys));
    pokazNaPlotnie($('etap2'), P.naImageData(etapy.rozmytyA, szer, wys));
    pokazNaPlotnie($('etap3'), P.naImageData(etapy.roznica, szer, wys, { normalizuj: true }));
    pokazNaPlotnie($('etap4'), P.naImageData(etapy.binarny, szer, wys, { binarny: true }));
    pokazNaPlotnie($('etap5'), P.naImageData(etapy.poMorfologii, szer, wys, { binarny: true }));
    $('opisProgu').textContent = `(T = ${prog}${poleOtsu.checked ? ', Otsu' : ''})`;

    // Etykiety: każdy zachowany obszar w innym kolorze, odrzucone – szare
    const kolory = new Map();
    obszary.forEach((o, i) => {
      const odcien = (i * 137.5) % 360;
      const rgb = P.hsvNaRgb(odcien, 0.75, 1);
      o.etykiety.forEach(e => kolory.set(e, rgb));
    });
    const img = new ImageData(szer, wys);
    for (let i = 0, j = 0; i < etapy.etykiety.length; i++, j += 4) {
      const e = etapy.etykiety[i];
      if (e === 0) { img.data[j] = img.data[j + 1] = img.data[j + 2] = 12; }
      else {
        const k = kolory.get(e) || [90, 90, 90];
        img.data[j] = k[0]; img.data[j + 1] = k[1]; img.data[j + 2] = k[2];
      }
      img.data[j + 3] = 255;
    }
    pokazNaPlotnie($('etap6'), img);
  }

  $('pobierzWynik').addEventListener('click', () => pobierzPlotno($('plotnoWyniku'), 'wykryte-roznice.png'));

  ustawDomyslneParametry();

  /* =====================================================
   * TRYB: GRA
   * ===================================================== */
  const gra = {
    zrodlo: null,          // obraz wczytany przez użytkownika (ImageData)
    poziom: 'sredni',
    oryginal: null, zmieniony: null, obszary: [],
    znalezione: new Set(), bledy: 0, start: 0, czasKonca: 0,
    zakonczona: false, rozwiazanie: false,
    chybienia: [], podpowiedz: null, wykryte: null,
    zegar: null, animacja: null,
  };

  przygotujStrefe($('strefaGra'), $('plikGra'), async plik => {
    try {
      const img = await wczytajPlik(plik);
      gra.zrodlo = naPiksele(img);
      ustawMiniature($('strefaGra'), $('miniGra'), gra.zrodlo);
      zaznaczScene(null);
    } catch (e) { alert(e.message); }
  });

  document.querySelectorAll('#poziom button').forEach(b => {
    b.addEventListener('click', () => {
      gra.poziom = b.dataset.poziom;
      document.querySelectorAll('#poziom button').forEach(x => x.classList.toggle('aktywna', x === b));
    });
  });

  $('liczbaRoznic').addEventListener('input', e => { $('oLiczba').textContent = e.target.value; });

  // Galeria przykładowych scen: kliknięcie od razu tworzy grę
  function zaznaczScene(id) {
    document.querySelectorAll('#galeriaScen .scena').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scena === id)));
  }

  function wybierzScene(id) {
    gra.zrodlo = naPiksele(Przyklad.utworzScene(id));
    ustawMiniature($('strefaGra'), $('miniGra'), gra.zrodlo);
    zaznaczScene(id);
    nowaGra();
    const plynnie = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('planszaGry').scrollIntoView({ behavior: plynnie ? 'smooth' : 'auto', block: 'start' });
  }

  Przyklad.SCENY.forEach(({ id, nazwa }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'scena';
    b.dataset.scena = id;
    b.setAttribute('aria-pressed', 'false');
    const c = document.createElement('canvas');
    const mini = Przyklad.utworzScene(id);
    c.width = 360; c.height = Math.round(360 * mini.height / mini.width);
    c.getContext('2d').drawImage(mini, 0, 0, c.width, c.height);
    const podpis = document.createElement('span');
    podpis.textContent = nazwa;
    b.append(c, podpis);
    b.addEventListener('click', () => wybierzScene(id));
    $('galeriaScen').appendChild(b);
  });

  $('generujGre').addEventListener('click', () => {
    if (!gra.zrodlo) {
      gra.zrodlo = naPiksele(Przyklad.utworzScene(Przyklad.SCENY[0].id));
      ustawMiniature($('strefaGra'), $('miniGra'), gra.zrodlo);
      zaznaczScene(Przyklad.SCENY[0].id);
    }
    nowaGra();
  });

  function formatCzasu(ms) {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function komunikat(tekst, sukces = false) {
    const k = $('komunikatGry');
    k.textContent = tekst;
    k.classList.toggle('sukces', sukces);
    k.hidden = !tekst;
  }

  function nowaGra() {
    const liczba = parseInt($('liczbaRoznic').value, 10);
    const { obraz, obszary } = Generator.generuj(gra.zrodlo, { liczba, poziom: gra.poziom });

    Object.assign(gra, {
      oryginal: gra.zrodlo, zmieniony: obraz, obszary,
      znalezione: new Set(), bledy: 0, start: performance.now(), czasKonca: 0,
      zakonczona: false, rozwiazanie: false, chybienia: [], podpowiedz: null, wykryte: null,
    });

    $('planszaGry').hidden = false;
    $('listaZmian').hidden = true;
    komunikat(obszary.length < liczba
      ? `Na tym obrazie udało się ukryć ${obszary.length} różnic (za mało miejsca na więcej).` : '');

    clearInterval(gra.zegar);
    gra.zegar = setInterval(aktualizujStatystyki, 500);
    aktualizujStatystyki();
    rysujPlansze();
    $('planszaGry').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function aktualizujStatystyki() {
    $('znalezione').textContent = `${gra.znalezione.size}/${gra.obszary.length}`;
    $('bledy').textContent = gra.bledy;
    const teraz = gra.zakonczona ? gra.czasKonca : performance.now();
    $('czasGry').textContent = formatCzasu(teraz - gra.start);
  }

  function zakonczGre() {
    gra.zakonczona = true;
    gra.czasKonca = performance.now();
    clearInterval(gra.zegar);
    aktualizujStatystyki();
  }

  /* ----- Rysowanie planszy ----- */
  function elipsa(ctx, o, kolor, grubosc, przerywana = false) {
    ctx.save();
    ctx.strokeStyle = kolor;
    ctx.lineWidth = grubosc;
    if (przerywana) ctx.setLineDash([grubosc * 2.5, grubosc * 1.5]);
    ctx.beginPath();
    ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w * 0.62, o.h * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function rysujPlansze() {
    const teraz = performance.now();
    gra.chybienia = gra.chybienia.filter(c => teraz - c.czas < 900);
    if (gra.podpowiedz && teraz > gra.podpowiedz.koniec) gra.podpowiedz = null;

    [['graLewy', gra.oryginal], ['graPrawy', gra.zmieniony]].forEach(([id, obraz], strona) => {
      const plotno = $(id);
      pokazNaPlotnie(plotno, obraz);
      const ctx = plotno.getContext('2d');
      const g = Math.max(3, plotno.width / 220);

      gra.obszary.forEach((o, i) => {
        if (gra.znalezione.has(i)) elipsa(ctx, o, '#1f9d4c', g);
        else if (gra.rozwiazanie) elipsa(ctx, o, '#ff9f43', g, true);
      });

      if (gra.podpowiedz) {
        const puls = 0.5 + 0.5 * Math.sin(teraz / 120);
        elipsa(ctx, gra.obszary[gra.podpowiedz.indeks], `rgba(29, 95, 191, ${0.35 + 0.65 * puls})`, g * 1.3);
      }

      if (gra.wykryte && strona === 1) rysujRamki(ctx, gra.wykryte, '#1d5fbf', { numery: false, przerywana: true });

      gra.chybienia.forEach(c => {
        const alfa = 1 - (teraz - c.czas) / 900;
        const r = plotno.width / 60;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 92, 108, ${alfa})`;
        ctx.lineWidth = g; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(c.x - r, c.y - r); ctx.lineTo(c.x + r, c.y + r);
        ctx.moveTo(c.x + r, c.y - r); ctx.lineTo(c.x - r, c.y + r);
        ctx.stroke();
        ctx.restore();
      });
    });

    // animacja trwa, dopóki widoczne są chybienia lub podpowiedź
    cancelAnimationFrame(gra.animacja);
    if (gra.chybienia.length || gra.podpowiedz) gra.animacja = requestAnimationFrame(rysujPlansze);
  }

  /* ----- Kliknięcia ----- */
  function obsluzKlikniecie(e) {
    if (!gra.oryginal || gra.zakonczona) return;
    const plotno = e.currentTarget;
    const prost = plotno.getBoundingClientRect();
    const x = (e.clientX - prost.left) * (plotno.width / prost.width);
    const y = (e.clientY - prost.top) * (plotno.height / prost.height);

    // trafienie: kliknięcie w obszarze zmiany powiększonym o 15% marginesu
    const indeks = gra.obszary.findIndex(o => {
      const mx = o.w * 0.15, my = o.h * 0.15;
      return x >= o.x - mx && x <= o.x + o.w + mx && y >= o.y - my && y <= o.y + o.h + my;
    });

    if (indeks === -1) {
      gra.bledy++;
      gra.chybienia.push({ x, y, czas: performance.now() });
    } else if (!gra.znalezione.has(indeks)) {
      gra.znalezione.add(indeks);
      if (gra.podpowiedz && gra.podpowiedz.indeks === indeks) gra.podpowiedz = null;
      if (gra.znalezione.size === gra.obszary.length) {
        zakonczGre();
        komunikat(`Brawo! Wszystkie różnice znalezione w czasie ${formatCzasu(gra.czasKonca - gra.start)}. Liczba błędów: ${gra.bledy}.`, true);
        pokazListeZmian();
      }
    }
    aktualizujStatystyki();
    rysujPlansze();
  }
  $('graLewy').addEventListener('click', obsluzKlikniecie);
  $('graPrawy').addEventListener('click', obsluzKlikniecie);

  /* ----- Przyciski gry ----- */
  $('podpowiedz').addEventListener('click', () => {
    if (!gra.oryginal || gra.zakonczona) return;
    const nieznalezione = gra.obszary.map((_, i) => i).filter(i => !gra.znalezione.has(i));
    if (!nieznalezione.length) return;
    gra.podpowiedz = { indeks: nieznalezione[Math.floor(Math.random() * nieznalezione.length)], koniec: performance.now() + 1600 };
    rysujPlansze();
  });

  $('pokazRozwiazanie').addEventListener('click', () => {
    if (!gra.oryginal) return;
    gra.rozwiazanie = true;
    if (!gra.zakonczona) {
      zakonczGre();
      komunikat(`Rozwiązanie: znaleziono ${gra.znalezione.size} z ${gra.obszary.length} różnic. Pozostałe zaznaczono na pomarańczowo.`);
    }
    pokazListeZmian();
    rysujPlansze();
  });

  // Weryfikacja: algorytm wykrywania uruchomiony na parze obrazów z generatora
  $('sprawdzAlgorytmem').addEventListener('click', () => {
    if (!gra.oryginal) return;
    const wynik = Wykrywanie.wykryj(gra.oryginal, gra.zmieniony);
    gra.wykryte = wynik.obszary;

    const przecinaja = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    gra.obszary.forEach(o => { o.wykryta = wynik.obszary.some(w => przecinaja(o, w)); });
    const trafione = gra.obszary.filter(o => o.wykryta).length;
    const falszywe = wynik.obszary.filter(w => !gra.obszary.some(o => przecinaja(o, w))).length;

    komunikat(`Algorytm wykrywania znalazł ${trafione} z ${gra.obszary.length} ukrytych różnic ` +
      `(skuteczność ${Math.round(100 * trafione / gra.obszary.length)}%). ` +
      `Fałszywe wykrycia: ${falszywe}. Wykryte obszary zaznaczono przerywaną ramką.`, trafione === gra.obszary.length);
    pokazListeZmian();
    rysujPlansze();
  });

  function pokazListeZmian() {
    const lista = $('listaZmianElementy');
    lista.innerHTML = '';
    gra.obszary.forEach((o, i) => {
      const li = document.createElement('li');
      const status = [];
      if (gra.znalezione.has(i)) status.push('znaleziona');
      if (o.wykryta !== undefined) status.push(o.wykryta ? 'wykryta przez algorytm' : 'niewykryta przez algorytm');
      li.innerHTML = `<b>${o.nazwa}</b>${status.length ? ' – ' + status.join(', ') : ''}`;
      lista.appendChild(li);
    });
    $('listaZmian').hidden = false;
  }

  // Zapis obu obrazów obok siebie jako jeden plik PNG
  $('pobierzGre').addEventListener('click', () => {
    if (!gra.oryginal) return;
    const { width: w, height: h } = gra.oryginal;
    const odstep = 16;
    const c = document.createElement('canvas');
    c.width = w * 2 + odstep; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.putImageData(gra.oryginal, 0, 0);
    ctx.putImageData(gra.zmieniony, w + odstep, 0);
    pobierzPlotno(c, 'znajdz-roznice.png');
  });
})();
