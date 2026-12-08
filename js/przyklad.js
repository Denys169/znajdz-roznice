/*
 * przyklad.js
 * Rysuje przykładową scenę (krajobraz) na płótnie. Wersja „B” zawiera
 * 7 celowo wprowadzonych zmian (przeniesiony kwiat daje różnicę w 2 miejscach) – służy do demonstracji trybu wykrywania.
 * Obrazy (także dodatkowe sceny gry: plaża, stół, pod wodą, miasto nocą) są generowane w kodzie, więc działają także po otwarciu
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

  /* =====================================================
   * Dodatkowe sceny dla gry – wyraźne obiekty na jednolitym tle,
   * na których generator najlepiej ukrywa różnice.
   * ===================================================== */

  function gwiazda(ctx, x, y, r1, r2, ramiona, obrot = 0) {
    ctx.beginPath();
    for (let i = 0; i < ramiona * 2; i++) {
      const r = i % 2 ? r2 : r1;
      const a = obrot - Math.PI / 2 + (i * Math.PI) / ramiona;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
  }

  function muszla(ctx, x, y, s, kolor) {
    ctx.fillStyle = kolor;
    ctx.beginPath(); ctx.moveTo(x, y + 14 * s);
    ctx.arc(x, y + 14 * s, 18 * s, Math.PI * 1.15, Math.PI * 1.85); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1.5;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath(); ctx.moveTo(x, y + 14 * s); ctx.lineTo(x + k * 6 * s, y - 2 * s); ctx.stroke();
    }
  }

  function krab(ctx, x, y, s) {
    ctx.strokeStyle = '#c62828'; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath(); ctx.moveTo(x - 14 * s, y + k * 5 * s); ctx.lineTo(x - 28 * s, y + k * 7 * s + 6 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 14 * s, y + k * 5 * s); ctx.lineTo(x + 28 * s, y + k * 7 * s + 6 * s); ctx.stroke();
    }
    ctx.fillStyle = '#e53935';
    kolo(ctx, x, y, 20 * s, 13 * s);
    kolo(ctx, x - 26 * s, y - 16 * s, 8 * s, 7 * s);
    kolo(ctx, x + 26 * s, y - 16 * s, 8 * s, 7 * s);
    ctx.fillStyle = '#111';
    kolo(ctx, x - 6 * s, y - 10 * s, 2.5 * s, 2.5 * s);
    kolo(ctx, x + 6 * s, y - 10 * s, 2.5 * s, 2.5 * s);
    ctx.lineCap = 'butt';
  }

  function rybka(ctx, x, y, s, kolor, wLewo = false) {
    ctx.save(); ctx.translate(x, y); if (wLewo) ctx.scale(-1, 1);
    ctx.fillStyle = kolor;
    ctx.beginPath(); ctx.moveTo(-22 * s, 0); ctx.lineTo(-40 * s, -14 * s); ctx.lineTo(-40 * s, 14 * s); ctx.closePath(); ctx.fill();
    kolo(ctx, 0, 0, 26 * s, 15 * s);
    ctx.fillStyle = '#ffffff'; kolo(ctx, 14 * s, -4 * s, 5 * s, 5 * s);
    ctx.fillStyle = '#111'; kolo(ctx, 15 * s, -4 * s, 2.5 * s, 2.5 * s);
    ctx.restore();
  }

  function rysujPlaze(ctx) {
    const los = generatorLosowy(7);
    const niebo = ctx.createLinearGradient(0, 0, 0, 240);
    niebo.addColorStop(0, '#7cc8ee'); niebo.addColorStop(1, '#d6f0fb');
    ctx.fillStyle = niebo; ctx.fillRect(0, 0, SZER, WYS);
    ctx.fillStyle = '#ffd54f'; kolo(ctx, 120, 85, 42, 42);
    chmura(ctx, 420, 80, 0.9); chmura(ctx, 760, 60, 0.7);
    ptak(ctx, 560, 120); ptak(ctx, 610, 100);

    // morze
    ctx.fillStyle = '#2a8fc1'; ctx.fillRect(0, 230, SZER, 110);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const x = los() * SZER, y = 245 + los() * 70;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30, y); ctx.stroke();
    }
    // żaglówka
    ctx.fillStyle = '#6d4c41';
    ctx.beginPath(); ctx.moveTo(600, 262); ctx.lineTo(700, 262); ctx.lineTo(684, 282); ctx.lineTo(616, 282); ctx.fill();
    ctx.fillStyle = '#5d4037'; ctx.fillRect(648, 180, 4, 82);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(654, 185); ctx.lineTo(654, 256); ctx.lineTo(700, 256); ctx.fill();
    ctx.fillStyle = '#e53935';
    ctx.beginPath(); ctx.moveTo(652, 180); ctx.lineTo(672, 186); ctx.lineTo(652, 192); ctx.fill();

    // piasek
    ctx.fillStyle = '#f1d9a6';
    ctx.beginPath(); ctx.moveTo(0, 340); ctx.quadraticCurveTo(450, 300, 900, 345); ctx.lineTo(900, WYS); ctx.lineTo(0, WYS); ctx.fill();
    ctx.fillStyle = 'rgba(160, 120, 60, 0.25)';
    for (let i = 0; i < 400; i++) ctx.fillRect(los() * SZER, 350 + los() * 210, 2, 2);

    // ręcznik i parasol
    ctx.fillStyle = '#4fc3f7'; ctx.fillRect(150, 430, 170, 74);
    ctx.fillStyle = '#ffffff';
    for (let x = 166; x < 320; x += 34) ctx.fillRect(x, 430, 12, 74);
    ctx.fillStyle = '#8d6e63'; ctx.fillRect(232, 300, 6, 140);
    ['#e53935', '#ffffff', '#e53935', '#ffffff', '#e53935', '#ffffff'].forEach((k, i) => {
      ctx.fillStyle = k;
      ctx.beginPath(); ctx.moveTo(235, 300);
      ctx.arc(235, 300, 95, Math.PI + (i * Math.PI) / 6, Math.PI + ((i + 1) * Math.PI) / 6); ctx.closePath(); ctx.fill();
    });

    // piłka plażowa
    ['#e53935', '#ffeb3b', '#1e88e5', '#ffffff'].forEach((k, i) => {
      ctx.fillStyle = k;
      ctx.beginPath(); ctx.moveTo(470, 450);
      ctx.arc(470, 450, 30, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2); ctx.closePath(); ctx.fill();
    });

    // wiaderko i łopatka
    ctx.fillStyle = '#fdd835';
    ctx.beginPath(); ctx.moveTo(585, 450); ctx.lineTo(635, 450); ctx.lineTo(627, 500); ctx.lineTo(593, 500); ctx.fill();
    ctx.strokeStyle = '#f57f17'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(610, 452, 24, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#43a047'; ctx.fillRect(650, 440, 6, 50);
    kolo(ctx, 653, 495, 12, 9);

    // rozgwiazda, muszle, krab
    ctx.fillStyle = '#ff7043'; gwiazda(ctx, 780, 500, 28, 11, 5, 0.3);
    muszla(ctx, 390, 515, 1, '#f8bbd0');
    muszla(ctx, 840, 410, 0.9, '#ffe0b2');
    muszla(ctx, 90, 380, 0.8, '#d7ccc8');
    krab(ctx, 720, 395, 0.9);
  }

  function rysujStol(ctx) {
    const los = generatorLosowy(11);
    ctx.fillStyle = '#d8b48a'; ctx.fillRect(0, 0, SZER, WYS);
    ctx.fillStyle = 'rgba(120, 80, 40, 0.10)';
    for (let i = 0; i < 70; i++) ctx.fillRect(0, los() * WYS, SZER, 1);

    // talerz z jabłkiem
    ctx.fillStyle = '#f5f5f5'; kolo(ctx, 210, 200, 110, 110);
    ctx.fillStyle = '#e0e0e0'; kolo(ctx, 210, 200, 80, 80);
    ctx.fillStyle = '#fafafa'; kolo(ctx, 210, 200, 76, 76);
    ctx.fillStyle = '#d32f2f'; kolo(ctx, 190, 200, 34, 32);
    ctx.fillStyle = '#5d4037'; ctx.fillRect(188, 164, 4, 12);
    ctx.fillStyle = '#7cb342'; kolo(ctx, 200, 166, 10, 5);
    // gruszka na talerzu
    ctx.fillStyle = '#c0ca33'; kolo(ctx, 250, 215, 22, 24); kolo(ctx, 250, 188, 14, 15);

    // kubek
    ctx.fillStyle = '#ffffff'; kolo(ctx, 470, 130, 52, 52);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(530, 130, 20, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.fillStyle = '#6d4c41'; kolo(ctx, 470, 130, 40, 40);

    // banan
    ctx.strokeStyle = '#fdd835'; ctx.lineWidth = 24; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(470, 330, 80, Math.PI * 0.15, Math.PI * 0.75); ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = '#5d4037'; kolo(ctx, 535, 380, 5, 5);

    // pomarańcza
    ctx.fillStyle = '#fb8c00'; kolo(ctx, 640, 330, 38, 38);
    ctx.fillStyle = '#ef6c00'; kolo(ctx, 648, 318, 4, 4);

    // książka
    ctx.fillStyle = '#1e5aa8'; ctx.fillRect(650, 60, 190, 140);
    ctx.fillStyle = '#f5f5f5'; ctx.fillRect(650, 196, 190, 8);
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(680, 100, 130, 14);

    // ołówek
    ctx.fillStyle = '#fbc02d'; ctx.fillRect(90, 420, 190, 14);
    ctx.fillStyle = '#ffccbc';
    ctx.beginPath(); ctx.moveTo(280, 420); ctx.lineTo(304, 427); ctx.lineTo(280, 434); ctx.fill();
    ctx.fillStyle = '#ec407a'; ctx.fillRect(74, 420, 16, 14);

    // okulary
    ctx.strokeStyle = '#212121'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(390, 470, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(466, 470, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(420, 466); ctx.lineTo(436, 466); ctx.stroke();

    // ciastka
    [[640, 470], [740, 440], [790, 515]].forEach(([x, y]) => {
      ctx.fillStyle = '#c68a4a'; kolo(ctx, x, y, 30, 30);
      ctx.fillStyle = '#4e342e';
      for (let i = 0; i < 5; i++) kolo(ctx, x - 16 + los() * 32, y - 16 + los() * 32, 4, 4);
    });

    // łyżeczka
    ctx.fillStyle = '#b0bec5'; ctx.fillRect(560, 210, 90, 7);
    kolo(ctx, 660, 213, 16, 11);
  }

  function rysujPodWoda(ctx) {
    const los = generatorLosowy(23);
    const woda = ctx.createLinearGradient(0, 0, 0, WYS);
    woda.addColorStop(0, '#2b9ad6'); woda.addColorStop(1, '#0d4a7a');
    ctx.fillStyle = woda; ctx.fillRect(0, 0, SZER, WYS);

    // dno
    ctx.fillStyle = '#d9c38e';
    ctx.beginPath(); ctx.moveTo(0, 470); ctx.quadraticCurveTo(450, 430, 900, 475); ctx.lineTo(900, WYS); ctx.lineTo(0, WYS); ctx.fill();

    // wodorosty
    ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    [80, 110, 330, 610, 840].forEach((x, i) => {
      ctx.beginPath(); ctx.moveTo(x, 480);
      for (let y = 480, k = 0; y > 330 + i * 8; y -= 30, k++) ctx.quadraticCurveTo(x + (k % 2 ? 18 : -18), y - 15, x, y - 30);
      ctx.stroke();
    });
    ctx.lineCap = 'butt';

    // kamienie
    ctx.fillStyle = '#78909c'; kolo(ctx, 210, 485, 46, 26);
    ctx.fillStyle = '#90a4ae'; kolo(ctx, 720, 490, 36, 20);

    // ryby
    rybka(ctx, 180, 140, 1.2, '#ff9800');
    rybka(ctx, 420, 100, 0.9, '#fdd835', true);
    rybka(ctx, 650, 180, 1.1, '#e91e63');
    rybka(ctx, 300, 300, 1.0, '#26c6da', true);
    rybka(ctx, 520, 330, 0.8, '#ab47bc');
    rybka(ctx, 780, 300, 1.3, '#ff7043', true);

    // meduza
    ctx.fillStyle = '#f8bbd0';
    ctx.beginPath(); ctx.arc(800, 90, 34, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f8bbd0'; ctx.lineWidth = 3;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath(); ctx.moveTo(800 + k * 12, 90);
      ctx.quadraticCurveTo(800 + k * 12 + 8, 115, 800 + k * 12, 140); ctx.stroke();
    }

    // pęcherzyki
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath(); ctx.arc(560 + los() * 60, 40 + i * 28, 4 + los() * 6, 0, Math.PI * 2); ctx.stroke();
    }

    // rozgwiazda, muszla, krab
    ctx.fillStyle = '#ffb74d'; gwiazda(ctx, 430, 510, 26, 10, 5);
    muszla(ctx, 560, 505, 1.1, '#fce4ec');
    krab(ctx, 330, 520, 0.8);
  }

  function rysujMiasto(ctx) {
    const los = generatorLosowy(41);
    const niebo = ctx.createLinearGradient(0, 0, 0, 420);
    niebo.addColorStop(0, '#0e1a3a'); niebo.addColorStop(1, '#2c3e6b');
    ctx.fillStyle = niebo; ctx.fillRect(0, 0, SZER, WYS);

    // gwiazdy
    ctx.fillStyle = '#fff8e1';
    for (let i = 0; i < 28; i++) gwiazda(ctx, los() * SZER, los() * 170, 4, 1.6, 4);

    // księżyc
    ctx.fillStyle = '#fff3c4'; kolo(ctx, 760, 90, 40, 40);
    ctx.fillStyle = '#132148'; kolo(ctx, 778, 78, 36, 36);

    // budynki
    const budynki = [
      [20, 230, 120, '#37474f'], [150, 170, 110, '#455a64'], [270, 260, 90, '#3e4a61'],
      [370, 140, 130, '#4a5470'], [510, 210, 100, '#37474f'], [620, 250, 120, '#455a64'], [750, 190, 130, '#3e4a61'],
    ];
    budynki.forEach(([x, y, w, k]) => {
      ctx.fillStyle = k; ctx.fillRect(x, y, w, 470 - y);
      for (let wy = y + 20; wy < 450; wy += 34) {
        for (let wx = x + 14; wx < x + w - 20; wx += 28) {
          ctx.fillStyle = los() < 0.55 ? '#ffd54f' : '#263238';
          ctx.fillRect(wx, wy, 14, 18);
        }
      }
    });
    // antena
    ctx.fillStyle = '#90a4ae'; ctx.fillRect(432, 90, 4, 50);
    ctx.fillStyle = '#ef5350'; kolo(ctx, 434, 88, 5, 5);

    // ulica
    ctx.fillStyle = '#263238'; ctx.fillRect(0, 470, SZER, 90);
    ctx.fillStyle = '#eceff1';
    for (let x = 20; x < SZER; x += 80) ctx.fillRect(x, 512, 40, 6);

    // latarnie
    [120, 560].forEach(x => {
      ctx.fillStyle = '#546e7a'; ctx.fillRect(x, 360, 6, 112);
      ctx.fillRect(x, 360, 30, 5);
      ctx.fillStyle = '#ffe082'; kolo(ctx, x + 30, 372, 10, 8);
    });

    // samochody
    [[250, '#e53935'], [660, '#1e88e5']].forEach(([x, k]) => {
      ctx.fillStyle = k;
      ctx.fillRect(x, 520, 130, 28);
      ctx.fillRect(x + 28, 500, 70, 24);
      ctx.fillStyle = '#b3e5fc'; ctx.fillRect(x + 36, 505, 24, 14); ctx.fillRect(x + 66, 505, 24, 14);
      ctx.fillStyle = '#111'; kolo(ctx, x + 28, 550, 13, 13); kolo(ctx, x + 102, 550, 13, 13);
      ctx.fillStyle = '#fff59d'; ctx.fillRect(x + 124, 526, 6, 8);
    });

    // kot na dachu
    ctx.fillStyle = '#111';
    kolo(ctx, 565, 196, 16, 12); kolo(ctx, 552, 182, 9, 9);
    ctx.beginPath(); ctx.moveTo(545, 176); ctx.lineTo(547, 165); ctx.lineTo(552, 174); ctx.fill();
    ctx.beginPath(); ctx.moveTo(553, 174); ctx.lineTo(558, 165); ctx.lineTo(560, 177); ctx.fill();
  }

  const SCENY = [
    { id: 'krajobraz', nazwa: 'Krajobraz', rysuj: ctx => rysuj(ctx, false) },
    { id: 'plaza', nazwa: 'Plaża', rysuj: rysujPlaze },
    { id: 'stol', nazwa: 'Stół', rysuj: rysujStol },
    { id: 'podwoda', nazwa: 'Pod wodą', rysuj: rysujPodWoda },
    { id: 'miasto', nazwa: 'Miasto nocą', rysuj: rysujMiasto },
  ];

  function plotno(rysujFn) {
    const c = document.createElement('canvas');
    c.width = SZER; c.height = WYS;
    rysujFn(c.getContext('2d'));
    return c;
  }

  // Zwraca obraz jako element <canvas>
  function utworz(wersjaB = false) {
    return plotno(ctx => rysuj(ctx, wersjaB));
  }

  // Zwraca jedną ze scen gry jako element <canvas>
  function utworzScene(id) {
    const scena = SCENY.find(s => s.id === id) || SCENY[0];
    return plotno(scena.rysuj);
  }

  return { utworz, utworzScene, SCENY: SCENY.map(({ id, nazwa }) => ({ id, nazwa })) };
})();
