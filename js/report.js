// Funções puras de relatório (sem DOM nem IndexedDB), para a tela e para os testes.
import { categorize } from './categories.js';
import { monthName, monthSep, formatDate } from './i18n.js';

const round2 = n => Math.round(n * 100) / 100;

// '2026-10-28' -> 'out/2026'
export const monthLabel = iso => (iso && /^\d{4}-\d{2}/.test(iso) ? `${monthName(+iso.slice(5, 7) - 1)}${monthSep}${iso.slice(0, 4)}` : '');
// '2026-10-28' -> '28/10/2026'
export const fmtDate = formatDate;
// '2026-10' -> 'out/26' (pt) ou 'Oct 26' (en), para os eixos dos gráficos
export const monthShort = ym => `${monthName(+ym.slice(5, 7) - 1)}${monthSep}${ym.slice(2, 4)}`;

export const categorizeAll = (tx, userRules = []) => tx.map(t => ({ ...t, ...categorize(t.desc, userRules) }));

// Agrupa lançamentos já categorizados. Só entram categorias com total positivo (as só de estorno somem),
// cada uma com seus lançamentos do mais recente para o mais antigo.
// grand = soma das categorias exibidas (base dos percentuais); net = soma de TODOS os lançamentos.
export function groupByCategory(rows) {
  const map = new Map();
  for (const r of rows) {
    const g = map.get(r.cat) || { cat: r.cat, total: 0, items: [] };
    g.total += r.amount;
    g.items.push(r);
    map.set(r.cat, g);
  }
  const groups = [...map.values()]
    .filter(g => g.total > 0)
    .map(g => ({
      ...g,
      total: round2(g.total),
      items: g.items.sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount),
    }))
    .sort((a, b) => b.total - a.total);
  return {
    groups,
    grand: round2(groups.reduce((s, g) => s + g.total, 0)),
    net: round2(rows.reduce((s, r) => s + r.amount, 0)),
  };
}

// invoiceId -> { count, total } com os lançamentos que existem agora (já descontados os que outra fatura sobrescreveu).
export function invoiceStats(tx) {
  const m = new Map();
  for (const t of tx) {
    if (!t.invoiceId) continue;
    const s = m.get(t.invoiceId) || { count: 0, total: 0 };
    s.count += 1;
    s.total = round2(s.total + t.amount);
    m.set(t.invoiceId, s);
  }
  return m;
}

// Texto da pílula: 'Nubank · out/2026'
export const invoiceLabel = inv => [inv.bank, monthLabel(inv.refDate)].filter(Boolean).join(' · ');

// Mês de competência de um lançamento: o da fatura (refDate) quando há; senão o mês da própria data.
// (Parcelas trazem a data da compra original, por isso o mês da fatura é o que conta para o histórico.)
export function monthOfRow(r, invById) {
  const inv = r.invoiceId && invById ? invById.get(r.invoiceId) : null;
  const iso = (inv && inv.refDate) || r.date || '';
  return /^\d{4}-\d{2}/.test(iso) ? iso.slice(0, 7) : '';
}

// [{ month: '2026-10', total, count }] do mais recente para o mais antigo. Cresce sozinho a cada fatura nova.
export function monthlyTotals(rows, invoices = []) {
  const invById = new Map(invoices.map(i => [i.id, i]));
  const m = new Map();
  for (const r of rows) {
    const k = monthOfRow(r, invById);
    if (!k) continue;
    const g = m.get(k) || { month: k, total: 0, count: 0 };
    g.total += r.amount;
    g.count += 1;
    m.set(k, g);
  }
  return [...m.values()].map(g => ({ ...g, total: round2(g.total) })).sort((a, b) => b.month.localeCompare(a.month));
}

// Mês aberto ao carregar: o mês atual do calendário se houver fatura dele; senão o mais recente. `months` vem do mais novo ao mais antigo.
export function pickDefaultMonth(months, todayISO) {
  const cur = (todayISO || '').slice(0, 7);
  if (months.some(m => m.month === cur)) return cur;
  return months.length ? months[0].month : null;
}

// Ano padrão do histórico: o atual se tiver fatura; senão o anterior; senão o seguinte; senão o mais próximo.
export function pickDefaultYear(years, curYear) {
  const ys = [...new Set(years.map(Number))].sort((a, b) => a - b);
  if (!ys.length) return null;
  for (const y of [curYear, curYear - 1, curYear + 1]) if (ys.includes(y)) return y;
  const past = ys.filter(y => y < curYear);
  return past.length ? past[past.length - 1] : ys[0];
}
