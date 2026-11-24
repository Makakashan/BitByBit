// Task 19: a message hidden in bit 0 of the green channel; hide and read back your own.
import { $, input, canvas, fmt, segmented, clickedData } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { loadImage, putGray, putRGB, bin8, type RGB } from '../core/image.js';

// Example 1: odd G = white, even G = black.
function initParity(): void {
  const PIXELS: RGB[] = [[150, 188, 110], [90, 201, 160], [200, 154, 90], [120, 77, 200], [60, 120, 140], [210, 233, 180]];
  const msg = [1, 0, 0, 1, 1, 0];
  const el = $('#ex19-parity');
  const dot = (v: number) => `background:${v ? '#fff' : '#000'}`;
  const parity = (v: number) => t(v % 2 ? 't19.ex.odd' : 't19.ex.even');

  const draw = () => {
    const G2 = PIXELS.map(([, g], i) => (g & 254) | msg[i]);
    const row = (f: (p: RGB, i: number) => string) => PIXELS.map((p, i) => `<div class="c">${f(p, i)}</div>`).join('');
    el.innerHTML =
      `<span class="h">${t('t19.ex.message')}</span>` +
      row((_, i) => `<span class="dot" data-i="${i}" style="${dot(msg[i])}"></span><span class="ar">${t(msg[i] ? 't19.ex.whiteOdd' : 't19.ex.blackEven')}</span>`) +
      '<span class="sep"></span>' +
      `<span class="h">${t('t19.ex.before')}</span>` +
      row(([r, g, b]) => `<span class="sw" style="background:rgb(${r},${g},${b})"></span><span>G = ${g}</span><span class="ar">${parity(g)}</span>`) +
      `<span class="h">${t('t19.ex.after')}</span>` +
      row(([r, g, b], i) => {
        const d = G2[i] - g;
        return `<span class="sw" style="background:rgb(${r},${G2[i]},${b})"></span><span>G = ${G2[i]}</span>` +
          `<span class="${d ? 'ch' : 'ar'}">${d ? (d > 0 ? '+1' : '−1') : t('t19.ex.same')}</span>`;
      }) +
      '<span class="sep"></span>' +
      `<span class="h">${t('t19.ex.read')}</span>` +
      row((_, i) => `<span>${G2[i]} → ${parity(G2[i])}</span><span class="dot" style="${dot(G2[i] % 2)};cursor:default"></span>`);
  };
  el.addEventListener('click', e => {
    const v = clickedData(e, 'i');
    if (v !== null) { msg[+v] ^= 1; draw(); }
  });
  draw();
}

// Example 2: the 8 bits of one pixel and how much each one changes the colour.
function initBits(): void {
  const R0 = 120, B0 = 140, G0 = 189, el = $('#ex19-bits');
  let G = G0;
  const draw = () => {
    el.innerHTML = [7, 6, 5, 4, 3, 2, 1, 0].map(k => {
      const on = (G >> k) & 1;
      return `<button type="button" data-k="${k}" class="${on ? 'on' : ''}${k === 0 ? ' lsb' : ''}"><b>${on}</b><span>bit ${k}</span><span>${1 << k}</span></button>`;
    }).join('');
    const d = G - G0, verdict = Math.abs(d) <= 1 ? 't19.ex.invisible' : Math.abs(d) < 16 ? 't19.ex.barely' : 't19.ex.obvious';
    $('#ex19-swatches').innerHTML =
      `<span><i style="background:rgb(${R0},${G0},${B0})"></i>${t('t19.ex.was')} G = <span class="big">${G0}</span></span>` +
      `<span><i style="background:rgb(${R0},${G},${B0})"></i>${t('t19.ex.now')} G = <span class="big">${G}</span></span>` +
      `<span>${t('t19.ex.diff')} <span class="big">${d > 0 ? '+' : ''}${d}</span> ${t(verdict)}</span>` +
      `<button class="btn" type="button" id="ex19-reset">${t('t19.ex.reset')}</button>`;
    $('#ex19-reset').onclick = () => { G = G0; draw(); };
  };
  el.addEventListener('click', e => {
    const k = clickedData(e, 'k');
    if (k !== null) { G ^= 1 << +k; draw(); }
  });
  draw();
}

// Example 3: hide the letter A in bit 0 of an 8x8 picture.
function initLetter(): void {
  const N = 8, cells = [...Array(N * N).keys()];
  const IMG = cells.map((i): RGB => {
    const x = i % N, y = (i / N) | 0;
    return [90 + x * 14 + (i * 7) % 9, 110 + y * 10 + (i * 13) % 11, 170 - x * 6 + (i * 5) % 7];
  });
  const LETTER = ['00011000', '00100100', '01000010', '01000010', '01111110', '01000010', '01000010', '00000000']
    .join('').split('').map(Number);
  const STEGO = IMG.map(([r, g, b], i): RGB => [r, (g & 254) | LETTER[i], b]);
  const plane = (M: RGB[]) => M.map((c): RGB => (c[1] & 1 ? [255, 255, 255] : [0, 0, 0]));
  let sel = 2 * N + 1;
  const grid = (M: RGB[], cap: string) => `<figure><div class="ex-grid8">${M.map((c, i) =>
    `<span data-i="${i}" class="${i === sel ? 'sel' : ''}" style="background:rgb(${c})"></span>`).join('')}</div><figcaption>${t(cap)}</figcaption></figure>`;

  const draw = () => {
    $('#ex19-eq').innerHTML =
      grid(IMG, 't19.ex.image') + '<span class="op">→</span>' + grid(plane(IMG), 't19.ex.noise') +
      '<span class="op" style="flex-basis:100%;height:0"></span>' +
      grid(LETTER.map((v): RGB => (v ? [255, 255, 255] : [0, 0, 0])), 't19.ex.letter') + '<span class="op">→</span>' +
      grid(STEGO, 't19.ex.stego') + '<span class="op">→</span>' + grid(plane(STEGO), 't19.ex.revealed');
    const g = IMG[sel][1], g2 = STEGO[sel][1], m = LETTER[sel], d = g2 - g;
    $('#ex19-head').textContent = t('t19.ex.cell', { x: sel % N + 1, y: ((sel / N) | 0) + 1, m });
    $('#ex19-calc').innerHTML =
      `<div>G${'&nbsp;'.repeat(9)}= ${bin8(g)} = ${g}</div>` +
      `<div>∧ 1111 1110 = ${bin8(g & 254)}&nbsp;&nbsp;${t('t19.ex.cleared')}</div>` +
      `<div>∨ 0000 000${m} = <span class="r">${bin8(g2)} = ${g2}</span></div>` +
      `<div style="color:var(--dim)">${g} → ${g2}: ${t('t19.ex.diff')} ${d ? (d > 0 ? '+' : '') + d : '0'}</div>`;
  };
  $('#ex19-eq').addEventListener('click', e => {
    const v = clickedData(e, 'i');
    if (v !== null) { sel = +v; draw(); }
  });
  draw();
}

export async function init(): Promise<void> {
  initParity();
  initBits();
  initLetter();

  const im = await loadImage('room');
  const { w, h } = im, n = w * h, channels = [im.r, im.g, im.b];
  putRGB(canvas('#lab19-src'), im.r, im.g, im.b, w, h);

  // (a) bit-plane viewer
  let ch = 1, bit = 0;
  $('#lab19-bit').innerHTML = [7, 6, 5, 4, 3, 2, 1, 0].map(b => `<button data-v="${b}"${b === 0 ? ' class="on"' : ''}>bit ${b}</button>`).join('');
  const drawPlane = () => {
    const a = channels[ch], out = new Uint8Array(n);
    let ones = 0;
    for (let i = 0; i < n; i++) { const v = (a[i] >> bit) & 1; out[i] = v * 255; ones += v; }
    putGray(canvas('#lab19-plane'), out, w, h);
    $('#lab19-pcap').innerHTML = t('t19.lab.plane', { ch: 'RGB'[ch], bit, mask: bin8(1 << bit), weight: 1 << bit });
    $('#lab19-read').innerHTML = `<span>${t('t19.lab.ones', { pct: fmt(ones / n * 100, 1) })}</span>` +
      (ch === 1 && bit === 0
        ? `<span style="color:var(--t2)">${t('t19.lab.hidden')}</span>`
        : `<span>${t('t19.lab.noise')}</span>`);
  };
  segmented($('#lab19-ch'), v => { ch = +v; drawPlane(); });
  segmented($('#lab19-bit'), v => { bit = +v; drawPlane(); });
  drawPlane();

  // (b) hide a message and read it back with an animated scan
  const msgCanvas = document.createElement('canvas');
  msgCanvas.width = w; msgCanvas.height = h;
  const mctx = msgCanvas.getContext('2d', { willReadFrequently: true })!;
  const playBtn = $<HTMLButtonElement>('#lab19-play'), dec = canvas('#lab19-dec'), msgInput = $<HTMLTextAreaElement>('#lab19-msg');
  const scan1 = $('#lab19-scan1'), scan2 = $('#lab19-scan2'), dot = $('#lab19-dot');
  let upload: HTMLImageElement | null = null, timer = 0;
  let stegoG = new Uint8Array(n), decoded = new Uint8Array(n);

  // Not read yet: a dimmed copy of the stego image.
  const pendingImage = () => {
    const img = dec.getContext('2d')!.createImageData(w, h), d = img.data;
    for (let i = 0; i < n; i++) {
      const v = (im.r[i] * 0.3 + stegoG[i] * 0.59 + im.b[i] * 0.11) * 0.25;
      d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = v; d[4 * i + 3] = 255;
    }
    return img;
  };
  const resetCaptions = () => {
    $('#lab19-cap1').textContent = t('t19.lab.stegoCap');
    $('#lab19-cap2').textContent = t('t19.lab.decodedCap');
  };
  const stopScan = () => {
    clearInterval(timer);
    timer = 0;
    resetCaptions();
    [scan1, scan2, dot].forEach(el => { el.hidden = true; });
    playBtn.disabled = false;
  };

  const embed = () => {
    stopScan();
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, w, h);
    if (upload) {
      const s = Math.min(w / upload.width, h / upload.height), dw = upload.width * s, dh = upload.height * s;
      mctx.drawImage(upload, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      const lines = msgInput.value.split('\n').slice(0, 6), base = 64;
      mctx.fillStyle = '#fff'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
      lines.forEach((line, k) => {
        let size = base;
        mctx.font = `600 ${size}px Inter, system-ui, sans-serif`;
        while (mctx.measureText(line).width > w - 80 && size > 12) { size -= 2; mctx.font = `600 ${size}px Inter, system-ui, sans-serif`; }
        mctx.fillText(line, w / 2, h / 2 + (k - (lines.length - 1) / 2) * base * 1.25);
      });
    }
    const px = mctx.getImageData(0, 0, w, h).data, m = new Uint8Array(n);
    for (let i = 0; i < n; i++) m[i] = px[4 * i] * 0.299 + px[4 * i + 1] * 0.587 + px[4 * i + 2] * 0.114 > 127 ? 1 : 0;
    putGray(canvas('#lab19-m'), m, w, h, 255);

    stegoG = new Uint8Array(n);
    decoded = new Uint8Array(n);
    let changed = 0;
    for (let i = 0; i < n; i++) {
      stegoG[i] = (im.g[i] & 0b11111110) | m[i];
      decoded[i] = (stegoG[i] & 1) * 255;
      if (stegoG[i] !== im.g[i]) changed++;
    }
    putRGB(canvas('#lab19-out'), im.r, stegoG, im.b, w, h);
    dec.width = w; dec.height = h;
    dec.getContext('2d')!.putImageData(pendingImage(), 0, 0);
    $('#lab19-cap2').innerHTML = t('t19.lab.pending');
    playBtn.textContent = t('t19.lab.play');
    $('#lab19-hread').innerHTML = t('t19.lab.stats', { pct: fmt(changed / n * 100, 2) });
  };

  playBtn.addEventListener('click', () => {
    stopScan();
    const ctx = dec.getContext('2d')!, done = ctx.createImageData(w, h), D = done.data;
    for (let i = 0; i < n; i++) { D[4 * i] = D[4 * i + 1] = D[4 * i + 2] = decoded[i]; D[4 * i + 3] = 255; }
    ctx.putImageData(pendingImage(), 0, 0);
    $('#lab19-cap1').innerHTML = t('t19.lab.scanCap1');
    $('#lab19-cap2').innerHTML = t('t19.lab.scanCap2');
    [scan1, scan2, dot].forEach(el => { el.hidden = false; });
    $('#lab19-live').hidden = false;
    playBtn.disabled = true;

    // setInterval instead of requestAnimationFrame: rAF can be paused inside embedded frames.
    const DURATION = 5000, t0 = performance.now();
    let yPrev = 0, lastInfo = 0;
    const step = () => {
      const now = performance.now(), f = Math.max(0, Math.min(1, (now - t0) / DURATION)), y = Math.round(f * h);
      if (y > yPrev) ctx.putImageData(done, 0, 0, 0, yPrev, w, y - yPrev);
      yPrev = y;
      const top = `${f * 100}%`;
      scan1.style.top = scan2.style.top = top;
      if (now - lastInfo > 120 && y < h) {
        lastInfo = now;
        // Every other sample prefers a message pixel so both outcomes show up.
        const row = Math.min(h - 1, y);
        let x = Math.floor(Math.random() * w);
        if (Math.random() < 0.5) {
          for (let k = 0; k < w; k++) { const xx = (x + k) % w; if (decoded[row * w + xx]) { x = xx; break; } }
        }
        const v = stegoG[row * w + x], b = v & 1, bits = v.toString(2).padStart(8, '0');
        dot.style.left = `${x / w * 100}%`;
        dot.style.top = top;
        $('#lab19-live-body').innerHTML =
          `<div>${t('t19.lab.livePixel', { x, y: row })}</div>` +
          `<div>G = ${v} = ${bits.slice(0, 7)}<span class="bit0">${b}</span></div>` +
          `<div>G ∧ 0000 0001 = ${b}</div>` +
          `<div class="r">${b} · 255 = ${b * 255} → ${t(b ? 't19.lab.white' : 't19.lab.black')}</div>`;
      }
      if (f >= 1) {
        stopScan();
        playBtn.textContent = t('t19.lab.playAgain');
      }
    };
    timer = window.setInterval(step, 30);
    step();
  });

  msgInput.addEventListener('input', () => { upload = null; embed(); });
  input('#lab19-file').addEventListener('change', ev => {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => { upload = img; embed(); playBtn.click(); };
    img.src = URL.createObjectURL(file);
  });
  msgInput.value = t('t19.lab.defaultMsg');
  await document.fonts.ready;
  embed();
}
