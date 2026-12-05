// Gráficos em SVG puro (sem biblioteca, funcionam offline). Funções puras: recebem dados, devolvem texto HTML/SVG.
import { monthOfRow, monthLabel } from './report.js';

const round2 = n => Math.round(n * 100) / 100;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brlFull = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brlShort = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

// Gasto por categoria em cada mês (só valores positivos entram), meses do mais antigo ao mais recente.
// -> { months: ['2026-09', ...], series: [{ cat, total, values: [..] }] } com as séries da maior para a menor.
export function categoryByMonth(rows, invoices = []) {
  const invById = new Map(invoices.map(i => [i.id, i]));
  const cell = new Map(); // cat -> month -> soma
  const monthSet = new Set();
  for (const r of rows) {
    const m = monthOfRow(r, invById);
    if (!m) continue;
    monthSet.add(m);
    const byM = cell.get(r.cat) || new Map();
    byM.set(m, (byM.get(m) || 0) + r.amount);
    cell.set(r.cat, byM);
  }
  const months = [...monthSet].sort();
  const series = [...cell.entries()].map(([cat, byM]) => {
    const values = months.map(m => Math.max(0, round2(byM.get(m) || 0)));
    return { cat, values, total: round2(values.reduce((a, b) => a + b, 0)) };
  }).filter(s => s.total > 0).sort((a, b) => b.total - a.total);
  return { months, series };
}

// Barras empilhadas: um mês por coluna, uma cor por categoria. `cats` = { id: { name, color } }.
export function stackedBarsSvg({ months, series }, cats, selected) {
  const n = months.length;
  if (!n) return '';
  const colW = 56, W = Math.max(320, n * colW + 16), H = 220, top = 20, bottom = 28, left = 8;
  const totals = months.map((_, i) => series.reduce((a, s) => a + s.values[i], 0));
  const max = Math.max(...totals, 1);
  const plot = H - top - bottom;
  let out = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Gastos por categoria em cada mês">`;
  months.forEach((m, i) => {
    const x = left + i * colW + 6, w = colW - 12;
    let y = top + plot;
    const label = monthLabel(m + '-01').replace('/20', '/');
    out += `<g class="bar-col${m === selected ? ' sel' : ''}" data-month="${m}" tabindex="0" role="button" aria-label="${esc(monthLabel(m + '-01'))}: ${esc(brlShort(totals[i]))}">`;
    out += `<rect x="${x - 4}" y="0" width="${w + 8}" height="${H}" fill="transparent"/>`;
    for (const s of series) {
      const v = s.values[i];
      if (!v) continue;
      const h = v / max * plot;
      y -= h;
      const c = cats[s.cat] || { name: s.cat, color: '#80868b' };
      out += `<rect x="${x}" y="${y.toFixed(1)}" width="${w}" height="${Math.max(h, 0.5).toFixed(1)}" fill="${esc(c.color)}"><title>${esc(c.name)}: ${esc(brlShort(v))}</title></rect>`;
    }
    out += `<text x="${x + w / 2}" y="${(y - 5).toFixed(1)}" text-anchor="middle" class="chart-val">${esc(brlShort(totals[i]))}</text>`;
    out += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle" class="chart-lbl">${esc(label)}</text></g>`;
  });
  return out + '</svg>';
}

// Pizza (rosca) com legenda. items = [{ cat, total }], total positivo. Centro mostra o total.
export function donutHtml(items, cats, centerLabel) {
  const list = items.filter(i => i.total > 0);
  const sum = list.reduce((a, i) => a + i.total, 0);
  if (!sum) return '';
  const R = 80, r = 50, cx = 100, cy = 100;
  const pt = (rad, a) => [cx + rad * Math.sin(a), cy - rad * Math.cos(a)];
  let a0 = 0, paths = '', idx = 0;
  for (const it of list) {
    const c = cats[it.cat] || { name: it.cat, color: '#80868b' };
    const frac = it.total / sum, a1 = a0 + frac * 2 * Math.PI;
    const tip = `${c.name}: ${brlShort(it.total)} (${(frac * 100).toFixed(0)}%)`;
    if (frac > 0.9999) {
      paths += `<circle class="slice" data-cat="${esc(it.cat)}" data-i="${idx}" cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${esc(c.color)}" stroke-width="${R - r}"><title>${esc(tip)}</title></circle>`;
    } else {
      const [x0, y0] = pt(R, a0), [x1, y1] = pt(R, a1), [x2, y2] = pt(r, a1), [x3, y3] = pt(r, a0);
      const big = frac > 0.5 ? 1 : 0;
      paths += `<path class="slice" data-cat="${esc(it.cat)}" data-i="${idx}" d="M${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 ${big} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r} ${r} 0 ${big} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z" fill="${esc(c.color)}" stroke="#fff" stroke-width="1.5"><title>${esc(tip)}</title></path>`;
    }
    a0 = a1;
    idx++;
  }
  const svg = `<svg class="donut-svg" viewBox="0 0 200 200" role="img" aria-label="Gastos por categoria em ${esc(centerLabel)}"><g class="slices">${paths}</g>` +
    `<text x="100" y="94" text-anchor="middle" class="donut-lbl">${esc(centerLabel)}</text><text x="100" y="116" text-anchor="middle" class="donut-tot">${esc(brlShort(sum))}</text></svg>`;
  const legend = list.map(it => {
    const c = cats[it.cat] || { name: it.cat, color: '#80868b' };
    return `<li class="leg" data-cat="${esc(it.cat)}" tabindex="0"><i style="background:${esc(c.color)}"></i><span>${esc(c.name)}</span><b>${(it.total / sum * 100).toFixed(0)}%</b><small class="leg-val">${esc(brlFull(it.total))}</small></li>`;
  }).join('');
  return `<div class="donut">${svg}<ul class="legend">${legend}</ul></div>`;
}

// Legenda das cores do gráfico de barras
export function legendHtml(series, cats) {
  return `<ul class="legend legend-inline">` + series.map(s => {
    const c = cats[s.cat] || { name: s.cat, color: '#80868b' };
    return `<li><i style="background:${esc(c.color)}"></i><span>${esc(c.name)}</span></li>`;
  }).join('') + '</ul>';
}
