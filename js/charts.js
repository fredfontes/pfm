// Gráficos em SVG puro (sem biblioteca, funcionam offline). Funções puras: recebem dados, devolvem texto HTML/SVG.
import { monthOfRow, monthLabel, monthShort } from './report.js';
import { t, brlShort, brlCompact, brl as brlFull, monthName } from './i18n.js';

const round2 = n => Math.round(n * 100) / 100;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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

// Escala "bonita" do eixo vertical: ~3 intervalos, passo 1/2/2,5/5 x 10^n. -> { top, step, ticks: [0, step, ..., top] }
export function niceScale(max) {
  if (!(max > 0)) return { top: 1, step: 1, ticks: [0, 1] };
  const rough = max / 3, mag = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(v => v >= rough);
  const top = step * Math.ceil(max / step - 1e-9);
  const ticks = [];
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(Math.round(v * 100) / 100);
  return { top, step, ticks };
}

// A partir de 8 meses os valores viram milhares abreviados; a partir de 11, sem o "R$" nos rótulos das barras.
export const COMPACT_FROM = 8, NO_SYMBOL_FROM = 11;
export const fmtMoney = (v, nMonths, symbol = true) => (nMonths >= COMPACT_FROM ? brlCompact(v, symbol) : brlShort(v));

// Só os meses de um ano (ou todos, com year = 'all'); as séries são recalculadas.
export function evoForYear({ months, series }, year) {
  if (!year || year === 'all') return { months, series };
  const idx = months.map((m, i) => (m.startsWith(year) ? i : -1)).filter(i => i >= 0);
  const ser = series.map(s => {
    const values = idx.map(i => s.values[i]);
    return { cat: s.cat, values, total: round2(values.reduce((a, b) => a + b, 0)) };
  }).filter(s => s.total > 0);
  return { months: idx.map(i => months[i]), series: ser };
}

// Menu de período (pílula): options = [{ value, label }]
export function pillSelectHtml(options, value, cls, ariaKey) {
  return `<select class="pill-select ${cls}" aria-label="${esc(t(ariaKey))}">` +
    options.map(o => `<option value="${esc(o.value)}"${String(o.value) === String(value) ? ' selected' : ''}>${esc(o.label)}</option>`).join('') + '</select>';
}

// Evolução por categoria: barras empilhadas em HTML/CSS (largura responsiva, com teto por barra), eixo, grade, média e mês em destaque.
// `cats` = { id: { name, color } }.
export function evolutionHtml({ months, series }, cats, selected) {
  const n = months.length;
  if (!n) return '';
  const totals = months.map((_, i) => series.reduce((a, s) => a + s.values[i], 0));
  const { top, ticks } = niceScale(Math.max(...totals, 0));
  const avg = totals.reduce((a, b) => a + b, 0) / n;
  const pct = v => (v / top * 100).toFixed(2);
  const dense = n >= COMPACT_FROM, noSym = n >= NO_SYMBOL_FROM;
  const multiYear = new Set(months.map(m => m.slice(0, 4))).size > 1;
  const withYear = n <= 3 || multiYear;
  const lbl = m => (withYear ? monthShort(m) : monthName(+m.slice(5, 7) - 1));
  const colMin = multiYear ? 40 : dense ? 22 : 34;
  let y = '', grid = '', cols = '', xs = '';
  for (const tk of ticks) {
    y += `<span class="evo-yl" style="bottom:${pct(tk)}%">${esc(fmtMoney(tk, n))}</span>`;
    if (tk > 0) grid += `<i class="evo-gl" style="bottom:${pct(tk)}%"></i>`;
  }
  months.forEach((m, i) => {
    const total = totals[i], sel = m === selected;
    const name = monthLabel(m + '-01');
    let segs = '';
    for (const s of series) {
      const v = s.values[i];
      if (!v) continue;
      const c = cats[s.cat] || { name: s.cat, color: '#80868b' };
      segs += `<i style="height:${(v / total * 100).toFixed(2)}%;background:${esc(c.color)}" title="${esc(c.name)}: ${esc(brlFull(v))}"></i>`;
    }
    cols += `<div class="bar-col${sel ? ' sel' : ''}" data-month="${m}" tabindex="0" role="button" aria-pressed="${sel}" aria-label="${esc(name)}: ${esc(brlFull(total))}">` +
      `<div class="evo-slot"><i class="evo-track"></i><div class="evo-barwrap" style="height:${pct(total)}%">` +
      `<span class="evo-val">${esc(fmtMoney(total, n, !noSym))}</span><div class="evo-bar">${segs}</div></div></div></div>`;
    xs += `<div class="bar-col evo-xl${sel ? ' sel' : ''}" data-month="${m}" aria-hidden="true"><span>${esc(lbl(m))}</span></div>`;
  });
  const avgPill = esc(t('charts.avg', { value: fmtMoney(avg, n) }));
  return `<div class="evo${dense ? ' dense' : ''}" style="--n:${n};--colmin:${colMin}px" role="group" aria-label="${esc(t('charts.evoAria'))}">` +
    `<div class="evo-y">${y}</div>` +
    `<div class="evo-plot"><div class="evo-grid">${grid}</div><div class="evo-cols">${cols}</div>` +
    `<div class="evo-avg" style="bottom:${pct(avg)}%"><span>${avgPill}</span></div></div>` +
    `<div class="evo-x">${xs}</div></div>`;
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
  const svg = `<svg class="donut-svg" viewBox="0 0 200 200" role="img" aria-label="${esc(t('charts.pieAria', { label: centerLabel }))}"><g class="slices">${paths}</g>` +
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
