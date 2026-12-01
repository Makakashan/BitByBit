<div align="center">

<img src="./assets/icons/logo.svg" alt="" width="60" height="60">

<h1>Bit by Bit</h1>

<p align="center">
  <a href="https://makakashan.github.io/BitByBit/">Live site</a>
  ·
  <a href="#run-locally">Run locally</a>
  ·
  <a href="#po-polsku">Po polsku</a>
</p>

[![Pages](https://img.shields.io/github/deployments/Makakashan/BitByBit/github-pages?style=flat-square&label=pages)](https://makakashan.github.io/BitByBit/)
[![Stars](https://img.shields.io/github/stars/Makakashan/BitByBit?style=flat-square)](https://github.com/Makakashan/BitByBit/stargazers)

### Image processing, pixel by pixel

Interactive solutions to problem set 3: every task with the answer, a small example
you can click through and a lab that runs the method on the real image in your browser.

</div>

<div align="center">
  <table>
    <tr>
      <td width="50%"><img src="./.github/screenshot-home.jpg" alt="Start page"></td>
      <td width="50%"><img src="./.github/screenshot-task.jpg" alt="Task page"></td>
    </tr>
  </table>
</div>

## Tasks

| # | Topic | Answer |
|---|---|---|
| 4 | Otsu thresholding: global, tri-class, local 11×11 | T = 176, T = 172, T(m,n) |
| 7 | Cumulative histogram, equalization, hyperbolization | H_eq 11, 14, 19 · H_hyp 2, 3, 5 |
| 9 | Contrast through colour (three mapping functions) | gray → colour palette |
| 10 | Shroud of Turin: inversion, clipping, gamma | 86…192 → 0…255, γ = 1.5 |
| 14 | Edges in red (arithmetic) and cyan (logic) | (g − e) + (e,0,0) · (RGB∧¬e)∨(e∧cyan) |
| 17 | Sine window, 3×3 mean, gamma matched to the mean | γ ≈ 0.38 |
| 19 | Steganography in the least significant bit | G, bit 0 |

## Run locally

Written in TypeScript, compiled with `tsc` into `dist/` (no bundler).

```sh
npm install
npm run dev     # compile in watch mode and serve on http://localhost:8000
```

## Deploy

GitHub Pages via Actions (`.github/workflows/pages.yml`): Settings → Pages → Source: **GitHub Actions**.
The workflow also writes the star count into `stars.json` on every push, every new star and every 6 hours.

## Tools

```sh
pip install numpy pillow
python3 tools/prepare_assets.py /path/to/course/folder   # copy the input images, draw the icons
python3 tools/reference_results.py                      # print every answer (add --save for images)
```

## Po polsku

Interaktywne rozwiązania zestawu 3 z przetwarzania obrazów: odpowiedź, przykład krok po kroku
i laboratorium na prawdziwym obrazie. Strona ma wersję polską i angielską (przycisk PL/EN w nagłówku).
Uruchomienie lokalne: `npm install`, potem `npm run dev` i http://localhost:8000.
Publikacja: GitHub Actions (Settings → Pages → Source: GitHub Actions).
