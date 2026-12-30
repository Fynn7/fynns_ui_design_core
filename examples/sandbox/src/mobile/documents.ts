import type { MobileLang } from "./strings";

/**
 * A4 pages as SVG data URIs: a fine grid and small print, so zoom quality and
 * fit are easy to judge.
 */
const WIDTH = 840;
const HEIGHT = 1188;

const HEADINGS: Record<MobileLang, string[]> = {
  zh: ["运单 PK-2048", "装箱清单 PK-2048", "签收回执 PK-2048"],
  en: ["Waybill PK-2048", "Packing list PK-2048", "Delivery receipt PK-2048"],
};

const LINE: Record<MobileLang, (row: number) => string> = {
  zh: (row) => `第 ${row} 行 · 纸箱 40×30×20 厘米 · 重量 2.4 公斤 · 东区仓库发出`,
  en: (row) => `Line ${row} · carton 40×30×20 cm · 2.4 kg · sent from the East hub`,
};

function page(heading: string, line: (row: number) => string): string {
  const grid: string[] = [];
  for (let x = 60; x <= WIDTH - 60; x += 40) {
    grid.push(`<line x1="${x}" y1="160" x2="${x}" y2="${HEIGHT - 80}"/>`);
  }
  for (let y = 160; y <= HEIGHT - 80; y += 40) {
    grid.push(`<line x1="60" y1="${y}" x2="${WIDTH - 60}" y2="${y}"/>`);
  }
  const rows = Array.from(
    { length: 23 },
    (_, i) => `<text x="72" y="${186 + i * 40}" font-size="${i % 3 === 0 ? 20 : 14}">${line(i + 1)}</text>`,
  );
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
    `<rect width="100%" height="100%" fill="white"/>` +
    `<rect x="2" y="2" width="${WIDTH - 4}" height="${HEIGHT - 4}" fill="none" stroke="black" stroke-width="4"/>` +
    `<g stroke="silver" stroke-width="1">${grid.join("")}</g>` +
    `<g fill="black" font-family="sans-serif"><text x="60" y="110" font-size="44">${heading}</text>${rows.join("")}</g>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function documentPages(lang: MobileLang): string[] {
  return HEADINGS[lang].map((heading) => page(heading, LINE[lang]));
}
