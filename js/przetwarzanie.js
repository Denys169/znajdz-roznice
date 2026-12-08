/*
 * przetwarzanie.js
 * Podstawowe operacje przetwarzania obrazu zaimplementowane samodzielnie,
 * bezpośrednio na tablicach pikseli (bez zewnętrznych bibliotek).
 *
 * Konwencje:
 *  - obraz w skali szarości: Float32Array o długości szerokosc * wysokosc,
 *    wartości w zakresie 0–255, indeks piksela = y * szerokosc + x,
 *  - obraz binarny: Uint8Array z wartościami 0 (tło) lub 1 (obiekt).
 */
const Przetwarzanie = (() => {

  /* ---------- Konwersja do skali szarości ---------- */
  // Jasność wyznaczana jako średnia ważona składowych RGB (wagi wg ITU-R BT.601).
  function skalaSzarosci(imageData) {
    const { data, width, height } = imageData;
    const wynik = new Float32Array(width * height);
    for (let i = 0, j = 0; i < wynik.length; i++, j += 4) {
      wynik[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
    }
    return wynik;
  }

  /* ---------- Pojedynczy kanał RGB ---------- */
  // c = 0 → R, 1 → G, 2 → B
  function kanal(imageData, c) {
    const { data, width, height } = imageData;
    const wynik = new Float32Array(width * height);
    for (let i = 0, j = c; i < wynik.length; i++, j += 4) wynik[i] = data[j];
    return wynik;
  }

  /* ---------- Filtr Gaussa ---------- */
  // Jednowymiarowa maska Gaussa o promieniu 3σ, znormalizowana do sumy 1.
  function maskaGaussa(sigma) {
    const promien = Math.max(1, Math.ceil(3 * sigma));
    const maska = new Float32Array(2 * promien + 1);
    let suma = 0;
    for (let i = -promien; i <= promien; i++) {
      const v = Math.exp(-(i * i) / (2 * sigma * sigma));
      maska[i + promien] = v;
      suma += v;
    }
    for (let i = 0; i < maska.length; i++) maska[i] /= suma;
    return maska;
  }

  // Splot z maską Gaussa. Filtr 2D jest separowalny, dlatego wykonujemy
  // dwa przebiegi 1D: najpierw w poziomie, potem w pionie.
  // Piksele spoza obrazu zastępowane są najbliższym pikselem brzegowym.
  function filtrGaussa(zrodlo, szer, wys, sigma) {
    if (sigma <= 0) return Float32Array.from(zrodlo);
    const maska = maskaGaussa(sigma);
    const r = (maska.length - 1) / 2;
    const tmp = new Float32Array(szer * wys);
    const wynik = new Float32Array(szer * wys);

    for (let y = 0; y < wys; y++) {
      const wiersz = y * szer;
      for (let x = 0; x < szer; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) {
          const xx = Math.min(szer - 1, Math.max(0, x + k));
          s += zrodlo[wiersz + xx] * maska[k + r];
        }
        tmp[wiersz + x] = s;
      }
    }
    for (let y = 0; y < wys; y++) {
      for (let x = 0; x < szer; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) {
          const yy = Math.min(wys - 1, Math.max(0, y + k));
          s += tmp[yy * szer + x] * maska[k + r];
        }
        wynik[y * szer + x] = s;
      }
    }
    return wynik;
  }

  /* ---------- Odejmowanie obrazów ---------- */
  // Obraz różnicowy: D(x, y) = |A(x, y) − B(x, y)|
  function roznicaBezwzgledna(a, b) {
    const wynik = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) wynik[i] = Math.abs(a[i] - b[i]);
    return wynik;
  }

  /* ---------- Histogram ---------- */
  function histogram(zrodlo) {
    const h = new Uint32Array(256);
    for (let i = 0; i < zrodlo.length; i++) {
      h[Math.min(255, Math.max(0, Math.round(zrodlo[i])))]++;
    }
    return h;
  }

  /* ---------- Automatyczny dobór progu – metoda Otsu ---------- */
  // Wybierany jest próg maksymalizujący wariancję międzyklasową
  // dwóch grup pikseli (tło i obiekt).
  function progOtsu(zrodlo) {
    const h = histogram(zrodlo);
    const n = zrodlo.length;
    let sumaCalkowita = 0;
    for (let i = 0; i < 256; i++) sumaCalkowita += i * h[i];

    let sumaTla = 0, wagaTla = 0, najlepszaWariancja = -1, prog = 0;
    for (let t = 0; t < 256; t++) {
      wagaTla += h[t];
      if (wagaTla === 0) continue;
      const wagaObiektu = n - wagaTla;
      if (wagaObiektu === 0) break;
      sumaTla += t * h[t];
      const sredniaTla = sumaTla / wagaTla;
      const sredniaObiektu = (sumaCalkowita - sumaTla) / wagaObiektu;
      const wariancja = wagaTla * wagaObiektu * (sredniaTla - sredniaObiektu) ** 2;
      if (wariancja > najlepszaWariancja) {
        najlepszaWariancja = wariancja;
        prog = t;
      }
    }
    return prog;
  }

  /* ---------- Progowanie (binaryzacja) ---------- */
  function progowanie(zrodlo, prog) {
    const wynik = new Uint8Array(zrodlo.length);
    for (let i = 0; i < zrodlo.length; i++) wynik[i] = zrodlo[i] > prog ? 1 : 0;
    return wynik;
  }

  /* ---------- Morfologia matematyczna ---------- */
  // Element strukturalny: kwadrat o boku 2r + 1. Kwadrat jest separowalny,
  // więc erozję i dylatację liczymy dwoma przebiegami (poziomym i pionowym).
  // tryb = 'min' → erozja, tryb = 'max' → dylatacja.
  function przebiegMorfologiczny(bin, szer, wys, r, tryb) {
    const erozja = tryb === 'min';
    const tmp = new Uint8Array(bin.length);
    const wynik = new Uint8Array(bin.length);

    for (let y = 0; y < wys; y++) {
      const wiersz = y * szer;
      for (let x = 0; x < szer; x++) {
        let v = erozja ? 1 : 0;
        for (let k = -r; k <= r; k++) {
          const xx = x + k;
          if (xx < 0 || xx >= szer) continue;
          const p = bin[wiersz + xx];
          if (erozja && p === 0) { v = 0; break; }
          if (!erozja && p === 1) { v = 1; break; }
        }
        tmp[wiersz + x] = v;
      }
    }
    for (let y = 0; y < wys; y++) {
      for (let x = 0; x < szer; x++) {
        let v = erozja ? 1 : 0;
        for (let k = -r; k <= r; k++) {
          const yy = y + k;
          if (yy < 0 || yy >= wys) continue;
          const p = tmp[yy * szer + x];
          if (erozja && p === 0) { v = 0; break; }
          if (!erozja && p === 1) { v = 1; break; }
        }
        wynik[y * szer + x] = v;
      }
    }
    return wynik;
  }

  const erozja = (bin, szer, wys, r) => r > 0 ? przebiegMorfologiczny(bin, szer, wys, r, 'min') : bin;
  const dylatacja = (bin, szer, wys, r) => r > 0 ? przebiegMorfologiczny(bin, szer, wys, r, 'max') : bin;
  // Otwarcie (erozja → dylatacja) usuwa drobne zakłócenia.
  const otwarcie = (bin, szer, wys, r) => dylatacja(erozja(bin, szer, wys, r), szer, wys, r);
  // Zamknięcie (dylatacja → erozja) łączy bliskie fragmenty i wypełnia dziury.
  const zamkniecie = (bin, szer, wys, r) => erozja(dylatacja(bin, szer, wys, r), szer, wys, r);

  /* ---------- Etykietowanie spójnych obszarów ---------- */
  // Przeszukiwanie z użyciem stosu, sąsiedztwo 8-spójne.
  // Dla każdego obszaru wyznaczany jest prostokąt otaczający i pole (liczba pikseli).
  function etykietowanie(bin, szer, wys) {
    const etykiety = new Int32Array(bin.length);
    const obszary = [];
    const stos = new Int32Array(bin.length);
    let nr = 0;

    for (let start = 0; start < bin.length; start++) {
      if (bin[start] === 0 || etykiety[start] !== 0) continue;
      nr++;
      let wierzcholek = 0;
      stos[wierzcholek++] = start;
      etykiety[start] = nr;
      let minX = szer, minY = wys, maxX = 0, maxY = 0, pole = 0;

      while (wierzcholek > 0) {
        const i = stos[--wierzcholek];
        const x = i % szer, y = (i - x) / szer;
        pole++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= wys) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= szer) continue;
            const j = ny * szer + nx;
            if (bin[j] === 1 && etykiety[j] === 0) {
              etykiety[j] = nr;
              stos[wierzcholek++] = j;
            }
          }
        }
      }
      obszary.push({ etykieta: nr, x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, pole });
    }
    return { etykiety, obszary };
  }

  /* ---------- Operator Sobela ---------- */
  // Moduł gradientu: |G| = sqrt(Gx² + Gy²)
  function sobel(zrodlo, szer, wys) {
    const wynik = new Float32Array(szer * wys);
    for (let y = 1; y < wys - 1; y++) {
      for (let x = 1; x < szer - 1; x++) {
        const i = y * szer + x;
        const a = zrodlo[i - szer - 1], b = zrodlo[i - szer], c = zrodlo[i - szer + 1];
        const d = zrodlo[i - 1],                              f = zrodlo[i + 1];
        const g = zrodlo[i + szer - 1], h = zrodlo[i + szer], k = zrodlo[i + szer + 1];
        const gx = (c + 2 * f + k) - (a + 2 * d + g);
        const gy = (g + 2 * h + k) - (a + 2 * b + c);
        wynik[i] = Math.sqrt(gx * gx + gy * gy);
      }
    }
    return wynik;
  }

  /* ---------- Przestrzeń barw HSV ---------- */
  // h: 0–360, s: 0–1, v: 0–1 ; r, g, b: 0–255
  function rgbNaHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
    }
    if (h < 0) h += 360;
    return [h, max === 0 ? 0 : d / max, max];
  }

  function hsvNaRgb(h, s, v) {
    const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  }

  /* ---------- Wizualizacja ---------- */
  // Zamiana tablicy wartości na ImageData w odcieniach szarości.
  // normalizuj = true rozciąga zakres wartości do 0–255 (dla lepszej widoczności).
  function naImageData(tablica, szer, wys, { binarny = false, normalizuj = false } = {}) {
    const img = new ImageData(szer, wys);
    let skala = 1;
    if (binarny) skala = 255;
    else if (normalizuj) {
      let max = 0;
      for (let i = 0; i < tablica.length; i++) if (tablica[i] > max) max = tablica[i];
      skala = max > 0 ? 255 / max : 1;
    }
    for (let i = 0, j = 0; i < tablica.length; i++, j += 4) {
      const v = Math.min(255, tablica[i] * skala);
      img.data[j] = img.data[j + 1] = img.data[j + 2] = v;
      img.data[j + 3] = 255;
    }
    return img;
  }

  return {
    skalaSzarosci, kanal, maskaGaussa, filtrGaussa, roznicaBezwzgledna, histogram, progOtsu,
    progowanie, erozja, dylatacja, otwarcie, zamkniecie, etykietowanie, sobel,
    rgbNaHsv, hsvNaRgb, naImageData,
  };
})();
