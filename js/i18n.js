// Idioma da interface: português ou inglês, detectado pelo navegador (?lang=pt|en força um deles, útil para testar).
// Módulo puro (sem DOM): serve à tela, aos parsers (avisos) e aos testes.
const DICT = {
  pt: {
    'ui.privacy': 'Seus arquivos ficam só neste navegador',
    'ui.install': 'Instalar app',
    'ui.reinstall': '· Instalar de novo',
    'ui.dropTitle': 'Arraste suas faturas aqui',
    'ui.dropSub': 'PDF, CSV ou OFX de qualquer banco',
    'ui.pick': 'Escolher arquivos',
    'ui.backup': 'Baixar backup',
    'ui.restore': 'Restaurar backup',
    'ui.wipe': 'Apagar tudo',
    'ui.version': 'Versão',
    'ui.confirmWipe': 'Apagar todos os lançamentos e regras deste navegador?',
    'pwd.title': 'PDF protegido por senha',
    'pwd.body': 'Digite a senha de {file} para ler a fatura. Ela é usada só neste navegador e não é guardada.',
    'pwd.label': 'Senha',
    'pwd.cancel': 'Cancelar',
    'pwd.ok': 'Abrir PDF',
    'pwd.wrong': 'Senha incorreta. Tente de novo.',
    'ed.title': 'Editar cobrança',
    'ed.name': 'Nome / apelido',
    'ed.iconAria': 'Alterar ícone',
    'ed.orig': 'Nome original na fatura: {name}',
    'ed.cat': 'Categoria',
    'ed.catPh': 'Escolha ou digite uma nova',
    'ed.toggleAria': 'Mostrar categorias',
    'ed.addAria': 'Adicionar nova categoria',
    'ed.cancel': 'Cancelar',
    'ed.ok': 'Confirmar',
    'ed.auto': 'Automática: {name}',
    'ed.new': 'Categoria nova: toque no + (ou confirme) para criá-la.',
    'ed.default': 'padrão',
    'ed.defaultTitle': 'Ícone padrão',
    'st.pwdCancelled': '{file}: PDF protegido por senha; envio cancelado.',
    'st.ocrStart': '{file}: lendo a fatura como imagem (OCR, pode levar cerca de um minuto)...',
    'st.ocrPage': '{file}: OCR, página {p} de {n}...',
    'st.ocrCols': '{file}: OCR em colunas, página {p} de {n}...',
    'st.ocrFail': '{file}: este PDF é uma imagem e o leitor de OCR não carregou (precisa de internet na primeira vez). Tente de novo online.',
    'st.unreadable': '{file}: {error} ({pages} página(s), {chars} caracteres lidos{ocr})',
    'st.viaOcr': ', por OCR',
    'st.none': '{file}: não encontrei lançamentos{diag}.',
    'st.noneDiag': ' (banco: {bank}; {pages} página(s), {lines} linhas lidas{ocr})',
    'st.unknownBank': 'não reconhecido',
    'st.ok': '{file}: {n} lançamentos de {bank}.',
    'st.okOne': '{file}: 1 lançamento de {bank}.',
    'st.mismatch': ' Atenção: a soma lida ({sum}) difere do total da fatura ({total}). Confira os lançamentos.',
    'st.pwdPdf': '{file}: este PDF está protegido por senha. Abra, remova a senha e envie de novo.',
    'st.readErr': '{file}: erro ao ler o arquivo.',
    'inv.tip': '{n} lançamentos',
    'inv.tipOne': '1 lançamento',
    'inv.group': 'Faturas ({n})',
    'inv.tipTotal': ' · total da fatura {total}',
    'inv.removeAria': 'Remover fatura {label}',
    'inv.confirm': 'Remover a fatura {label} e todos os seus lançamentos?',
    'months.title': 'Histórico por mês',
    'months.all': 'Todos os meses',
    'months.current': ' · atual',
    'charts.pie': 'Categorias em {label}',
    'charts.allPeriod': 'todos os meses',
    'charts.all': 'Todos',
    'charts.evo': 'Evolução por categoria',
    'charts.year': 'Ano {year}',
    'charts.allMonths': 'Todos os meses',
    'charts.avg': 'Média {value}',
    'charts.periodAria': 'Período do gráfico',
    'months.yearAria': 'Ano do histórico',
    'charts.evoAria': 'Gastos por categoria em cada mês',
    'charts.pieAria': 'Gastos por categoria em {label}',
    'sum.total': 'Total acumulado',
    'sum.totalOf': 'Total de {month}',
    'sum.invoiceOne': '1 fatura',
    'sum.invoiceMany': '{n} faturas',
    'sum.count': '{n} lançamentos',
    'sum.countOne': '1 lançamento',
    'sum.cats': 'Gastos por categoria',
    'tx.installment': 'parcela {n}/{total}',
    'tx.orig': 'Nome original: {name}',
    'tx.editAria': 'Editar cobrança',
    'subs.title': 'Assinaturas detectadas: {total}/mês',
    'subs.months': '{n} meses',
    'subs.monthsOne': '1 mês',
    'err.unknown': 'Não reconheci este arquivo. Em breve, mais bancos.',
    'n.noDue': 'Não achei o vencimento desta fatura ({bank}).',
    'n.noClose': 'Não achei a data de fechamento desta fatura ({bank}).',
    'n.ocrSkipped': '{n} linha(s) da fatura não foram lidas direito pelo OCR. Confira os lançamentos.',
    'n.ocrDates': '{n} lançamento(s) com a data ilegível no OCR ficaram com a data aproximada.',
    'n.ocrCut': '{n} valor(es) vieram cortados no OCR (falta um dígito dos centavos); confira os lançamentos.',
    'n.mpBoleto': 'Este PDF do Mercado Pago é só o boleto de pagamento da fatura{summary}, sem a lista de compras. Baixe a fatura detalhada no app do Mercado Pago (Cartão de crédito > Fatura) e envie de novo.',
    'n.mpSummary': ' ({amount}, vencimento {due})',
    'cat.streaming': 'Streaming', 'cat.musica': 'Música e áudio', 'cat.assinaturas': 'Assinaturas e apps', 'cat.alimentacao': 'Alimentação',
    'cat.mercado': 'Supermercado', 'cat.transporte': 'Transporte', 'cat.saude': 'Saúde', 'cat.educacao': 'Educação', 'cat.lazer': 'Lazer',
    'cat.compras': 'Compras', 'cat.viagem': 'Viagem', 'cat.casa': 'Casa e contas', 'cat.taxas': 'Taxas e juros', 'cat.outros': 'Outros',
  },
  en: {
    'ui.privacy': 'Your files stay only in this browser',
    'ui.install': 'Install app',
    'ui.reinstall': '· Install again',
    'ui.dropTitle': 'Drop your statements here',
    'ui.dropSub': 'PDF, CSV or OFX from any bank',
    'ui.pick': 'Choose files',
    'ui.backup': 'Download backup',
    'ui.restore': 'Restore backup',
    'ui.wipe': 'Delete everything',
    'ui.version': 'Version',
    'ui.confirmWipe': 'Delete all transactions and rules from this browser?',
    'pwd.title': 'Password-protected PDF',
    'pwd.body': 'Enter the password for {file} to read the statement. It is used only in this browser and is not stored.',
    'pwd.label': 'Password',
    'pwd.cancel': 'Cancel',
    'pwd.ok': 'Open PDF',
    'pwd.wrong': 'Wrong password. Try again.',
    'ed.title': 'Edit transaction',
    'ed.name': 'Name / nickname',
    'ed.iconAria': 'Change icon',
    'ed.orig': 'Original name on the statement: {name}',
    'ed.cat': 'Category',
    'ed.catPh': 'Pick one or type a new one',
    'ed.toggleAria': 'Show categories',
    'ed.addAria': 'Add new category',
    'ed.cancel': 'Cancel',
    'ed.ok': 'Confirm',
    'ed.auto': 'Automatic: {name}',
    'ed.new': 'New category: tap + (or confirm) to create it.',
    'ed.default': 'default',
    'ed.defaultTitle': 'Default icon',
    'st.pwdCancelled': '{file}: password-protected PDF; upload cancelled.',
    'st.ocrStart': '{file}: reading the statement as an image (OCR, may take about a minute)...',
    'st.ocrPage': '{file}: OCR, page {p} of {n}...',
    'st.ocrCols': '{file}: OCR by columns, page {p} of {n}...',
    'st.ocrFail': '{file}: this PDF is an image and the OCR reader did not load (it needs internet the first time). Try again online.',
    'st.unreadable': '{file}: {error} ({pages} page(s), {chars} characters read{ocr})',
    'st.viaOcr': ', via OCR',
    'st.none': '{file}: no transactions found{diag}.',
    'st.noneDiag': ' (bank: {bank}; {pages} page(s), {lines} lines read{ocr})',
    'st.unknownBank': 'not recognized',
    'st.ok': '{file}: {n} transactions from {bank}.',
    'st.okOne': '{file}: 1 transaction from {bank}.',
    'st.mismatch': ' Warning: the sum read ({sum}) differs from the statement total ({total}). Please check the transactions.',
    'st.pwdPdf': '{file}: this PDF is password-protected. Open it, remove the password and upload again.',
    'st.readErr': '{file}: error reading the file.',
    'inv.tip': '{n} transactions',
    'inv.tipOne': '1 transaction',
    'inv.group': 'Statements ({n})',
    'inv.tipTotal': ' · statement total {total}',
    'inv.removeAria': 'Remove statement {label}',
    'inv.confirm': 'Remove statement {label} and all its transactions?',
    'months.title': 'History by month',
    'months.all': 'All months',
    'months.current': ' · current',
    'charts.pie': 'Categories in {label}',
    'charts.allPeriod': 'all months',
    'charts.all': 'All',
    'charts.evo': 'Category trend',
    'charts.year': 'Year {year}',
    'charts.allMonths': 'All months',
    'charts.avg': 'Avg {value}',
    'charts.periodAria': 'Chart period',
    'months.yearAria': 'History year',
    'charts.evoAria': 'Spending by category in each month',
    'charts.pieAria': 'Spending by category in {label}',
    'sum.total': 'Total so far',
    'sum.totalOf': 'Total for {month}',
    'sum.invoiceOne': '1 statement',
    'sum.invoiceMany': '{n} statements',
    'sum.count': '{n} transactions',
    'sum.countOne': '1 transaction',
    'sum.cats': 'Spending by category',
    'tx.installment': 'installment {n}/{total}',
    'tx.orig': 'Original name: {name}',
    'tx.editAria': 'Edit transaction',
    'subs.title': 'Subscriptions detected: {total}/month',
    'subs.months': '{n} months',
    'subs.monthsOne': '1 month',
    'err.unknown': 'I did not recognize this file. More banks coming soon.',
    'n.noDue': 'I could not find the due date of this statement ({bank}).',
    'n.noClose': 'I could not find the closing date of this statement ({bank}).',
    'n.ocrSkipped': '{n} line(s) of the statement were not read correctly by OCR. Please check the transactions.',
    'n.ocrDates': '{n} transaction(s) with an unreadable date in OCR got an approximate date.',
    'n.ocrCut': '{n} amount(s) came cut off in OCR (a cents digit is missing); please check the transactions.',
    'n.mpBoleto': 'This Mercado Pago PDF is only the payment slip of the statement{summary}, without the list of purchases. Download the detailed statement in the Mercado Pago app (Credit card > Statement) and upload it again.',
    'n.mpSummary': ' ({amount}, due {due})',
    'cat.streaming': 'Streaming', 'cat.musica': 'Music and audio', 'cat.assinaturas': 'Subscriptions and apps', 'cat.alimentacao': 'Food and dining',
    'cat.mercado': 'Groceries', 'cat.transporte': 'Transport', 'cat.saude': 'Health', 'cat.educacao': 'Education', 'cat.lazer': 'Leisure',
    'cat.compras': 'Shopping', 'cat.viagem': 'Travel', 'cat.casa': 'Home and bills', 'cat.taxas': 'Fees and interest', 'cat.outros': 'Other',
  },
};

function detect() {
  try {
    const q = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lang');
    const env = typeof process !== 'undefined' && process.env ? process.env.PFM_LANG : '';
    const forced = (q || globalThis.PFM_LANG || env || '').toLowerCase();
    if (forced === 'pt' || forced === 'en') return forced;
    const nav = typeof window !== 'undefined' && typeof navigator !== 'undefined' ? (navigator.languages && navigator.languages[0]) || navigator.language : '';
    if (!nav) return 'pt';
    return /^pt/i.test(nav) ? 'pt' : 'en';
  } catch { return 'pt'; }
}

export const lang = detect();
export const locale = lang === 'pt' ? 'pt-BR' : 'en-US';

export function t(key, params = {}) {
  const s = DICT[lang][key] ?? DICT.pt[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? ''));
}
// Nome da categoria padrão no idioma atual (categorias criadas pela pessoa mantêm o nome que ela digitou)
export const catName = (id, fallback) => (DICT[lang][`cat.${id}`] || fallback || id);

// Singular quando n é 1: usa a chave `${key}One` se existir
export const tp = (key, n, params = {}) => t(n === 1 && (DICT[lang][`${key}One`] || DICT.pt[`${key}One`]) ? `${key}One` : key, { n, ...params });

export const brl = n => n.toLocaleString(locale, { style: 'currency', currency: 'BRL' });
// Valor abreviado em milhares: 5460 -> 'R$ 5,4k' (pt) / 'R$ 5.4k' (en); abaixo de mil, o número inteiro
export const brlCompact = (n, symbol = true) => {
  const sym = symbol ? 'R$\u00a0' : '';
  const a = Math.abs(n);
  return sym + (a < 1000 ? Math.round(n).toLocaleString(locale) : `${(Math.floor(a / 100) / 10 * Math.sign(n)).toLocaleString(locale, { maximumFractionDigits: 1 })}k`);
};
export const brlShort = n => n.toLocaleString(locale, { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

// Meses abreviados: pt 'out/2026', en 'Oct 2026'
const MONTHS = {
  pt: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
export const monthName = i => MONTHS[lang][i];
export const monthSep = lang === 'pt' ? '/' : ' ';
// '2026-10-28' -> '28/10/2026' (pt) ou '10/28/2026' (en)
export const formatDate = iso => (!iso ? '' : lang === 'pt' ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`);
