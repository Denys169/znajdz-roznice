/*
 * wykrywanie.js
 * Tryb „Wykrywanie różnic” – łączy operacje z pliku przetwarzanie.js
 * w kompletny algorytm porównywania dwóch obrazów.
 */
const Wykrywanie = (() => {
  const P = Przetwarzanie;

  const DOMYSLNE_PARAMETRY = {
    sigma: 1.5,          // odchylenie standardowe filtru Gaussa
    prog: 30,            // próg binaryzacji obrazu różnicowego
    otsu: false,         // automatyczny dobór progu metodą Otsu
    kolor: true,         // porównywanie kanałów RGB (a nie tylko skali szarości)
    otwarcie: 1,         // promień elementu strukturalnego dla otwarcia
    zamkniecie: 4,       // promień elementu strukturalnego dla zamknięcia
    minPole: 40,         // minimalne pole obszaru (w pikselach)
  };

  // Łączy prostokąty, które nachodzą na siebie lub leżą bardzo blisko,
  // aby jedna różnica nie była zaznaczana kilkoma ramkami.
  function scalProstokaty(prostokaty, margines) {
    const lista = prostokaty.map(p => ({ ...p }));
    let zmiana = true;
    while (zmiana) {
      zmiana = false;
      for (let i = 0; i < lista.length && !zmiana; i++) {
        for (let j = i + 1; j < lista.length; j++) {
          const a = lista[i], b = lista[j];
          const nachodza =
            a.x - margines <= b.x + b.w && b.x - margines <= a.x + a.w &&
            a.y - margines <= b.y + b.h && b.y - margines <= a.y + a.h;
          if (nachodza) {
            const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
            const x2 = Math.max(a.x + a.w, b.x + b.w), y2 = Math.max(a.y + a.h, b.y + b.h);
            lista[i] = { x, y, w: x2 - x, h: y2 - y, pole: a.pole + b.pole, etykiety: [...a.etykiety, ...b.etykiety] };
            lista.splice(j, 1);
            zmiana = true;
            break;
          }
        }
      }
    }
    return lista;
  }

  // Główna funkcja: zwraca wykryte obszary oraz wszystkie etapy pośrednie.
  function wykryj(obrazA, obrazB, parametry = {}) {
    const p = { ...DOMYSLNE_PARAMETRY, ...parametry };
    const szer = obrazA.width, wys = obrazA.height;

    // 1. Skala szarości
    const szaryA = P.skalaSzarosci(obrazA);
    const szaryB = P.skalaSzarosci(obrazB);

    // 2. Filtr Gaussa – redukcja szumu
    const rozmytyA = P.filtrGaussa(szaryA, szer, wys, p.sigma);
    const rozmytyB = P.filtrGaussa(szaryB, szer, wys, p.sigma);

    // 3. Obraz różnicowy
    // W trybie „kolor” porównujemy osobno kanały R, G i B i bierzemy największą
    // różnicę – wykrywa to także zmiany barwy o tej samej jasności, których
    // porównanie samych obrazów w skali szarości nie zauważa.
    let roznica = P.roznicaBezwzgledna(rozmytyA, rozmytyB);
    if (p.kolor) {
      for (let c = 0; c < 3; c++) {
        const kA = P.filtrGaussa(P.kanal(obrazA, c), szer, wys, p.sigma);
        const kB = P.filtrGaussa(P.kanal(obrazB, c), szer, wys, p.sigma);
        const d = P.roznicaBezwzgledna(kA, kB);
        for (let i = 0; i < d.length; i++) if (d[i] > roznica[i]) roznica[i] = d[i];
      }
    }

    // 4. Progowanie (ręczne lub metodą Otsu)
    const prog = p.otsu ? Math.max(10, P.progOtsu(roznica)) : p.prog;
    const binarny = P.progowanie(roznica, prog);

    // 5. Operacje morfologiczne
    const poOtwarciu = P.otwarcie(binarny, szer, wys, p.otwarcie);
    const poMorfologii = P.zamkniecie(poOtwarciu, szer, wys, p.zamkniecie);

    // 6. Etykietowanie i filtrowanie zbyt małych obszarów
    const { etykiety, obszary } = P.etykietowanie(poMorfologii, szer, wys);
    const istotne = obszary
      .filter(o => o.pole >= p.minPole)
      .map(o => ({ x: o.x, y: o.y, w: o.w, h: o.h, pole: o.pole, etykiety: [o.etykieta] }));

    // 7. Scalenie sąsiadujących prostokątów
    const wynik = scalProstokaty(istotne, Math.max(4, p.zamkniecie * 2));

    return {
      prog,
      szer, wys,
      etapy: { szaryA, rozmytyA, roznica, binarny, poMorfologii, etykiety },
      obszary: wynik,
    };
  }

  return { wykryj, DOMYSLNE_PARAMETRY };
})();
