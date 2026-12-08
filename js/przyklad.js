/*
 * przyklad.js
 * Rysuje przykładową scenę (krajobraz) na płótnie. Wersja „B” zawiera
 * 7 celowo wprowadzonych zmian (przeniesiony kwiat daje różnicę w 2 miejscach) – służy do demonstracji trybu wykrywania.
 * Obrazy są generowane w kodzie, więc działają także po otwarciu
 * strony bezpośrednio z dysku.
 */
const Przyklad = (() => {
  const SZER = 900, WYS = 560;

  // Prosty generator liczb pseudolosowych z ziarnem (mulberry32),
  // dzięki któremu obie wersje sceny mają identyczne „losowe” detale.
  function generatorLosowy(ziarno) {
    return () => {
      ziarno |= 0; ziarno = (ziarno + 0x6D2B79F5) | 0;
      let t = Math.imul(ziarno ^ (ziarno >>> 15), 1 | ziarno);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Każde koło/elipsa rysowane osobno, aby uniknąć łączenia kształtów liniami
  function kolo(ctx, x, y, rx, ry) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }

  function chmura(ctx, x, y, s) {
    ctx.fillStyle = '#ffffff';
    kolo(ctx, x, y, 46 * s, 22 * s);
    kolo(ctx, x - 34 * s, y + 6 * s, 30 * s, 16 * s);
    kolo(ctx, x + 36 * s, y + 6 * s, 32 * s, 17 * s);
    kolo(ctx, x + 6 * s, y - 14 * s, 26 * s, 18 * s);
  }

  function drzewo(ctx, x, y, s, kolor) {
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(x - 7 * s, y - 50 * s, 14 * s, 50 * s);
    ctx.fillStyle = kolor;
    kolo(ctx, x, y - 80 * s, 38 * s, 38 * s);
    kolo(ctx, x - 26 * s, y - 58 * s, 26 * s, 26 * s);
    kolo(ctx, x + 26 * s, y - 58 * s, 26 * s, 26 * s);
  }

  function kwiat(ctx, x, y, kolor) {
    ctx.strokeStyle = '#2f7d32'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 22); ctx.stroke();
    ctx.fillStyle = kolor;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 6, y - 22 + Math.sin(a) * 6, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.arc(x, y - 22, 4, 0, Math.PI * 2); ctx.fill();
  }

  function ptak(ctx, x, y) {
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 16, y); ctx.quadraticCurveTo(x - 8, y - 10, x, y);
    ctx.quadraticCurveTo(x + 8, y - 10, x + 16, y);
    ctx.stroke();
  }

  function rysuj(ctx, wersjaB = false) {
    const los = generatorLosowy(2024);
    const W = SZER, H = WYS;

    // niebo
    const niebo = ctx.createLinearGradient(0, 0, 0, H * 0.6);
    niebo.addColorStop(0, '#4fa3e0'); niebo.addColorStop(1, '#bfe4fb');
    ctx.fillStyle = niebo; ctx.fillRect(0, 0, W, H);

    // słońce
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.arc(770, 95, 48, 0, Math.PI * 2); ctx.fill();

    // chmury (różnica 1: dodatkowa chmura w wersji B)
    chmura(ctx, 170, 90, 1.1);
    chmura(ctx, 470, 70, 0.8);
    if (wersjaB) chmura(ctx, 610, 150, 0.6);

    // ptak (różnica 2: brak ptaka w wersji B)
    if (!wersjaB) ptak(ctx, 330, 150);
    ptak(ctx, 380, 125);

    // góry
    ctx.fillStyle = '#7b8fa6';
    ctx.beginPath(); ctx.moveTo(0, 330); ctx.lineTo(160, 180); ctx.lineTo(300, 300);
    ctx.lineTo(450, 160); ctx.lineTo(640, 320); ctx.lineTo(900, 210); ctx.lineTo(900, 360); ctx.lineTo(0, 360); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(160, 180); ctx.lineTo(132, 206); ctx.lineTo(188, 206); ctx.fill();
    ctx.beginPath(); ctx.moveTo(450, 160); ctx.lineTo(418, 190); ctx.lineTo(484, 190); ctx.fill();

    // łąka
    const laka = ctx.createLinearGradient(0, 320, 0, H);
    laka.addColorStop(0, '#7cc36a'); laka.addColorStop(1, '#3f8f3a');
    ctx.fillStyle = laka;
    ctx.beginPath(); ctx.moveTo(0, 340);
    ctx.quadraticCurveTo(300, 290, 560, 335); ctx.quadraticCurveTo(760, 365, 900, 320);
    ctx.lineTo(900, H); ctx.lineTo(0, H); ctx.fill();

    // źdźbła trawy
    ctx.strokeStyle = 'rgba(30, 90, 30, 0.55)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 260; i++) {
      const x = los() * W, y = 380 + los() * (H - 390), d = 6 + los() * 8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (los() - 0.5) * 6, y - d); ctx.stroke();
    }

    // dom
    ctx.fillStyle = '#e8d5b0'; ctx.fillRect(520, 300, 190, 130);
    ctx.fillStyle = '#b5452f';
    ctx.beginPath(); ctx.moveTo(505, 302); ctx.lineTo(615, 225); ctx.lineTo(725, 302); ctx.fill();
    // komin (różnica 3: brak komina w wersji B)
    if (!wersjaB) { ctx.fillStyle = '#8d3a2a'; ctx.fillRect(660, 235, 22, 45); }
    // drzwi (różnica 4: inny kolor drzwi)
    ctx.fillStyle = wersjaB ? '#2e6db5' : '#6d3f1f';
    ctx.fillRect(598, 360, 36, 70);
    ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(626, 396, 3, 0, Math.PI * 2); ctx.fill();
    // okna
    ctx.fillStyle = '#9fd3f5';
    ctx.fillRect(540, 330, 40, 36);
    ctx.fillRect(650, 330, 40, 36);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    [[540, 330], [650, 330]].forEach(([x, y]) => {
      ctx.strokeRect(x, y, 40, 36);
      ctx.beginPath(); ctx.moveTo(x + 20, y); ctx.lineTo(x + 20, y + 36); ctx.moveTo(x, y + 18); ctx.lineTo(x + 40, y + 18); ctx.stroke();
    });

    // drzewa (różnica 5: brak jednego drzewa w wersji B)
    drzewo(ctx, 110, 430, 1.1, '#2e7d32');
    drzewo(ctx, 250, 405, 0.9, '#388e3c');
    if (!wersjaB) drzewo(ctx, 800, 440, 1.0, '#43a047');

    // balon (różnica 6: inny kolor balonu)
    ctx.fillStyle = wersjaB ? '#8e24aa' : '#e53935';
    ctx.beginPath(); ctx.ellipse(250, 210, 30, 38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(236, 244); ctx.lineTo(244, 262); ctx.moveTo(264, 244); ctx.lineTo(256, 262); ctx.stroke();
    ctx.fillStyle = '#8d6e63'; ctx.fillRect(242, 262, 16, 12);

    // kwiaty (różnica 7: jeden kwiat w innym miejscu – widoczna w 2 miejscach)
    const kwiaty = [[360, 470, '#e91e63'], [395, 500, '#ffffff'], [430, 465, '#ab47bc'],
                    [470, 505, '#ff7043'], [170, 520, '#f06292']];
    kwiaty.forEach(([x, y, k], i) => {
      if (wersjaB && i === 3) kwiat(ctx, 720, 515, k);
      else kwiat(ctx, x, y, k);
    });

    // płot
    ctx.fillStyle = '#d7ccc8';
    for (let x = 300; x <= 480; x += 22) ctx.fillRect(x, 400, 10, 42);
    ctx.fillRect(296, 410, 196, 6); ctx.fillRect(296, 428, 196, 6);
  }

  // Zwraca obraz jako element <canvas>
  function utworz(wersjaB = false) {
    const c = document.createElement('canvas');
    c.width = SZER; c.height = WYS;
    rysuj(c.getContext('2d'), wersjaB);
    return c;
  }

  return { utworz };
})();
