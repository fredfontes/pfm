import { sniff } from './detect.js';
import { parseFile, pickParser } from './parsers/index.js';
import { extractPages, pagesToText, hasText, ocrPages, isPasswordError } from './pdf.js';
import { detectSubscriptions, CATEGORIES } from './categories.js';
import { saveTx, allTx, allRules, allInvoices, saveInvoice, deleteInvoice, clearAll, exportBackup, importBackup, allOverrides, saveOverride, deleteOverride, allCategories, saveCategory } from './db.js';
import { brandFor } from './brands.js';
import { categorizeAll, groupByCategory, invoiceStats, invoiceLabel, fmtDate, monthLabel, monthlyTotals, monthOfRow, pickDefaultMonth, pickDefaultYear } from './report.js';
import { VERSION } from './version.js';
import { t, tp, brl, lang } from './i18n.js';
import { sumRows } from './normalize.js';
import { categoryByMonth, evolutionHtml, evoForYear, pillSelectHtml, fmtMoney, donutHtml, legendHtml } from './charts.js';
import { overrideKey, applyOverrides, buildOverride, mergeOverrides, allCategoryList, makeCategory, findCategoryByName } from './overrides.js';

const $ = id => document.getElementById(id);
$('appVersion').textContent = VERSION;
// Textos fixos da página no idioma do navegador (data-i18n*, com o português como padrão no HTML)
(function applyStaticI18n() {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
  for (const [attr, name] of [['label', 'i18nLabel'], ['aria-label', 'i18nAria'], ['placeholder', 'i18nPlaceholder'], ['title', 'i18nTitle']]) {
    document.querySelectorAll(`[data-${name.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}]`).forEach(e => e.setAttribute(attr, t(e.dataset[name])));
  }
})();
let catById = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
// Estado da tela: lançamentos já com edições aplicadas, lista de categorias e edições (para o modal)
let view = { rows: [], cats: CATEGORIES, overrides: new Map() };
let selectedId = null;
let selectedMonth = null; // 'YYYY-MM' ou null = todos os meses
const INVOICE_GROUP_MIN = 6;
let invGroupOpen = false;
let histYear = null;       // ano do histórico escolhido (null = padrão)
let evoYear = null;        // período do gráfico de evolução ('all', 'YYYY' ou null = padrão)
let monthChosen = false;   // já escolheu (ou recebeu o padrão) neste carregamento

// Padrões que acompanham o projeto (data/defaults.json): edições e categorias; as da pessoa vencem.
let defaultsPromise;
const loadDefaults = () => (defaultsPromise ||= fetch('./data/defaults.json').then(r => (r.ok ? r.json() : null)).catch(() => null)
  .then(d => ({ overrides: (d && d.overrides) || [], categories: (d && d.categories) || [] })));
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Categorias abertas sobrevivem aos re-renders
const openCats = new Set();

async function sha256(buf) {
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// Logo da empresa (SVG embutido, sem requisição externa); se a pessoa escolheu um ícone, ele vale; senão, o ícone da categoria.
function logoHtml(desc, cat, icon) {
  const c = catById[cat] || catById.outros;
  if (icon) {
    return `<span class="logo logo-cat" style="--c:${c.color}"><span class="material-symbols-outlined">${escapeHtml(icon)}</span></span>`;
  }
  const b = brandFor(desc);
  if (b && b.d) {
    return `<span class="logo" style="background:${b.bg}" title="${escapeHtml(b.name)}"><svg viewBox="${b.vb}" aria-hidden="true"><path fill="${b.fg}" d="${b.d}"/></svg></span>`;
  }
  if (b) {
    return `<span class="logo logo-txt" style="background:${b.bg};color:${b.fg}" title="${escapeHtml(b.name)}">${escapeHtml(b.init)}</span>`;
  }
  return `<span class="logo logo-cat" style="--c:${c.color}" title="${escapeHtml(c.name)}"><span class="material-symbols-outlined">${c.icon}</span></span>`;
}

// Linha de status; `busy` mostra a ampulheta animada (leitura demorada, como o OCR).
function setLine(line, text, busy = false) {
  line.textContent = '';
  if (busy) {
    const i = document.createElement('span');
    i.className = 'material-symbols-outlined hourglass';
    i.setAttribute('aria-hidden', 'true');
    i.textContent = 'hourglass_top';
    line.append(i, ' ');
  }
  line.append(text);
}

// Modal de senha do PDF (md-dialog). Devolve a senha digitada ou null se a pessoa cancelar. A senha não é guardada.
function askPassword(fileName, wrong) {
  const dlg = $('pwdDialog');
  const input = $('pwdInput');
  $('pwdBody').innerHTML = t('pwd.body', { file: `<strong>${escapeHtml(fileName)}</strong>` });
  input.value = '';
  input.error = !!wrong;
  input.errorText = wrong ? t('pwd.wrong') : '';
  return new Promise(resolve => {
    dlg.addEventListener('closed', () => {
      resolve(dlg.returnValue === 'ok' && input.value ? input.value : null);
    }, { once: true });
    dlg.returnValue = '';
    dlg.show();
    setTimeout(() => input.focus(), 50);
  });
}

(function wirePasswordDialog() {
  $('pwdInput').addEventListener('keydown', ev => { if (ev.key === 'Enter') $('pwdDialog').close('ok'); });
  $('pwdOk').addEventListener('click', () => $('pwdDialog').close('ok'));
  $('pwdCancel').addEventListener('click', () => $('pwdDialog').close('cancel'));
})();

// Abre o PDF, pedindo a senha quantas vezes for preciso. Devolve { pages, password } ou null se cancelado.
async function openPdf(sniffed, fileName) {
  let password;
  for (;;) {
    try {
      return { pages: await extractPages(sniffed.buf, undefined, password), password };
    } catch (e) {
      if (!isPasswordError(e)) throw e;
      // code 2 = a senha digitada estava errada
      password = await askPassword(fileName, e.code === 2);
      if (password === null) return null;
    }
  }
}

async function handleFiles(files) {
  const status = $('status');
  status.innerHTML = '';
  for (const file of files) {
    const line = document.createElement('p');
    setLine(line, `Lendo ${file.name}...`, true);
    status.append(line);
    try {
      const sniffed = await sniff(file);
      const hash = await sha256(sniffed.buf || await file.arrayBuffer());
      if (sniffed.kind === 'pdf') {
        const opened = await openPdf(sniffed, file.name);
        if (!opened) { setLine(line, t('st.pwdCancelled', { file: file.name })); continue; }
        sniffed.pages = opened.pages;
        sniffed.text = pagesToText(sniffed.pages);
        // Sem texto (PDF só imagem) ou com texto que nenhum banco reconhece (texto corrompido): lê por OCR
        if (!hasText(sniffed.pages) || !pickParser(sniffed)) {
          setLine(line, t('st.ocrStart', { file: file.name }), true);
          const textPages = sniffed.pages;
          try {
            const progress = (p, n) => setLine(line, t('st.ocrPage', { file: file.name, p, n }), true);
            sniffed.ocr = true;
            sniffed.pages = await ocrPages(sniffed.buf, progress, undefined, opened.password);
            // Faturas em duas colunas (Itaú, Santander): relê em colunas e com mais resolução
            const hint = pickParser({ ...sniffed, text: pagesToText(sniffed.pages) });
            if (hint) sniffed.parser = hint;
            if (hint && hint.ocrSplits) {
              sniffed.pages = await ocrPages(sniffed.buf, (p, n) => setLine(line, t('st.ocrCols', { file: file.name, p, n }), true), undefined, opened.password, { splits: hint.ocrSplits });
            }
          } catch (e) {
            console.error(e);
            if (!hasText(textPages)) {
              setLine(line, t('st.ocrFail', { file: file.name }));
              continue;
            }
            sniffed.ocr = false;
            sniffed.pages = textPages; // OCR indisponível: segue com o texto original
          }
        }
        sniffed.text = pagesToText(sniffed.pages);
      }
      const { bank, rows, error, meta, notice } = await parseFile(sniffed);
      if (error) { line.textContent = sniffed.kind === 'pdf' ? t('st.unreadable', { file: file.name, error, pages: sniffed.pages.length, chars: sniffed.text.length, ocr: sniffed.ocr ? t('st.viaOcr') : '' }) : `${file.name}: ${error}`; continue; }
      if (notice && !rows.length) { line.textContent = `${file.name}: ${notice}`; continue; }
      if (!rows.length) { line.textContent = t('st.none', { file: file.name, diag: sniffed.kind === 'pdf' ? t('st.noneDiag', { bank: bank || t('st.unknownBank'), pages: sniffed.pages.length, lines: sniffed.text.split('\n').length, ocr: sniffed.ocr ? t('st.viaOcr') : '' }) : '' }); continue; }

      const id = `${slug(bank)}-${hash.slice(0, 12)}`;
      const refDate = (meta && meta.refDate) || rows.reduce((m, r) => (r.date > m ? r.date : m), '');
      await saveTx(rows.map(r => ({ ...r, invoiceId: id })));
      await saveInvoice({
        id, bank, refDate, count: rows.length, total: sumRows(rows),
        statedTotal: meta?.statedTotal ?? null, importedAt: new Date().toISOString(),
      });
      let msg = tp('st.ok', rows.length, { file: file.name, bank });
      if (meta && meta.ok === false) {
        msg += t('st.mismatch', { sum: brl(meta.sum), total: brl(meta.statedTotal) });
      }
      line.textContent = msg;
    } catch (e) {
      console.error(e);
      line.textContent = e && e.name === 'PasswordException'
        ? t('st.pwdPdf', { file: file.name })
        : t('st.readErr', { file: file.name });
    }
  }
  render();
}

async function render() {
  const [tx, userRules, invoices, userOv, userCats, defaults] = await Promise.all([allTx(), allRules(), allInvoices(), allOverrides(), allCategories(), loadDefaults()]);
  const stats = invoiceStats(tx);

  // Fatura cujos lançamentos foram todos sobrescritos por outra some sozinha
  const live = [];
  for (const inv of invoices) {
    if (stats.has(inv.id)) live.push(inv);
    else await deleteInvoice(inv.id);
  }
  live.sort((a, b) => (b.refDate || '').localeCompare(a.refDate || '') || a.bank.localeCompare(b.bank));

  const cats = allCategoryList([...defaults.categories, ...userCats]);
  catById = Object.fromEntries(cats.map(c => [c.id, c]));
  const overrides = mergeOverrides(defaults.overrides, userOv);
  const categorized = categorizeAll(tx, userRules).map(r => ({ ...r, autoCat: r.cat }));
  const rows = applyOverrides(categorized, overrides, new Set(cats.map(c => c.id)));
  view = { rows, cats, overrides };
  if (!rows.length) {
    for (const id of ['invoices', 'months', 'charts', 'summary', 'subs']) $(id).innerHTML = '';
    selectedMonth = null; monthChosen = false; // sem dados: o próximo carregamento volta ao padrão
    return;
  }

  // Pílulas
  const pills = live.map(inv => {
    const st = stats.get(inv.id);
    const tip = tp('inv.tip', st.count) + (inv.statedTotal != null ? t('inv.tipTotal', { total: brl(inv.statedTotal) }) : '');
    return `<span class="pill" title="${escapeHtml(tip)}"><span class="pill-t">${escapeHtml(invoiceLabel(inv))}</span>` +
      `<span class="pill-v">${brl(st.total)}</span>` +
      `<button class="pill-x" data-del="${escapeHtml(inv.id)}" aria-label="${escapeHtml(t('inv.removeAria', { label: invoiceLabel(inv) }))}" data-label="${escapeHtml(invoiceLabel(inv))}">&times;</button></span>`;
  }).join('');
  // Com mais de 6 faturas, as pílulas ficam recolhidas numa seção (fechada por padrão)
  $('invoices').innerHTML = live.length > INVOICE_GROUP_MIN
    ? `<details class="inv-group"${invGroupOpen ? ' open' : ''}><summary><span class="material-symbols-outlined">expand_more</span>${escapeHtml(t('inv.group', { n: live.length }))}</summary><div class="inv-pills">${pills}</div></details>`
    : pills;

  // Histórico por mês (mês da fatura): clicar num mês filtra as categorias abaixo
  const invById = new Map(live.map(i => [i.id, i]));
  const months = monthlyTotals(rows, live);
  const today = new Date(), curMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const curYear = today.getFullYear();
  const years = [...new Set(months.map(m => m.month.slice(0, 4)))].sort().reverse();
  // Ano do histórico: o escolhido; senão o atual se tiver fatura, depois o anterior, depois o seguinte
  const yearNow = histYear && years.includes(histYear) ? histYear : String(pickDefaultYear(years, curYear));
  const monthsY = months.filter(m => m.month.startsWith(yearNow));
  // Padrão: mês atual (ou o mais recente com fatura do ano) já selecionado; "Todos os meses" continua a um toque
  if (!monthChosen && monthsY.length) { selectedMonth = pickDefaultMonth(monthsY, `${curMonth}-01`); monthChosen = true; }
  if (selectedMonth && !monthsY.some(m => m.month === selectedMonth)) selectedMonth = pickDefaultMonth(monthsY, `${curMonth}-01`);
  const maxMonth = Math.max(...monthsY.map(m => Math.abs(m.total)), 1);
  // A rolagem lateral das faixas (meses e gráfico de barras) não pode voltar ao começo quando a tela é redesenhada
  const keepScroll = sel => { const e = document.querySelector(sel); return e ? e.scrollLeft : 0; };
  const monthScroll = keepScroll('.month-list'), evoScroll = keepScroll('.chart-scroll');
  const yearSelect = pillSelectHtml(years.map(y => ({ value: y, label: t('charts.year', { year: y }) })), yearNow, 'hist-year', 'months.yearAria');
  $('months').innerHTML = monthsY.length > 1 || selectedMonth || years.length > 1
    ? `<div class="card"><div class="card-head"><h3 class="md-typescale-title-medium">${t('months.title')}</h3>${yearSelect}</div><div class="month-list">` +
      `<button class="month" type="button" data-month="" aria-pressed="${!selectedMonth}"><small>${t('months.all')}</small><b>${brl(monthsY.reduce((a, m) => a + m.total, 0))}</b><span class="bar"><i style="width:100%"></i></span></button>` +
      monthsY.map(m => `<button class="month${m.month === curMonth ? ' current' : ''}" type="button" data-month="${m.month}" aria-pressed="${m.month === selectedMonth}"><small>${monthLabel(m.month + '-01')}${m.month === curMonth ? t('months.current') : ''}</small><b>${brl(m.total)}</b><span class="bar"><i style="width:${(Math.abs(m.total) / maxMonth * 100).toFixed(1)}%"></i></span></button>`).join('') +
      `</div></div>`
    : '';
  const inYear = r => (monthOfRow(r, invById) || '').startsWith(yearNow);
  const shown = selectedMonth ? rows.filter(r => monthOfRow(r, invById) === selectedMonth) : rows.filter(inYear);
  const { groups, grand, net } = groupByCategory(shown);

  // Gráficos: rosca do mês escolhido (ou do mais recente) e evolução por categoria
  const pieRows = shown;
  const allLabel = years.length > 1 ? yearNow : null;
  const pieLabel = selectedMonth ? monthLabel(selectedMonth + '-01') : (allLabel || t('charts.allPeriod'));
  const pie = groupByCategory(pieRows).groups.map(g => ({ cat: g.cat, total: g.total }));
  const evoAll = categoryByMonth(rows, live);
  const evoNow = evoYear && (evoYear === 'all' ? years.length > 1 : years.includes(evoYear)) ? evoYear : yearNow;
  const evo = evoForYear(evoAll, evoNow);
  const evoOptions = [...years.map(y => ({ value: y, sub: evoForYear(evoAll, y), label: t('charts.year', { year: y }) })),
    ...(years.length > 1 ? [{ value: 'all', sub: evoAll, label: t('charts.allMonths') }] : [])]
    .map(o => ({ value: o.value, label: `${o.label}: ${fmtMoney(o.sub.series.reduce((a, x) => a + x.total, 0), o.sub.months.length)}` }));
  sliceHover = null; sliceSel = null;
  $('charts').innerHTML =
    (pie.length ? `<div class="card"><h3 class="md-typescale-title-medium">${t('charts.pie', { label: pieLabel })}</h3>${donutHtml(pie, catById, selectedMonth ? pieLabel : (allLabel || t('charts.all')))}</div>` : '') +
    (evoAll.months.length > 1 ? `<div class="card"><div class="card-head"><h3 class="md-typescale-title-medium">${t('charts.evo')}</h3>${pillSelectHtml(evoOptions, evoNow, 'evo-year', 'charts.periodAria')}</div><div class="chart-scroll">${evolutionHtml(evo, catById, selectedMonth)}</div>${legendHtml(evo.series, catById)}</div>` : '');

  if (evoSel && !evo.series.some(x => x.cat === evoSel)) evoSel = null;
  evoHover = null;
  const restoreScroll = (sel, x) => { const e = document.querySelector(sel); if (e && x) e.scrollLeft = x; };
  restoreScroll('.month-list', monthScroll);
  restoreScroll('.chart-scroll', evoScroll);
  paintEvo();

  // Total acumulado + categorias expansíveis
  const nInv = new Set(shown.map(r => r.invoiceId)).size;
  $('summary').innerHTML =
    `<div class="card total"><div class="md-typescale-title-medium">${selectedMonth ? t('sum.totalOf', { month: monthLabel(selectedMonth + '-01') }) : t('sum.total')}</div>` +
    `<div class="md-typescale-display-small">${brl(net)}</div>` +
    `<div class="md-typescale-body-small muted">${selectedMonth ? '' : (nInv === 1 ? t('sum.invoiceOne') : t('sum.invoiceMany', { n: nInv })) + ' · '}${tp('sum.count', shown.length)}</div></div>` +
    `<div class="card cats"><h3 class="md-typescale-title-medium">${t('sum.cats')}</h3>` +
    groups.map(g => {
      const c = catById[g.cat];
      const pct = grand ? g.total / grand * 100 : 0;
      return `<details class="cat" data-cat="${g.cat}"${openCats.has(g.cat) ? ' open' : ''} style="--c:${c.color}">` +
        `<summary><span class="logo logo-cat"><span class="material-symbols-outlined">${c.icon}</span></span>` +
        `<span class="cat-main"><span class="cat-name">${escapeHtml(c.name)}</span><span class="bar"><i style="width:${pct.toFixed(1)}%"></i></span></span>` +
        `<span class="cat-val">${brl(g.total)}<small>${pct.toFixed(0)}% · ${g.items.length}</small></span></summary>` +
        `<div class="cat-items">` + g.items.map(r => `<div class="tx${r.id === selectedId ? ' selected' : ''}" data-id="${escapeHtml(r.id)}" tabindex="0" role="button" aria-pressed="${r.id === selectedId}">${logoHtml(r.desc, r.cat, r.icon)}<span class="tx-main"><span class="tx-desc"${r.edited ? ` title="${escapeHtml(t('tx.orig', { name: r.desc }))}"` : ''}>${escapeHtml(r.name)}</span>` +
          `<small>${fmtDate(r.date)}${r.installment ? ` · ${t('tx.installment', { n: r.installment.n, total: r.installment.total })}` : ''} · ${escapeHtml(r.bank)}</small></span>` +
          `<span class="tx-val${r.amount < 0 ? ' neg' : ''}">${brl(r.amount)}</span>` +
          `<button class="tx-edit" type="button" tabindex="${r.id === selectedId ? 0 : -1}" aria-label="${t('tx.editAria')}"><span class="material-symbols-outlined">edit</span></button></div>`).join('') +
        `</div></details>`;
    }).join('') + '</div>';

  // Assinaturas detectadas
  const subs = detectSubscriptions(categorized);
  $('subs').innerHTML = subs.length
    ? `<div class="card"><h3 class="md-typescale-title-medium">${t('subs.title', { total: brl(subs.reduce((s, x) => s + x.monthly, 0)) })}</h3>` +
      subs.map(s => { const o = overrides.get(overrideKey(s.name)); return `<div class="tx">${logoHtml(s.name, 'assinaturas', o && o.icon)}<span class="tx-main"><span class="tx-desc">${escapeHtml((o && o.name) || s.name)}</span><small>${tp('subs.months', s.months)}</small></span><span class="tx-val">${brl(s.monthly)}</span></div>`; }).join('') + '</div>'
    : '';
}

// Abrir/fechar categoria (toggle não borbulha: captura)
$('summary').addEventListener('toggle', ev => {
  const d = ev.target;
  if (!d.dataset || !d.dataset.cat) return;
  if (d.open) openCats.add(d.dataset.cat); else openCats.delete(d.dataset.cat);
}, true);

// ---------- Edição de cobrança (modal) ----------
const ICONS = ['shopping_cart', 'restaurant', 'local_cafe', 'fastfood', 'local_bar', 'local_grocery_store', 'storefront', 'shopping_bag',
  'checkroom', 'directions_car', 'local_gas_station', 'directions_bus', 'flight', 'hotel', 'two_wheeler', 'local_parking',
  'home', 'bolt', 'water_drop', 'wifi', 'smartphone', 'tv', 'movie', 'music_note', 'sports_esports', 'fitness_center',
  'local_pharmacy', 'medication', 'health_and_safety', 'school', 'menu_book', 'pets', 'child_care', 'redeem', 'celebration', 'savings',
  'account_balance', 'receipt_long', 'subscriptions', 'credit_card', 'payments', 'build', 'construction', 'content_cut', 'spa', 'beach_access',
  'work', 'computer', 'cloud', 'label'];
let editing = null;

// Lista própria (a nativa filtra pelo texto já digitado e esconde as outras categorias).
// Usa a camada superior do navegador (popover): fica por cima do modal e não é cortada pela rolagem dele.
const listOpen = () => $('edList').matches(':popover-open') || $('edList').classList.contains('inline-open');
function placeCatList() {
  const list = $('edList'), r = $('edCat').getBoundingClientRect();
  const below = innerHeight - r.bottom - 12, above = r.top - 12;
  const up = below < 150 && above > below;
  list.style.left = `${r.left}px`;
  list.style.width = `${r.width}px`;
  list.style.maxHeight = `${Math.max(100, Math.min(240, up ? above : below))}px`;
  list.style.top = up ? 'auto' : `${r.bottom + 4}px`;
  list.style.bottom = up ? `${innerHeight - r.top + 4}px` : 'auto';
}
function showCatList(all) {
  const q = all ? '' : overrideKey($('edCat').value);
  const items = view.cats.filter(c => !q || overrideKey(c.name).includes(q));
  $('edList').innerHTML = items.map(c => `<li role="option" data-id="${escapeHtml(c.id)}" aria-selected="${c.id === editing.catId}"><span class="material-symbols-outlined" style="color:${c.color}">${c.icon}</span>${escapeHtml(c.name)}</li>`).join('');
  if (!items.length) { hideCatList(); return; }
  if ($('edList').showPopover) {
    placeCatList();
    if (!listOpen()) $('edList').showPopover();
  } else {
    $('edList').classList.add('inline-open'); // navegador sem popover: lista dentro do modal
  }
  $('edCat').setAttribute('aria-expanded', 'true');
}
function hideCatList() {
  const l = $('edList');
  if (l.hidePopover && l.matches(':popover-open')) l.hidePopover();
  l.classList.remove('inline-open');
  $('edCat').setAttribute('aria-expanded', 'false');
}
function paintEditIcon() {
  const r = editing.row;
  const cat = view.cats.find(c => c.id === editing.catId) || catById[r.autoCat] || catById.outros;
  const prev = catById;
  catById = Object.fromEntries(view.cats.map(c => [c.id, c]));
  $('edIconView').innerHTML = logoHtml(r.desc, cat.id, editing.icon);
  catById = prev;
}

function paintPicker() {
  $('edPicker').innerHTML = `<button type="button" class="ed-pick ed-pick-default" data-icon="" aria-pressed="${!editing.icon}" title="${escapeHtml(t('ed.defaultTitle'))}">${escapeHtml(t('ed.default'))}</button>` +
    ICONS.map(i => `<button type="button" class="ed-pick" data-icon="${i}" aria-pressed="${editing.icon === i}" title="${i.replace(/_/g, ' ')}"><span class="material-symbols-outlined">${i}</span></button>`).join('');
}

// Mostra o "+" só quando o texto digitado não existe na lista
function syncCatField() {
  const txt = $('edCat').value.trim();
  const found = findCategoryByName(view.cats, txt);
  $('edAdd').hidden = !txt || !!found;
  $('edCatHint').textContent = !txt ? t('ed.auto', { name: (catById[editing.row.autoCat] || {}).name || '' }) : found ? '' : t('ed.new');
  // Trocou para outra categoria existente: o ícone acompanha a categoria
  if (found && found.id !== editing.catId) { editing.catId = found.id; editing.icon = found.icon; paintEditIcon(); if (!$('edPicker').hidden) paintPicker(); }
}

function openEdit(id) {
  const row = view.rows.find(r => r.id === id);
  if (!row) return;
  const cur = view.cats.find(c => c.id === row.cat);
  editing = { row, icon: row.icon || '', catId: row.cat };
  $('edName').value = row.name;
  $('edOrig').textContent = t('ed.orig', { name: row.desc });
  $('edCat').value = cur ? cur.name : '';
  hideCatList();
  $('edPicker').hidden = true;
  paintEditIcon();
  syncCatField();
  $('editDialog').show();
}

async function confirmEdit() {
  if (!editing) return;
  const { row } = editing;
  const txt = $('edCat').value.trim();
  let catId = row.autoCat;
  if (txt) {
    let c = findCategoryByName(view.cats, txt);
    if (!c) { c = makeCategory(txt); await saveCategory(c); }
    catId = c.id;
  }
  const rec = buildOverride(row.desc, row.autoCat, { name: $('edName').value, category: catId, icon: editing.icon });
  if (rec) await saveOverride(rec); else await deleteOverride(overrideKey(row.desc));
  editing = null;
  $('editDialog').close('ok');
  await render();
}

(function wireEditDialog() {
  $('edIcon').addEventListener('click', () => { $('edPicker').hidden = !$('edPicker').hidden; if (!$('edPicker').hidden) paintPicker(); });
  $('edPicker').addEventListener('click', ev => {
    const b = ev.target.closest('[data-icon]');
    if (!b) return;
    editing.icon = b.dataset.icon;
    paintPicker(); paintEditIcon();
  });
  $('edCat').addEventListener('input', () => { syncCatField(); showCatList(false); });
  $('edCat').addEventListener('keydown', ev => { if (ev.key === 'Escape' && listOpen()) { ev.stopPropagation(); hideCatList(); } if (ev.key === 'ArrowDown' && !listOpen()) showCatList(true); });
  $('edToggle').addEventListener('mousedown', ev => ev.preventDefault());
  $('edToggle').addEventListener('click', () => { if (!listOpen()) showCatList(true); else hideCatList(); $('edCat').focus(); });
  $('edList').addEventListener('mousedown', ev => ev.preventDefault());
  $('edList').addEventListener('click', ev => {
    const li = ev.target.closest('li[data-id]');
    if (!li) return;
    const c = view.cats.find(x => x.id === li.dataset.id);
    $('edCat').value = c.name;
    hideCatList(); syncCatField();
  });
  $('edCat').addEventListener('blur', hideCatList);
  addEventListener('resize', () => { if (listOpen()) placeCatList(); });
  $('editDialog').addEventListener('closed', hideCatList);
  $('edAdd').addEventListener('click', async () => {
    const txt = $('edCat').value.trim();
    if (!txt || findCategoryByName(view.cats, txt)) return;
    const c = makeCategory(txt);
    await saveCategory(c);
    view.cats = allCategoryList([...view.cats.filter(x => x.custom), c]);
    editing.catId = c.id;
    $('edCat').value = c.name;
    editing.icon = c.icon;
    hideCatList(); syncCatField(); paintEditIcon();
  });
  $('edName').addEventListener('keydown', ev => { if (ev.key === 'Enter') confirmEdit(); });
  $('edOk').addEventListener('click', confirmEdit);
  $('edCancel').addEventListener('click', () => { editing = null; $('editDialog').close('cancel'); });
})();

// Seleção da linha: clique seleciona (e desmarca a anterior); o lápis abre o modal
function selectRow(el) {
  const id = el.dataset.id;
  selectedId = selectedId === id ? null : id;
  document.querySelectorAll('#summary .tx').forEach(t => {
    const on = t.dataset.id === selectedId;
    t.classList.toggle('selected', on);
    t.setAttribute('aria-pressed', on);
    const b = t.querySelector('.tx-edit');
    if (b) b.tabIndex = on ? 0 : -1;
  });
}
$('charts').addEventListener('click', ev => {
  const leg = ev.target.closest('.evo-leg');
  if (leg) { const off = evoSel === leg.dataset.cat; evoSel = off ? null : leg.dataset.cat; if (off) { evoHover = null; evoMute = leg.dataset.cat; } paintEvo(); return; }
  const g = ev.target.closest('.bar-col');
  if (!g) {
    // Qualquer outra área do cartão de evolução (fora da legenda, das barras e do menu) desmarca a categoria
    const card = ev.target.closest('.card');
    if (card && card.querySelector('.evo') && !ev.target.closest('.pill-select') && evoSel) { evoSel = null; paintEvo(); }
    return;
  }
  const seg = ev.target.closest('.evo-bar i');
  if (seg) { // cor da categoria na barra: igual a clicar na legenda (destaca e mostra o valor); noutro mês, seleciona o mês também
    if (selectedMonth === g.dataset.month) { const off = evoSel === seg.dataset.cat; evoSel = off ? null : seg.dataset.cat; if (off) { evoHover = null; evoMute = seg.dataset.cat; } paintEvo(); return; }
    evoSel = seg.dataset.cat;
  }
  selectedMonth = selectedMonth === g.dataset.month ? null : g.dataset.month;
  if (selectedMonth) histYear = selectedMonth.slice(0, 4);
  monthChosen = true;
  selectedId = null;
  render();
});
// Pizza: passar o mouse (ou foco) destaca a fatia; clicar/tocar na categoria ou na fatia a seleciona e mostra o valor gasto dela
let sliceHover = null, sliceSel = null, sliceMute = null; // sliceMute: ignora o hover da categoria recém-desmarcada até o mouse sair
const canHover = matchMedia('(hover: hover)');
// Evolução: destaque de categoria (mouse/foco = provisório, clique/toque = fixo)
let evoHover = null, evoSel = null, evoMute = null; // evoMute: categoria cujo hover é ignorado até o mouse sair (logo após desmarcar por clique)
function paintEvo() {
  const evo = document.querySelector('#charts .evo');
  if (!evo) return;
  const cat = evoHover || evoSel;
  evo.classList.toggle('has-hl', !!cat);
  evo.querySelectorAll('.evo-bar i').forEach(i => i.classList.toggle('hl', !!cat && i.dataset.cat === cat));
  document.querySelectorAll('#charts .evo-leg').forEach(l => {
    l.classList.toggle('hl', !!cat && l.dataset.cat === cat);
    l.classList.toggle('sel', !!evoSel && l.dataset.cat === evoSel);
  });
}
const evoTarget = ev => ev.target.closest('.evo-leg, .evo-bar i');
$('charts').addEventListener('mouseover', ev => { const e = evoTarget(ev); if (canHover.matches && e) { if (e.dataset.cat === evoMute) return; evoMute = null; evoHover = e.dataset.cat; paintEvo(); } });
$('charts').addEventListener('mouseout', ev => { const e = evoTarget(ev); if (canHover.matches && e && !(ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.evo-leg, .evo-bar i'))) { evoHover = null; evoMute = null; paintEvo(); } });
$('charts').addEventListener('focusin', ev => { const e = ev.target.closest('.evo-leg'); if (e) { evoHover = e.dataset.cat; paintEvo(); } });
$('charts').addEventListener('focusout', ev => { if (ev.target.closest('.evo-leg')) { evoHover = null; paintEvo(); } });
$('charts').addEventListener('keydown', ev => {
  const e = ev.target.closest('.evo-leg');
  if (e && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); e.click(); }
});
function paintSlice() {
  const svg = document.querySelector('#charts .donut-svg');
  if (!svg) return;
  const g = svg.querySelector('.slices'), top = svg.querySelector('.slice-top');
  document.querySelectorAll('#charts .slice.cur, #charts .leg.hl, #charts .leg.sel').forEach(e => e.classList.remove('cur', 'hl', 'sel'));
  top.replaceChildren();
  const cat = sliceHover || sliceSel;
  document.querySelectorAll('#charts .leg').forEach(l => {
    if (cat && l.dataset.cat === cat) l.classList.add('hl');
    if (sliceSel && l.dataset.cat === sliceSel) l.classList.add('sel');
  });
  const sl = cat && [...g.children].find(e => e.dataset.cat === cat);
  if (sl) { // a fatia fica no lugar (mover o nó no DOM cancelava o clique); uma cópia ampliada, sem receber o mouse, vai por cima
    sl.classList.add('cur');
    const c = sl.cloneNode(true);
    c.classList.add('hl');
    top.appendChild(c);
  }
}
const sliceTarget = ev => ev.target.closest('.leg, .slice');
$('charts').addEventListener('mouseover', ev => { const t = sliceTarget(ev); if (canHover.matches && t) { if (t.dataset.cat === sliceMute) return; sliceMute = null; sliceHover = t.dataset.cat; paintSlice(); } });
$('charts').addEventListener('mouseout', ev => { const t = sliceTarget(ev); if (canHover.matches && t && !(ev.relatedTarget && ev.relatedTarget.closest && ev.relatedTarget.closest('.leg, .slice'))) { sliceHover = null; sliceMute = null; paintSlice(); } });
$('charts').addEventListener('focusin', ev => { const t = ev.target.closest('.leg'); if (t) { sliceHover = t.dataset.cat; paintSlice(); } });
$('charts').addEventListener('focusout', ev => { if (ev.target.closest('.leg')) { sliceHover = null; paintSlice(); } });
$('charts').addEventListener('click', ev => {
  const t = sliceTarget(ev);
  if (t) { const off = sliceSel === t.dataset.cat; sliceSel = off ? null : t.dataset.cat; if (off) { sliceHover = null; sliceMute = t.dataset.cat; } }
  else if (!ev.target.closest('.bar-col')) sliceSel = null;
  else return;
  paintSlice();
});
$('charts').addEventListener('keydown', ev => {
  const t = ev.target.closest('.leg');
  if (t && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); t.click(); }
});
$('charts').addEventListener('keydown', ev => {
  const g = ev.target.closest('.bar-col');
  if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});
$('charts').addEventListener('change', ev => {
  const sel = ev.target.closest('.evo-year');
  if (!sel) return;
  evoYear = sel.value;
  render();
});
$('months').addEventListener('change', ev => {
  const sel = ev.target.closest('.hist-year');
  if (!sel) return;
  histYear = sel.value;
  render();
});
$('months').addEventListener('click', ev => {
  const b = ev.target.closest('.month');
  if (!b) return;
  selectedMonth = b.dataset.month || null;
  monthChosen = true;
  selectedId = null;
  render();
});
$('summary').addEventListener('click', ev => {
  const row = ev.target.closest('.tx[data-id]');
  if (!row) return;
  if (ev.target.closest('.tx-edit')) { openEdit(row.dataset.id); return; }
  selectRow(row);
});
$('summary').addEventListener('keydown', ev => {
  const row = ev.target.closest('.tx[data-id]');
  if (row && ev.target === row && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); selectRow(row); }
});

$('invoices').addEventListener('toggle', ev => { if (ev.target.classList && ev.target.classList.contains('inv-group')) invGroupOpen = ev.target.open; }, true);

// Remover fatura (pílula)
$('invoices').addEventListener('click', async ev => {
  const btn = ev.target.closest('[data-del]');
  if (!btn) return;
  const label = btn.dataset.label;
  if (confirm(t('inv.confirm', { label }))) {
    await deleteInvoice(btn.dataset.del);
    render();
  }
});

// Drag and drop + seletor
const dz = $('dropzone');
const input = $('file');
['dragenter', 'dragover'].forEach(e => dz.addEventListener(e, ev => { ev.preventDefault(); dz.classList.add('over'); }));
['dragleave', 'drop'].forEach(e => dz.addEventListener(e, ev => { ev.preventDefault(); dz.classList.remove('over'); }));
dz.addEventListener('drop', ev => handleFiles([...ev.dataTransfer.files]));
$('pick').addEventListener('click', () => input.click());
input.addEventListener('change', () => { handleFiles([...input.files]); input.value = ''; });

// Backup, restauração e limpeza
$('backup').addEventListener('click', async () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await exportBackup());
  a.download = `pfm-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});
$('restore').addEventListener('click', () => $('restoreFile').click());
$('restoreFile').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  if (f) { await importBackup(await f.text()); render(); }
  ev.target.value = '';
});
$('wipe').addEventListener('click', async () => {
  if (confirm(t('ui.confirmWipe'))) { await clearAll(); render(); }
});

// PWA: botão de instalar (Chrome/Edge) e service worker
let deferredPrompt;
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches
  || window.matchMedia('(display-mode: window-controls-overlay)').matches
  || window.matchMedia('(display-mode: minimal-ui)').matches
  || navigator.standalone === true;
const hideInstall = () => { deferredPrompt = null; $('install').setAttribute('hidden', ''); };
// O Chrome do celular continua disparando beforeinstallprompt e responde [] em getInstalledRelatedApps
// mesmo com o PWA instalado. Então o app lembra sozinho: quando roda como PWA (ou termina de instalar)
// grava uma marca em localStorage, que o navegador compartilha com o PWA. Com a marca, o botão fica
// escondido e aparece só o link discreto "Instalar de novo" no rodapé (para quem desinstalou).
const FLAG = 'pfm.pwaInstalled';
const getFlag = () => { try { return localStorage.getItem(FLAG) === '1'; } catch { return false; } };
const setFlag = () => { try { localStorage.setItem(FLAG, '1'); } catch {} };
const clearFlag = () => { try { localStorage.removeItem(FLAG); } catch {} };
try { localStorage.removeItem('pfm.installed'); } catch {} // marca usada na 0.36
const syncInstall = () => {
  const standalone = isInstalled();
  if (standalone) setFlag();
  const marked = standalone || getFlag();
  if (marked) hideInstall();
  else if (deferredPrompt) $('install').removeAttribute('hidden');
  if (!standalone && marked) $('reinstall').removeAttribute('hidden');
  else $('reinstall').setAttribute('hidden', '');
};
syncInstall();
window.addEventListener('appinstalled', () => { setFlag(); syncInstall(); });
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  syncInstall();
});
$('reinstall').addEventListener('click', async ev => {
  ev.preventDefault();
  clearFlag();
  syncInstall();
  if (deferredPrompt) $('install').click();
});
$('install').addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if (outcome === 'accepted') setFlag();
  deferredPrompt = null;
  syncInstall();
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}

render();
