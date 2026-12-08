/*
 * generator.js
 * Tryb „Generator gry” – na podstawie jednego zdjęcia tworzy jego kopię
 * z kilkoma ukrytymi różnicami.
 *
 * Generator działa na poziomie obiektów:
 *  1. wyszukuje na obrazie wyraźne obiekty na jednolitym tle (segmentacja),
 *  2. dla każdego obiektu wykonuje jedną zmianę (kolor, usunięcie, odbicie,
 *     przesunięcie, zmiana rozmiaru, skopiowanie),
 *  3. tło po usuniętym obiekcie odtwarzane jest fragmentem obrazu
 *     dopasowanym do otoczenia (dopasowanie wzorca),
 *  4. krawędzie obiektu wklejane są z uwzględnieniem przezroczystości
 *     pikseli brzegowych, dzięki czemu zmiana nie zostawia śladów.
 */
const Generator = (() => {
  const P = Przetwarzanie;

  const NAZWY_ZMIAN = {
    kolor: 'Zmiana koloru obiektu',
    usuniecie: 'Usunięcie obiektu',
    odbicie: 'Odbicie lustrzane obiektu',
    przesuniecie: 'Przesunięcie obiektu',
    rozmiar: 'Zmiana rozmiaru obiektu',
    kopia: 'Dodanie obiektu',
  };

  // okno – zakres wielkości przeszukiwanych okien (ułamek krótszego boku obrazu)
  // sila – intensywność zmian
  const POZIOMY = {
    latwy:  { okno: [0.10, 0.24], sila: 1.0 },
    sredni: { okno: [0.07, 0.17], sila: 0.8 },
    trudny: { okno: [0.045, 0.12], sila: 0.6 },
  };

  const losowa = (min, max) => min + Math.random() * (max - min);
  const wymieszaj = (tab) => {
    for (let i = tab.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [tab[i], tab[j]] = [tab[j], tab[i]];
    }
    return tab;
  };
  const nachodza = (a, b, odstep = 0) =>
    a.x - odstep < b.x + b.w && b.x - odstep < a.x + a.w &&
    a.y - odstep < b.y + b.h && b.y - odstep < a.y + a.h;
  const ogranicz = (v, min, max) => Math.max(min, Math.min(max, v));

  /* =====================================================
   * Obraz całkowy – suma w dowolnym prostokącie w czasie stałym
   * ===================================================== */
  function obrazCalkowy(zrodlo, szer, wys) {
    const I = new Float64Array((szer + 1) * (wys + 1));
    for (let y = 1; y <= wys; y++) {
      let sumaWiersza = 0;
      for (let x = 1; x <= szer; x++) {
        sumaWiersza += zrodlo[(y - 1) * szer + (x - 1)];
        I[y * (szer + 1) + x] = I[(y - 1) * (szer + 1) + x] + sumaWiersza;
      }
    }
    return I;
  }

  function sredniaWObszarze(I, szer, x, y, w, h) {
    const S = szer + 1;
    return (I[(y + h) * S + (x + w)] - I[y * S + (x + w)] - I[(y + h) * S + x] + I[y * S + x]) / (w * h);
  }

  /* =====================================================
   * Pomocnicze operacje na kolorach
   * ===================================================== */
  function odleglosc(d, i, k) {
    const j = i * 4;
    const a = d[j] - k[0], b = d[j + 1] - k[1], c = d[j + 2] - k[2];
    return Math.sqrt(a * a + b * b + c * c);
  }

  // Próbkowanie dwuliniowe koloru w punkcie o współrzędnych niecałkowitych
  function probka(obraz, x, y) {
    const { data, width, height } = obraz;
    x = ogranicz(x, 0, width - 1.001); y = ogranicz(y, 0, height - 1.001);
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const i00 = (y0 * width + x0) * 4, i10 = i00 + 4, i01 = i00 + width * 4, i11 = i01 + 4;
    const wynik = [0, 0, 0];
    for (let c = 0; c < 3; c++) {
      wynik[c] = (data[i00 + c] * (1 - fx) + data[i10 + c] * fx) * (1 - fy) +
                 (data[i01 + c] * (1 - fx) + data[i11 + c] * fx) * fy;
    }
    return wynik;
  }

  /* =====================================================
   * 1. Wyszukiwanie obiektów (segmentacja w oknie)
   * ===================================================== */
  // W losowym oknie tło szacowane jest na podstawie pikseli brzegowych.
  // Jeśli brzeg jest jednolity, piksele wyraźnie różniące się od tła tworzą
  // maskę obiektu. Wybierany jest największy spójny obszar maski.
  function analizujOkno(obraz, x, y, w, h, luzny = false) {
    const { data, width: W } = obraz;

    const brzeg = [];
    for (let xx = x; xx < x + w; xx++) brzeg.push(y * W + xx, (y + h - 1) * W + xx);
    for (let yy = y + 1; yy < y + h - 1; yy++) brzeg.push(yy * W + x, yy * W + x + w - 1);

    const tlo = [0, 0, 0];
    for (const i of brzeg) { tlo[0] += data[i * 4]; tlo[1] += data[i * 4 + 1]; tlo[2] += data[i * 4 + 2]; }
    tlo[0] /= brzeg.length; tlo[1] /= brzeg.length; tlo[2] /= brzeg.length;
    let wariancja = 0;
    for (const i of brzeg) wariancja += odleglosc(data, i, tlo) ** 2;
    const odchylenie = Math.sqrt(wariancja / brzeg.length);
    if (odchylenie > (luzny ? 45 : 30)) return null; // tło nie jest jednolite

    const prog = Math.max(30, 3.2 * odchylenie);
    const maska = new Uint8Array(w * h);
    let liczba = 0;
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        if (odleglosc(data, (y + yy) * W + (x + xx), tlo) > prog) { maska[yy * w + xx] = 1; liczba++; }
      }
    }
    // obiekt nie może dotykać brzegu okna (musi się w nim mieścić w całości);
    // w trybie luźnym dopuszczalny jest niewielki kontakt z brzegiem
    let naBrzegu = 0;
    for (let xx = 0; xx < w; xx++) naBrzegu += maska[xx] + maska[(h - 1) * w + xx];
    for (let yy = 1; yy < h - 1; yy++) naBrzegu += maska[yy * w] + maska[yy * w + w - 1];
    if (naBrzegu > (luzny ? 0.04 * brzeg.length : 0)) return null;

    const udzial = liczba / (w * h);
    if (udzial < 0.04 || udzial > 0.6) return null;

    const { etykiety, obszary } = P.etykietowanie(maska, w, h);
    const najwiekszy = obszary.reduce((a, b) => (b.pole > a.pole ? b : a));
    if (najwiekszy.pole < 60 || najwiekszy.w < 6 || najwiekszy.h < 6) return null;

    // lokalny obszar roboczy: prostokąt obiektu z marginesem
    const m = 4;
    const ox = ogranicz(x + najwiekszy.x - m, 0, obraz.width - 1);
    const oy = ogranicz(y + najwiekszy.y - m, 0, obraz.height - 1);
    const lw = Math.min(obraz.width - ox, najwiekszy.w + 2 * m);
    const lh = Math.min(obraz.height - oy, najwiekszy.h + 2 * m);
    const maskaObiektu = new Uint8Array(lw * lh);
    let kontrast = 0, nasycenie = 0, jasnosc = 0;
    for (let yy = 0; yy < lh; yy++) {
      for (let xx = 0; xx < lw; xx++) {
        const wx = ox + xx - x, wy = oy + yy - y;
        if (wx < 0 || wy < 0 || wx >= w || wy >= h) continue;
        if (etykiety[wy * w + wx] === najwiekszy.etykieta) {
          maskaObiektu[yy * lw + xx] = 1;
          const gi = (oy + yy) * W + (ox + xx);
          kontrast += odleglosc(data, gi, tlo);
          const [, s, v] = P.rgbNaHsv(data[gi * 4], data[gi * 4 + 1], data[gi * 4 + 2]);
          nasycenie += s; jasnosc += v;
        }
      }
    }
    const n = najwiekszy.pole;
    return {
      ox, oy, lw, lh, maska: maskaObiektu, tlo,
      kontrast: kontrast / n, nasycenie: nasycenie / n, jasnosc: jasnosc / n, pole: n,
      ramka: { x: x + najwiekszy.x, y: y + najwiekszy.y, w: najwiekszy.w, h: najwiekszy.h },
    };
  }

  function znajdzObiekty(obraz, ustawienia, luzny = false) {
    const W = obraz.width, H = obraz.height, bok = Math.min(W, H);
    const kandydaci = [];
    for (let i = 0; i < 1800; i++) {
      const s = bok * losowa(ustawienia.okno[0], ustawienia.okno[1]);
      const w = Math.round(s * losowa(0.8, 1.4)), h = Math.round(s * losowa(0.8, 1.4));
      if (w >= W - 4 || h >= H - 4) continue;
      const x = Math.floor(losowa(2, W - w - 2)), y = Math.floor(losowa(2, H - h - 2));
      const o = analizujOkno(obraz, x, y, w, h, luzny);
      if (o) kandydaci.push(o);
    }
    // wiele okien obejmuje ten sam obiekt – zostawiamy po jednym
    wymieszaj(kandydaci);
    const unikalne = [];
    for (const k of kandydaci) if (unikalne.every(u => !nachodza(u.ramka, k.ramka, 6))) unikalne.push(k);
    return unikalne;
  }

  /* =====================================================
   * 2. Dopasowanie fragmentu tła (do usuwania i wklejania)
   * ===================================================== */
  // Szuka przesunięcia (dx, dy), dla którego pierścień pikseli wokół obiektu
  // najlepiej pasuje do pierścienia w miejscu docelowym, a wnętrze miejsca
  // docelowego jest gładkie (mało krawędzi – brak innych obiektów).
  function znajdzPrzesuniecie(obraz, ob, pierscien, I, zajete, zakres) {
    const { data, width: W, height: H } = obraz;
    let najlepszy = null;
    for (let proba = 0; proba < 300; proba++) {
      const dx = Math.round(losowa(-zakres.max, zakres.max) * ob.lw);
      const dy = Math.round(losowa(-zakres.max, zakres.max) * ob.lh * zakres.pion);
      if (Math.abs(dx) < zakres.min * ob.lw && Math.abs(dy) < zakres.min * ob.lh) continue;
      const cel = { x: ob.ox + dx, y: ob.oy + dy, w: ob.lw, h: ob.lh };
      if (cel.x < 0 || cel.y < 0 || cel.x + cel.w > W || cel.y + cel.h > H) continue;
      if (zajete.some(z => nachodza(z, cel, 4))) continue;

      let koszt = 0;
      const przes = dy * W + dx;
      for (const i of pierscien) {
        const a = i * 4, b = (i + przes) * 4;
        koszt += Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2]);
      }
      koszt = koszt / pierscien.length + 2 * sredniaWObszarze(I, W, cel.x, cel.y, cel.w, cel.h);
      if (!najlepszy || koszt < najlepszy.koszt) najlepszy = { dx, dy, koszt };
    }
    return najlepszy;
  }

  // Maska obiektu poszerzona dylatacją i pierścień otaczający (indeksy globalne)
  function przygotujMaski(obraz, ob) {
    const W = obraz.width;
    const poszerzona1 = P.dylatacja(ob.maska, ob.lw, ob.lh, 1);
    const poszerzona2 = P.dylatacja(ob.maska, ob.lw, ob.lh, 2);
    const zewnetrzna = P.dylatacja(ob.maska, ob.lw, ob.lh, 4);
    const pierscien = [], obszarUsuwania = [];
    for (let yy = 0; yy < ob.lh; yy++) {
      for (let xx = 0; xx < ob.lw; xx++) {
        const l = yy * ob.lw + xx, g = (ob.oy + yy) * W + (ob.ox + xx);
        if (poszerzona2[l]) obszarUsuwania.push(g);
        else if (zewnetrzna[l]) pierscien.push(g);
      }
    }
    return { poszerzona1, pierscien, obszarUsuwania };
  }

  /* =====================================================
   * 3. Operacje na obiekcie
   * ===================================================== */
  // Usunięcie: piksele obiektu zastępowane są dopasowanym fragmentem tła
  function usunObiekt(zrodlo, cel, maski, przes) {
    const s = zrodlo.data, d = cel.data, W = zrodlo.width;
    const p = przes.dy * W + przes.dx;
    for (const g of maski.obszarUsuwania) {
      const a = g * 4, b = (g + p) * 4;
      d[a] = s[b]; d[a + 1] = s[b + 1]; d[a + 2] = s[b + 2];
    }
  }

  // Wklejenie obiektu po przekształceniu geometrycznym.
  // transformacja: (x, y) docelowe → (x, y) źródłowe.
  // Piksele brzegowe obiektu są częściowo przezroczyste: ich udział α
  // wyznaczany jest z odległości koloru od tła, a nowe tło „prześwituje”:
  // wynik = źródło + (1 − α) · (nowe tło − stare tło)
  function wklejObiekt(zrodlo, cel, ob, maski, granice, transformacja) {
    const d = cel.data, W = zrodlo.width, H = zrodlo.height;
    const x0 = Math.max(0, Math.floor(granice.x)), y0 = Math.max(0, Math.floor(granice.y));
    const x1 = Math.min(W, Math.ceil(granice.x + granice.w)), y1 = Math.min(H, Math.ceil(granice.y + granice.h));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const [sx, sy] = transformacja(x + 0.5, y + 0.5);
        const lx = Math.floor(sx) - ob.ox, ly = Math.floor(sy) - ob.oy;
        if (lx < 0 || ly < 0 || lx >= ob.lw || ly >= ob.lh || !maski.poszerzona1[ly * ob.lw + lx]) continue;
        const kolor = probka(zrodlo, sx - 0.5, sy - 0.5);
        const dl = Math.hypot(kolor[0] - ob.tlo[0], kolor[1] - ob.tlo[1], kolor[2] - ob.tlo[2]);
        const alfa = ogranicz(dl / ob.kontrast, 0, 1);
        const i = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) d[i + c] = kolor[c] + (1 - alfa) * (d[i + c] - ob.tlo[c]);
      }
    }
  }

  // Zmiana koloru: przesunięcie odcienia w HSV (obiekty kolorowe)
  // lub zmiana jasności (obiekty szare, np. białe chmury)
  function zmienKolor(zrodlo, cel, ob, maski, sila) {
    const s = zrodlo.data, d = cel.data, W = zrodlo.width;
    const kolorowy = ob.nasycenie > 0.2;
    const przesuniecie = losowa(70, 160) * sila * (Math.random() < 0.5 ? -1 : 1);
    const wspolczynnik = ob.jasnosc > 0.5 ? 1 - 0.4 * sila : 1 + 0.9 * sila;
    for (let yy = 0; yy < ob.lh; yy++) {
      for (let xx = 0; xx < ob.lw; xx++) {
        if (!maski.poszerzona1[yy * ob.lw + xx]) continue;
        const g = (ob.oy + yy) * W + (ob.ox + xx), i = g * 4;
        const alfa = ogranicz(odleglosc(s, g, ob.tlo) / ob.kontrast, 0, 1);
        let [h, sat, v] = P.rgbNaHsv(s[i], s[i + 1], s[i + 2]);
        if (kolorowy) h = (h + przesuniecie + 360) % 360;
        else v = Math.min(1, v * wspolczynnik);
        const nowy = P.hsvNaRgb(h, sat, v);
        for (let c = 0; c < 3; c++) d[i + c] = s[i + c] * (1 - alfa) + nowy[c] * alfa;
      }
    }
  }

  /* =====================================================
   * 4. Wykonanie jednej zmiany danego typu
   * ===================================================== */
  function wykonajZmiane(typ, zrodlo, cel, ob, I, zajete, sila) {
    const maski = przygotujMaski(zrodlo, ob);
    const r = ob.ramka;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;

    switch (typ) {
      case 'kolor':
        zmienKolor(zrodlo, cel, ob, maski, sila);
        return true;

      case 'usuniecie': {
        const tlo = znajdzPrzesuniecie(zrodlo, ob, maski.pierscien, I, zajete, { min: 1, max: 3, pion: 1 });
        if (!tlo || tlo.koszt > 60) return false;
        usunObiekt(zrodlo, cel, maski, tlo);
        return true;
      }

      case 'odbicie': {
        const tlo = znajdzPrzesuniecie(zrodlo, ob, maski.pierscien, I, zajete, { min: 1, max: 3, pion: 1 });
        if (!tlo || tlo.koszt > 60) return false;
        usunObiekt(zrodlo, cel, maski, tlo);
        wklejObiekt(zrodlo, cel, ob, maski, { x: ob.ox, y: ob.oy, w: ob.lw, h: ob.lh },
          (x, y) => [2 * cx - x, y]);
        return true;
      }

      case 'rozmiar': {
        const tlo = znajdzPrzesuniecie(zrodlo, ob, maski.pierscien, I, zajete, { min: 1, max: 3, pion: 1 });
        if (!tlo || tlo.koszt > 60) return false;
        const k = Math.random() < 0.6 ? 1 + 0.4 * sila : 1 - 0.3 * sila;
        const granice = { x: cx - (ob.lw / 2) * k, y: cy - (ob.lh / 2) * k, w: ob.lw * k, h: ob.lh * k };
        if (granice.x < 0 || granice.y < 0 || granice.x + granice.w > zrodlo.width || granice.y + granice.h > zrodlo.height) return false;
        if (zajete.some(z => nachodza(z, granice, 4))) return false;
        usunObiekt(zrodlo, cel, maski, tlo);
        wklejObiekt(zrodlo, cel, ob, maski, granice, (x, y) => [cx + (x - cx) / k, cy + (y - cy) / k]);
        return true;
      }

      case 'przesuniecie':
      case 'kopia': {
        // miejsce docelowe: niedaleko (przesunięcie) lub dalej (kopia), z podobnym tłem
        const zakres = typ === 'przesuniecie' ? { min: 0.45, max: 0.9, pion: 0.5 } : { min: 1.2, max: 3.5, pion: 1 };
        const cel2 = znajdzPrzesuniecie(zrodlo, ob, maski.pierscien, I, zajete, zakres);
        if (!cel2 || cel2.koszt > 60) return false;
        if (typ === 'przesuniecie') {
          const tlo = znajdzPrzesuniecie(zrodlo, ob, maski.pierscien, I, zajete, { min: 1, max: 3, pion: 1 });
          if (!tlo || tlo.koszt > 60) return false;
          usunObiekt(zrodlo, cel, maski, tlo);
        }
        wklejObiekt(zrodlo, cel, ob, maski,
          { x: ob.ox + cel2.dx, y: ob.oy + cel2.dy, w: ob.lw, h: ob.lh },
          (x, y) => [x - cel2.dx, y - cel2.dy]);
        return true;
      }
    }
    return false;
  }

  // Wyznacza prostokąt, w którym zmiana jest faktycznie widoczna.
  // Oba obrazy są najpierw rozmywane filtrem Gaussa – dzięki temu podmiana
  // drobnej tekstury (np. innych źdźbeł trawy) nie jest liczona jako zmiana,
  // a wykrywane są tylko zmiany widoczne dla oka (kształt, kolor, położenie).
  function zmienionyObszar(a, b, prostokat) {
    const W = a.width, H = a.height;
    const x0 = Math.max(0, Math.floor(prostokat.x)), y0 = Math.max(0, Math.floor(prostokat.y));
    const x1 = Math.min(W, Math.ceil(prostokat.x + prostokat.w)), y1 = Math.min(H, Math.ceil(prostokat.y + prostokat.h));
    const w = x1 - x0, h = y1 - y0;
    if (w <= 0 || h <= 0) return { liczba: 0 };

    const suma = new Float32Array(w * h);
    for (let c = 0; c < 3; c++) {
      const ka = new Float32Array(w * h), kb = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = ((y0 + y) * W + (x0 + x)) * 4 + c;
          ka[y * w + x] = a.data[i]; kb[y * w + x] = b.data[i];
        }
      }
      const ra = P.filtrGaussa(ka, w, h, 2.5), rb = P.filtrGaussa(kb, w, h, 2.5);
      for (let i = 0; i < suma.length; i++) suma[i] += Math.abs(ra[i] - rb[i]);
    }

    let minX = W, minY = H, maxX = -1, maxY = -1, liczba = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (suma[y * w + x] > 40) {
          liczba++;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return { liczba: 0 };
    return { liczba, x: x0 + minX, y: y0 + minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  /* =====================================================
   * Główna funkcja generatora
   * ===================================================== */
  function generuj(obraz, { liczba = 6, poziom = 'sredni' } = {}) {
    const ustawienia = POZIOMY[poziom] || POZIOMY.sredni;
    const W = obraz.width, H = obraz.height;

    // mapa szczegółów (moduł gradientu Sobela) i jej obraz całkowy
    const szary = P.skalaSzarosci(obraz);
    const I = obrazCalkowy(P.sobel(P.filtrGaussa(szary, W, H, 1), W, H), W, H);

    const obiekty = znajdzObiekty(obraz, ustawienia);
    const cel = new ImageData(new Uint8ClampedArray(obraz.data), W, H);
    const zajete = [];
    const obszary = [];
    const typy = wymieszaj(['kolor', 'usuniecie', 'odbicie', 'przesuniecie', 'rozmiar', 'kopia']);
    let kolejny = 0;

    const probuj = (lista) => {
      for (const ob of lista) {
        if (obszary.length >= liczba) break;
        if (zajete.some(z => nachodza(z, ob.ramka, 6))) continue;

        for (let t = 0; t < typy.length; t++) {
          const typ = typy[(kolejny + t) % typy.length];
          const kopiaZapasowa = cel.data.slice();
          const ok = wykonajZmiane(typ, obraz, cel, ob, I, zajete, ustawienia.sila);

          // sprawdzenie, czy zmiana jest widoczna (np. odbicie symetrycznego obiektu nic nie zmienia)
          const obszarSprawdzany = { x: ob.ox - ob.lw * 4, y: ob.oy - ob.lh * 4, w: ob.lw * 9, h: ob.lh * 9 };
          const przed = { data: kopiaZapasowa, width: W, height: H };
          const zmiana = ok ? zmienionyObszar(przed, cel, obszarSprawdzany) : { liczba: 0 };
          if (zmiana.liczba >= Math.max(50, ob.pole * 0.35) && zmiana.w * zmiana.h < W * H * 0.12) {
            obszary.push({ x: zmiana.x, y: zmiana.y, w: zmiana.w, h: zmiana.h, typ, nazwa: NAZWY_ZMIAN[typ] });
            zajete.push({ x: zmiana.x - 8, y: zmiana.y - 8, w: zmiana.w + 16, h: zmiana.h + 16 });
            kolejny++;
            break;
          }
          cel.data.set(kopiaZapasowa); // cofnięcie nieudanej zmiany
        }
      }
    };

    // najpierw obiekty o wielkości odpowiedniej dla poziomu trudności,
    // a gdy jest ich za mało – obiekty o dowolnej wielkości
    const SZEROKI_ZAKRES = { okno: [0.04, 0.26], sila: ustawienia.sila };
    probuj(obiekty);
    if (obszary.length < liczba) probuj(znajdzObiekty(obraz, SZEROKI_ZAKRES));

    // Tryb zapasowy: gdy brakuje wyraźnych obiektów (np. bardzo szczegółowe
    // zdjęcie), szukamy obiektów z luźniejszymi kryteriami i zmieniamy tylko ich kolor.
    if (obszary.length < liczba) {
      for (const ob of znajdzObiekty(obraz, SZEROKI_ZAKRES, true)) {
        if (obszary.length >= liczba) break;
        if (zajete.some(z => nachodza(z, ob.ramka, 6))) continue;
        const kopiaZapasowa = cel.data.slice();
        zmienKolor(obraz, cel, ob, przygotujMaski(obraz, ob), ustawienia.sila);
        const zmiana = zmienionyObszar({ data: kopiaZapasowa, width: W, height: H }, cel,
          { x: ob.ox, y: ob.oy, w: ob.lw, h: ob.lh });
        if (zmiana.liczba >= Math.max(50, ob.pole * 0.35)) {
          obszary.push({ x: zmiana.x, y: zmiana.y, w: zmiana.w, h: zmiana.h, typ: 'kolor', nazwa: NAZWY_ZMIAN.kolor });
          zajete.push({ x: zmiana.x - 8, y: zmiana.y - 8, w: zmiana.w + 16, h: zmiana.h + 16 });
        } else cel.data.set(kopiaZapasowa);
      }
    }

    return { obraz: cel, obszary };
  }

  return { generuj, NAZWY_ZMIAN };
})();
