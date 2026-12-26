// Testes das regras de classificação e cálculo do Vellum.
// Rodam o próprio <script> do index.html no Node, com um navegador falso.
// Uso: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Relógio fixo: os testes não podem depender do dia em que rodam (perto do fim do mês, faturas e meses mudam).
// Para testar outro dia: VELLUM_TEST_DATE=2026-12-28 node --test tests/
const RealDate = Date;
const NOW = (() => { const s = process.env.VELLUM_TEST_DATE || '2026-12-03'; const [y, m, d] = s.split('-').map(Number); return new RealDate(y, m - 1, d, 12).getTime(); })();
globalThis.Date = class extends RealDate { constructor(...a){ if (a.length) super(...a); else super(NOW); } static now(){ return NOW; } };

function loadApp(){
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  // Objeto "faz-tudo": qualquer propriedade ou chamada devolve ele mesmo (simula o DOM).
  const any = new Proxy(function(){}, {
    get: (t, p) => p === Symbol.toPrimitive ? () => '' : p === 'then' ? undefined : p === 'length' ? 0 : any,
    set: () => true, apply: () => any, construct: () => any
  });
  const mem = new Map();
  const localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear() };
  const ctx = {
    console, Intl, Date, Math, JSON, Promise, setTimeout, clearTimeout, URL, URLSearchParams, Set, Map, Object, Array, String, Number, RegExp, Error, Symbol,
    localStorage, document: any, navigator: { onLine: true, userAgent: 'node' }, location: { hash: '', origin: 'http://x', pathname: '/' },
    matchMedia: () => ({ matches: false, addEventListener(){} }), addEventListener(){}, removeEventListener(){}, innerWidth: 1200,
    fetch: async () => ({ ok: false, status: 0, json: async () => ({}) }), crypto: { getRandomValues: a => a }, CSS: { escape: s => s }
  };
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  const run = src => vm.runInContext(src, ctx);
  return { run, set: (name, value) => { ctx.__v = value; vm.runInContext(`${name} = __v`, ctx); } };
}

// Objetos criados dentro do vm têm outro "realm"; convertemos para comparar.
const plain = v => JSON.parse(JSON.stringify(v));
const app = loadApp();
const ym = app.run('curYM()');
const day = n => { const d = new Date(Date.now() - n * 864e5); return d.toISOString().slice(0, 10); };
function setData(tx, extra = {}){
  app.set('data', { cards: [{ id: 'c1', name: 'Cartão', due: `${ym}-10`, close: `${ym}-03`, limit: 5000, available: 3000 }], banks: [], tx, bills: {}, syncedAt: new Date().toISOString(), ...extra });
  app.set('db', app.run('loadDbDefaults()'));
}
const cls = id => app.run(`allTx().filter(t => (t.origId || t.id) === ${JSON.stringify(id)})`);

test('pagamento da fatura por Pix no cartão não é estorno', () => {
  setData([
    { id: 'p', cardId: 'c1', date: day(3), desc: 'Pagamento PIX', category: 'Pix', amount: 2951.74, kind: 'in' },
    { id: 'e', cardId: 'c1', date: day(3), desc: 'Estorno Loja X', category: 'Compras online', amount: 59.9, kind: 'in' }
  ]);
  const [p] = cls('p'), [e] = cls('e');
  assert.equal(p.isPayment, true);
  assert.equal(p.category, 'Pagamento de fatura');
  assert.equal(app.run('isRefund')(p), false);
  assert.equal(e.isPayment, false);
  assert.equal(app.run('isRefund')(e), true);
});

test('conta corrente: renda, gasto e movimentação entre contas', () => {
  setData([
    { id: 's', cardId: 'b', acct: 'bank', catRaw: 'Salary', date: day(2), desc: 'SALARIO EMPRESA', category: 'Salário', amount: 6000, kind: 'in' },
    { id: 'r', cardId: 'b', acct: 'bank', catRaw: 'Eating out', date: day(2), desc: 'PIX ENVIADO RESTAURANTE', category: 'Restaurantes', amount: 100, kind: 'out' },
    { id: 'f', cardId: 'b', acct: 'bank', catRaw: 'Credit card payment', date: day(2), desc: 'PAGAMENTO FATURA', category: 'Pagamento de fatura', amount: 1500, kind: 'out' },
    { id: 'a', cardId: 'b', acct: 'bank', catRaw: '', date: day(2), desc: 'APLICACAO POUPANCA', category: 'Outros', amount: 500, kind: 'out' },
    { id: 't', cardId: 'b', acct: 'bank', catRaw: 'Same person transfer', date: day(2), desc: 'TED', category: 'Transferências', amount: 300, kind: 'out' }
  ], { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 1000 }] });
  const isSpend = app.run('isSpend'), isBankIncome = app.run('isBankIncome');
  assert.equal(isBankIncome(cls('s')[0]), true);
  assert.equal(isSpend(cls('r')[0]), true);
  for (const id of ['f', 'a', 't']) { const [t] = cls(id); assert.equal(t.isPayment, true, id); assert.equal(isSpend(t), false, id); }
  const inc = app.run(`incomeFor(${JSON.stringify(ymOf(day(2)))})`);
  assert.equal(inc.auto, true);
  assert.equal(inc.total, 6000);
});
const ymOf = d => d.slice(0, 7);

test('parcelas futuras são projetadas a partir da última vista', () => {
  setData([{ id: 'i', cardId: 'c1', date: day(1), desc: 'Loja de Móveis', category: 'Casa', amount: 250, kind: 'out', instN: 3, instT: 10, billMonth: ym }]);
  const list = app.run('installments({ T: allTx() })');
  assert.equal(list.length, 1);
  assert.equal(list[0].future.length, 7);
  assert.equal(list[0].left, 1750);
});

test('assinatura recorrente é identificada; mercado semanal não', () => {
  const tx = [];
  for (let m = 0; m < 4; m++) {
    const d = app.run(`addM(curYM(), -${m})`) + '-05';
    tx.push({ id: 'n' + m, cardId: 'c1', date: d, desc: 'Streaming Plus', category: 'Streaming', amount: 39.9, kind: 'out' });
    for (let w = 0; w < 4; w++) tx.push({ id: `m${m}${w}`, cardId: 'c1', date: d.slice(0, 8) + String(2 + w * 7).padStart(2, '0'), desc: 'Supermercado', category: 'Mercado', amount: 100 + w * 60, kind: 'out' });
  }
  setData(tx);
  const rec = app.run('recurring(context())').map(r => r.desc);
  assert.deepEqual(plain(rec), ['Streaming Plus']);
});

test('fatura: compra no dia do fechamento ou depois vai para a fatura seguinte', () => {
  const card = { close: '2026-11-03', due: '2026-11-10' };
  const key = app.run('billKeyFor');
  assert.equal(key('2026-11-02', card), '2026-11');
  assert.equal(key('2026-11-03', card), '2026-12');   // no dia do fechamento já vai para a próxima
  assert.equal(key('2026-11-04', card), '2026-12');
  const late = { close: '2026-11-28', due: '2026-12-05' };
  assert.equal(key('2026-11-20', late), '2026-12');
  assert.equal(key('2026-11-29', late), '2027-01');
});

test('compra dividida entre categorias conta cada parte na sua categoria', () => {
  setData([{ id: 'x', cardId: 'c1', date: day(1), desc: 'Hipermercado', category: 'Mercado', amount: 300, kind: 'out' }]);
  app.run(`db.overrides.x = { split: [{ category: 'Mercado', amount: 220 }, { category: 'Casa', amount: 80 }] }`);
  const parts = cls('x');
  assert.equal(parts.length, 2);
  assert.deepEqual(plain(parts.map(p => [p.category, p.amount])), [['Mercado', 220], ['Casa', 80]]);
  assert.equal(app.run('byCat(allTx().filter(isSpend))').Casa, 80);
});

test('renomear categoria muda compras, metas e regras', () => {
  setData([{ id: 'y', cardId: 'c1', date: day(1), desc: 'Padaria', category: 'Restaurantes', amount: 20, kind: 'out' }]);
  app.run(`db.budgets.Restaurantes = 400; db.rules.padaria = 'Restaurantes'; renameCategory('Restaurantes', 'Comer fora')`);
  assert.equal(cls('y')[0].category, 'Comer fora');
  assert.equal(app.run('db.budgets["Comer fora"]'), 400);
  assert.equal(app.run('db.budgets.Restaurantes'), undefined);
  assert.equal(app.run('db.rules.padaria'), 'Comer fora');
});

test('objetivo: quanto guardar por mês até o prazo', () => {
  const g = { target: 1200, deadline: app.run('addM(curYM(), 5)') + '-28', deposits: [{ amount: 600 }] };
  const i = app.run('goalInfo')(g);
  assert.equal(i.saved, 600);
  assert.equal(i.left, 600);
  assert.equal(i.months, 6);
  assert.equal(i.monthly, 100);
});

test('empréstimo recebido não é renda; quitar o cartão pela conta não é gasto em dobro', () => {
  setData([
    { id: 'emp', cardId: 'b', acct: 'bank', catRaw: 'Loans and financing', date: day(6), desc: 'CREDITO EMPRESTIMO PESSOAL', category: 'Empréstimos e financiamentos', amount: 20000, kind: 'in' },
    { id: 'sal', cardId: 'b', acct: 'bank', catRaw: 'Salary', date: day(6), desc: 'SALARIO', category: 'Salário', amount: 7000, kind: 'in' },
    // saiu da conta com um nome qualquer...
    { id: 'pix', cardId: 'b', acct: 'bank', catRaw: 'Transfer - PIX', date: day(5), desc: 'PIX ENVIADO NU PAGAMENTOS', category: 'Pix', amount: 8123.45, kind: 'out' },
    // ...e chegou no cartão como pagamento
    { id: 'pg', cardId: 'c1', date: day(4), desc: 'Pagamento recebido', category: 'Pix', amount: 8123.45, kind: 'in' },
    { id: 'compra', cardId: 'c1', date: day(4), desc: 'Loja', category: 'Compras', amount: 300, kind: 'out' }
  ], { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  const isSpend = app.run('isSpend'), isBankIncome = app.run('isBankIncome');
  assert.equal(cls('emp')[0].category, 'Empréstimo recebido');
  assert.equal(isBankIncome(cls('emp')[0]), false);
  assert.equal(isBankIncome(cls('sal')[0]), true);
  assert.equal(cls('pix')[0].category, 'Pagamento de fatura');
  assert.equal(isSpend(cls('pix')[0]), false);
  assert.equal(app.run('sum(allTx().filter(isSpend))'), 300);
});

test('salário que cai duas vezes no mês: o que ainda não caiu entra como previsto', { skip: new Date().getDate() > 30 && 'o 2º salário (dia 27) já teria passado' }, () => {
  const tx = [];
  for (let m = 1; m <= 3; m++) {
    const mm = app.run(`addM(curYM(), -${m})`);
    tx.push({ id: `a${m}`, cardId: 'b', acct: 'bank', catRaw: 'Salary', date: `${mm}-05`, desc: 'SALARIO EMPRESA 05', category: 'Salário', amount: 4000, kind: 'in' });
    tx.push({ id: `b${m}`, cardId: 'b', acct: 'bank', catRaw: 'Salary', date: `${mm}-27`, desc: 'SALARIO EMPRESA 27', category: 'Salário', amount: 3000, kind: 'in' });
  }
  tx.push({ id: 'agora', cardId: 'b', acct: 'bank', catRaw: 'Salary', date: `${ym}-01`, desc: 'SALARIO EMPRESA 05', category: 'Salário', amount: 4000, kind: 'in' });
  setData(tx, { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  const inc = app.run('incomeFor(curYM())');
  assert.equal(inc.received, 4000);
  assert.equal(inc.expected, 3000);   // falta o 2º salário do mês (o do dia 27)
  assert.equal(inc.total, 7000);
});

test('projeção não multiplica um gasto pontual grande pelos dias do mês', () => {
  const tx = [];
  for (let m = 1; m <= 3; m++) {
    const mm = app.run(`addM(curYM(), -${m})`);
    for (let d = 1; d <= 28; d++) tx.push({ id: `d${m}-${d}`, cardId: 'c1', date: `${mm}-${String(d).padStart(2, '0')}`, desc: 'Padaria ' + (d % 7), category: 'Restaurantes', amount: 50, kind: 'out' });
  }
  tx.push({ id: 'quita', cardId: 'b', acct: 'bank', catRaw: '', date: `${ym}-01`, desc: 'BOLETO QUITACAO', category: 'Outros', amount: 15000, kind: 'out' });
  setData(tx, { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  const P = app.run('monthPace(context(), curYM())');
  const linear = P.total / P.day * app.run('dim(curYM())');
  assert.equal(P.method, 'base');
  assert.equal(P.oneOffTotal, 15000);
  assert.ok(P.projection < linear, `projeção ${P.projection} deveria ser menor que a regra de três ${linear}`);
  assert.ok(P.projection < 15000 + 31 * 60, 'gasto pontual entra uma vez só');
});

test('renda prevista ignora apostas, transferências de valor variável e o que você marcou para não esperar', () => {
  const tx = [], dayNext = Math.min(28, new Date().getDate() + 1);   // dia que ainda não passou
  const d2 = String(dayNext).padStart(2, '0');
  for (let m = 1; m <= 3; m++) {
    const mm = app.run(`addM(curYM(), -${m})`);
    tx.push({ id: `bet${m}`, cardId: 'b', acct: 'bank', catRaw: 'Transfer - PIX', date: `${mm}-${d2}`, desc: 'Transferência Recebida|KAIZEN GAMING BRASIL LTDA', category: 'Pix', amount: 5000, kind: 'in' });
    tx.push({ id: `pes${m}`, cardId: 'b', acct: 'bank', catRaw: 'Transfer - PIX', date: `${mm}-${d2}`, desc: 'Transferência Recebida|Fulana de Tal', category: 'Pix', amount: [300, 2500, 900][m - 1], kind: 'in' });
    tx.push({ id: `alu${m}`, cardId: 'b', acct: 'bank', catRaw: 'Transfer - PIX', date: `${mm}-${d2}`, desc: 'Transferência Recebida|Inquilino Aluguel', category: 'Pix', amount: 1500, kind: 'in' });
  }
  setData(tx, { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  let exp = plain(app.run('expectedIncome(curYM())'));
  assert.deepEqual(exp.map(x => x.desc), ['Inquilino Aluguel']);   // só o aluguel, que é fixo
  assert.equal(exp[0].amount, 1500);
  app.run(`db.income.noExpect = [${JSON.stringify(exp[0].key)}]`);
  exp = plain(app.run('expectedIncome(curYM())'));
  assert.equal(exp.length, 0);
});

test('cartões: visual e bandeira pelo banco/nome, e o Croma vira NUBANK CROMA PLATINUM', () => {
  setData([]);
  const deco = c => plain(app.run(`decorateCard(${JSON.stringify(c)}, 0)`));
  const croma = deco({ id: 'n', name: 'CROMA PLATINUM', bank: 'Nubank' });
  assert.equal(croma.name, 'NUBANK CROMA PLATINUM');
  assert.equal(croma.theme, 'nubank');
  assert.equal(croma.network, 'master');
  assert.equal(croma.tier, 'platinum');
  const itau = deco({ id: 'i', name: 'ITI ITAU VISA PLATINUM', bank: 'Itaú' });
  assert.deepEqual([itau.theme, itau.network], ['itau', 'visa']);
  assert.equal(deco({ id: 'b', name: 'OUROCARD VISA', bank: 'Banco do Brasil' }).theme, 'bb');
  assert.equal(deco({ id: 's', name: "SAM'S CLUB MASTERCARD", bank: 'Carrefour' }).theme, 'sams');
  // nome escolhido pelo usuário vence o automático
  app.run(`db.cardPrefs = { n: { name: 'Meu Nubank', theme: 'violeta' } }`);
  const custom = deco({ id: 'n', name: 'CROMA PLATINUM', bank: 'Nubank' });
  assert.deepEqual([custom.name, custom.theme], ['Meu Nubank', 'violeta']);
});

test('média para sugerir metas: últimos 6 meses com dados', () => {
  const tx = [];
  // 4 meses com dados entre os 6 anteriores: 100, 200, 300, 400 em Mercado
  [1, 2, 3, 4].forEach(m => tx.push({ id: 'g' + m, cardId: 'c1', date: app.run(`addM(curYM(), -${m})`) + '-10', desc: 'Mercado', category: 'Mercado', amount: m * 100, kind: 'out' }));
  // um mês fora da janela de 6 não entra
  tx.push({ id: 'old', cardId: 'c1', date: app.run('addM(curYM(), -8)') + '-10', desc: 'Mercado', category: 'Mercado', amount: 9999, kind: 'out' });
  setData(tx);
  const r = plain(app.run('catAverage(context(), curYM(), 6)'));
  assert.equal(r.months, 4);
  assert.equal(r.avg.Mercado, 250);
});

test('alimentação: mercado, restaurante e delivery pelo MCC e pelo nome', () => {
  const T = (id, desc, category, extra = {}) => ({ id, cardId: 'c1', date: day(1), desc, category, amount: 50, kind: 'out', ...extra });
  setData([
    T('a', 'ASSAI ATACADISTA LJ 22', 'Alimentação'),
    T('b', 'CARREFOUR HIPER', 'Compras'),
    T('c', 'RESTAURANTE MARE', 'Mercado'),
    T('d', 'IFD*IFOOD.COM AGENCIA', 'Alimentação'),
    T('e', 'MERCADOLIVRE*LOJA', 'Mercado'),
    T('f', 'LOJA XYZ', 'Alimentação', { mcc: 5812 }),
    T('g', 'POSTO SHELL', 'Combustível'),          // fora das categorias de comida: não mexe
    T('h', 'PADARIA BOM PAO', 'Alimentação'),       // sem pista: continua Alimentação
    T('i', 'MERCADINHO DA ESQUINA', 'Outros'),
    T('j', 'MC DONALDS', 'Alimentação')
  ]);
  const cat = id => cls(id)[0].category;
  assert.equal(cat('a'), 'Mercado');
  assert.equal(cat('b'), 'Mercado');
  assert.equal(cat('c'), 'Restaurantes');
  assert.equal(cat('d'), 'Delivery');
  assert.equal(cat('e'), 'Compras online');
  assert.equal(cat('f'), 'Restaurantes');
  assert.equal(cat('g'), 'Combustível');
  assert.equal(cat('h'), 'Alimentação');
  assert.equal(cat('i'), 'Mercado');
  assert.equal(cat('j'), 'Restaurantes');
  assert.equal(cls('a')[0].autoFrom, 'Alimentação');
  // regra sua vence a correção automática
  app.run(`db.rules[normDesc('ASSAI ATACADISTA LJ 22')] = 'Casa'`);
  assert.equal(cat('a'), 'Casa');
});

// ---- Fatura do cartão e estornos ----
const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoOf(d); };
function setCard(card, tx, bills = []){
  app.set('data', { cards: [{ id: 'c1', name: 'Cartão', limit: 10000, available: 163, outstanding: 9837, ...card }], banks: [], tx, bills: { c1: bills }, syncedAt: new Date().toISOString() });
  app.set('db', app.run('loadDbDefaults()'));
}
const billNow = () => plain(app.run(`(() => { const b = billNow(context().cards[0]); return { key: b.key, closed: b.closed, amount: b.amount, due: b.due }; })()`));

test('fatura atual vem dos lançamentos da fatura, não do saldo em aberto do cartão', () => {
  // fecha daqui a 10 dias e vence 7 dias depois: tudo de hoje cai na fatura aberta
  setCard({ close: shift(10), due: shift(17) }, [
    { id: 'a', cardId: 'c1', date: shift(0), desc: 'Mercado', category: 'Mercado', amount: 300, kind: 'out' },
    { id: 'b', cardId: 'c1', date: shift(-1), desc: 'Farmácia', category: 'Farmácia', amount: 80, kind: 'out' },
    { id: 'e', cardId: 'c1', date: shift(0), desc: 'Estorno Loja', category: 'Compras', amount: 30, kind: 'in' }
  ]);
  const b = billNow();
  assert.equal(b.closed, false);
  assert.equal(Math.round(b.amount * 100) / 100, 350);          // 300 + 80 − 30, e não os 9.837 do saldo
  assert.equal(app.run('daysUntil')(b.due) >= 0, true);          // vencimento nunca no passado
});

test('fatura fechada e ainda não vencida aparece primeiro; paga, sai da frente', () => {
  // fechou há 3 dias e vence daqui a 4: a fatura a pagar é a fechada
  const tx = [
    { id: 'old', cardId: 'c1', date: shift(-8), desc: 'Compra antes do fechamento', category: 'Compras', amount: 500, kind: 'out' },
    { id: 'new', cardId: 'c1', date: shift(-1), desc: 'Compra depois do fechamento', category: 'Compras', amount: 120, kind: 'out' }
  ];
  setCard({ close: shift(-3), due: shift(4) }, tx);
  let b = billNow();
  assert.equal(b.closed, true);
  assert.equal(b.amount, 500);
  assert.equal(b.due, shift(4));
  // valor oficial do banco tem prioridade sobre a soma
  setCard({ close: shift(-3), due: shift(4) }, tx, [{ id: 'bill1', due: shift(4), total: 512.4, min: 50 }]);
  assert.equal(billNow().amount, 512.4);
  // depois do pagamento, a fatura da vez é a aberta (só a compra depois do fechamento)
  setCard({ close: shift(-3), due: shift(4) }, [...tx, { id: 'pay', cardId: 'c1', date: shift(-1), desc: 'Pagamento recebido', category: 'Pix', amount: 500, kind: 'in' }]);
  b = billNow();
  assert.equal(b.closed, false);
  assert.equal(b.amount, 120);
});

test('lançamento com billId vai para a fatura que o banco informou', () => {
  const due = shift(4);
  setCard({ close: shift(-3), due }, [
    // pela data cairia na fatura aberta, mas o banco diz que é da fatura que vence em `due`
    { id: 'x', cardId: 'c1', date: shift(-1), desc: 'Compra', category: 'Compras', amount: 90, kind: 'out', billId: 'bill1' }
  ], [{ id: 'bill1', due, total: 90, min: 10 }]);
  const key = app.run(`txBill(allTx().find(t => t.id === 'x'), context().cards[0])`);
  assert.equal(key, due.slice(0, 7));
});

test('estorno do cartão desconta do gasto do mês e da categoria', () => {
  setCard({ close: shift(10), due: shift(17) }, [
    { id: 'r1', cardId: 'c1', date: shift(0), desc: 'Loja Roupa', category: 'Roupas', amount: 200, kind: 'out' },
    { id: 'r2', cardId: 'c1', date: shift(0), desc: 'Estorno Loja Roupa', category: 'Roupas', amount: 50, kind: 'in' }
  ]);
  const r = plain(app.run(`(() => { const c = context(), l = spendIn(c, curYM()); return { total: sum(l), roupas: byCat(l)['Roupas'], compras: l.filter(t => !t.refund).length }; })()`));
  assert.equal(r.total, 150);
  assert.equal(r.roupas, 150);
  assert.equal(r.compras, 1);
});

test('parcela com a data da compra conta no mês da fatura em que entrou', () => {
  const d0 = new Date(); d0.setMonth(d0.getMonth() - 2); d0.setDate(5);
  const buy = isoOf(d0), due = shift(4);
  setCard({ close: shift(-3), due }, [
    { id: 'p1', cardId: 'c1', date: buy, desc: 'TV', category: 'Eletrônicos', amount: 100, kind: 'out', instN: 3, instT: 10, billId: 'bill1' }
  ], [{ id: 'bill1', due, total: 100, min: 10 }]);
  assert.equal(app.run(`allTx().find(t => t.id === 'p1').cm`), due.slice(0, 7));
});

test('compra marcada para ignorar nos totais continua na fatura (o banco cobra)', () => {
  setCard({ close: shift(10), due: shift(17) }, [
    { id: 'a', cardId: 'c1', date: shift(0), desc: 'Mercado', category: 'Mercado', amount: 300, kind: 'out' },
    { id: 'g', cardId: 'c1', date: shift(0), desc: 'Presente pra mãe', category: 'Compras', amount: 36.18, kind: 'out' }
  ]);
  app.run(`db.overrides.g = { ignored: true }`);
  assert.equal(Math.round(billNow().amount * 100) / 100, 336.18);
  const spent = app.run(`sum(spendIn(context(), curYM()))`);
  assert.equal(spent, 300);                                   // mas não entra na análise dos gastos
});

test('data com horário é lida no fuso de Brasília', () => {
  const txDate = app.run('txDate');
  assert.equal(txDate('2026-11-22T00:00:00.000Z'), '2026-11-22');   // só a data: fica como veio
  assert.equal(txDate('2026-11-22'), '2026-11-22');
  assert.equal(txDate('2026-11-23T01:30:00.000Z'), '2026-11-22');   // 22h30 em Brasília
  assert.equal(txDate('2026-11-22T15:00:00.000Z'), '2026-11-22');
});

test('Itaú: parcelas que chegam todas com a data da compra vão cada uma para a sua fatura', () => {
  // compra de hoje em 3x de 451,56, as três com a data de hoje (como o Itaú manda)
  const p = n => ({ id: 'i' + n, cardId: 'c1', date: shift(0), desc: 'LOJA X', category: 'Compras', amount: 451.56, kind: 'out', instN: n, instT: 3 });
  setCard({ close: shift(10), due: shift(17) }, [
    { id: 'a', cardId: 'c1', date: shift(0), desc: 'Mercado', category: 'Mercado', amount: 825.38, kind: 'out' },
    p(1), p(2), p(3)
  ]);
  const b = billNow();
  assert.equal(Math.round(b.amount * 100) / 100, 1276.94);    // 825,38 + só a 1ª parcela, e não as três
  const r = plain(app.run(`(() => { const c = context().cards[0], B = cardBills(c); return [B.totalOf(B.open), B.totalOf(addM(B.open, 1)), B.totalOf(addM(B.open, 2))]; })()`));
  assert.deepEqual(r.map(v => Math.round(v * 100) / 100), [1276.94, 451.56, 451.56]);
});

test('parcelas com datas diferentes (cada uma na data do seu mês) não são deslocadas', () => {
  const d = n => { const x = new Date(); x.setMonth(x.getMonth() - (3 - n)); x.setDate(5); return isoOf(x); };
  setCard({ close: shift(10), due: shift(17) }, [1, 2, 3].map(n => ({ id: 'q' + n, cardId: 'c1', date: d(n), desc: 'LOJA Y', category: 'Compras', amount: 100, kind: 'out', instN: n, instT: 3 })));
  assert.equal(app.run(`allTx().filter(t => t.instShift).length`), 0);
});

test('final do cartão: o que você informar > o mais usado nas compras > o da conta', () => {
  const tx = [1111, 1111, 2222].map((f, i) => ({ id: 'f' + i, cardId: 'c1', date: shift(0), desc: 'X', category: 'Compras', amount: 10, kind: 'out', cardNumber: String(f) }));
  setCard({ close: shift(10), due: shift(17), number: '2222' }, tx);
  assert.equal(app.run(`context().cards[0].number`), '1111');
  app.run(`db.cardPrefs = { c1: { number: '1234' } }`);
  assert.equal(app.run(`context().cards[0].number`), '1234');
  setCard({ close: shift(10), due: shift(17), number: '2222' }, []);
  assert.equal(app.run(`context().cards[0].number`), '2222');
});

test('fatura fechada que o banco informou e ainda vai vencer vem primeiro, pelo valor do banco', () => {
  setCard({ close: shift(10), due: shift(17) }, [
    { id: 'a', cardId: 'c1', date: shift(0), desc: 'Mercado', category: 'Mercado', amount: 300, kind: 'out' }
  ], [{ id: 'b1', due: shift(2), total: 1276.94, min: 100 }]);
  const b = billNow();
  assert.equal(b.closed, true);
  assert.equal(b.amount, 1276.94);
  assert.equal(b.due, shift(2));
});

test('crédito no cartão com o valor da fatura do banco é pagamento, qualquer que seja a descrição', () => {
  setCard({ close: shift(-5), due: shift(2) }, [
    { id: 'm', cardId: 'c1', date: shift(-1), desc: 'Mercado', category: 'Mercado', amount: 1276.94, kind: 'out' },
    { id: 'pg', cardId: 'c1', date: shift(-2), desc: 'DEB AUTOM ITAU', category: 'Outros', amount: 2180.05, kind: 'in' }
  ], [{ id: 'b1', due: shift(2), total: 2180.05, min: 300 }]);
  const [pg] = cls('pg');
  assert.equal(pg.isPayment, true);
  const b = billNow();
  assert.equal(b.closed, false);                                   // a fechada já foi paga
  assert.equal(Math.round(b.amount * 100) / 100, 1276.94);
});

test('financiamento de fatura (Itaú) não entra na fatura, nos gastos nem nas parcelas futuras', () => {
  const fin = n => ({ id: 'fin' + n, cardId: 'c1', date: shift(0), desc: `FINANCIAMENTO FATU0${n}/12`, category: 'Outros', amount: 301.04, kind: 'out', instN: n, instT: 12 });
  setCard({ close: shift(10), due: shift(17) }, [
    { id: 'm', cardId: 'c1', date: shift(0), desc: 'Mercado', category: 'Mercado', amount: 1276.94, kind: 'out' },
    fin(1), fin(2), fin(3)
  ]);
  assert.equal(cls('fin1')[0].category, 'Financiamento de fatura');
  assert.equal(cls('fin1')[0].isPayment, true);
  assert.equal(Math.round(billNow().amount * 100) / 100, 1276.94);   // e não 1.276,94 + 903,12
  assert.equal(app.run(`sum(spendIn(context(), curYM()))`), 1276.94);
  assert.equal(app.run(`installments(context()).length`), 0);       // não vira "compra parcelada"
});

test('empréstimo com só mês e ano: vence no fim do mês e não atrasa antes dele acabar', () => {
  const now = app.run('curYM()');
  const info = l => plain(app.run(`(() => { const i = loanInfo(${JSON.stringify(l)}); return { next: i.next, overdue: i.overdue, schedule: i.schedule, label: loanDueLabel(${JSON.stringify(l)}, i.next) }; })()`));
  const a = info({ dir: 'tomei', principal: 1000, n: 3, value: 400, first: now, payments: [] });
  assert.equal(a.next.slice(0, 7), now);
  assert.equal(a.overdue, false);                                     // ainda estamos no mês
  assert.deepEqual(a.schedule, [now, app.run(`addM(curYM(), 1)`), app.run(`addM(curYM(), 2)`)]);
  assert.match(a.label, /de \d{4}$/);                                  // "dezembro de 2026"
  const b = info({ dir: 'tomei', principal: 1000, n: 3, value: 400, first: app.run(`addM(curYM(), -1)`), payments: [] });
  assert.equal(b.overdue, true);                                      // a do mês passado já atrasou
  // empréstimos antigos, com data completa, continuam funcionando
  const c = info({ dir: 'tomei', principal: 1000, n: 2, value: 600, first: '2030-01-15', payments: [] });
  assert.equal(c.next, '2030-01-15');
});

test('Visão geral: parcela de empréstimo com vencimento entra nas contas fixas, sem contar duas vezes', () => {
  const now = app.run('curYM()');
  const loan = (id, extra) => ({ id, dir: 'tomei', desc: 'Empréstimo ' + id, who: 'Banco', principal: 5000, n: 10, value: 600, first: now, payments: [], ...extra });
  const split = () => plain(app.run(`(() => { const S = splitMonth(context(), curYM()); return { fixed: S.fixedTotal, pending: S.pendingTotal, loans: S.loans.map(x => x.state) }; })()`));
  const setLoans = (loans, tx = []) => { setCard({ close: shift(10), due: shift(17) }, tx); app.run(`db.loans = ${JSON.stringify(loans)}`); };

  // ainda não pago: entra como "ainda vai cair"
  setLoans([loan('a')]);
  assert.deepEqual(split(), { fixed: 0, pending: 600, loans: ['pending'] });
  // já debitado na conta: o gasto já está contado, não soma de novo
  setLoans([loan('a')], [{ id: 'd', cardId: 'b1', acct: 'bank', date: shift(0), desc: 'DEB PARCELA EMPRESTIMO', category: 'Outros', amount: 600, kind: 'out' }]);
  assert.deepEqual(split().loans, ['counted']);
  assert.equal(split().pending, 0);
  // pago por fora (registrado em Empréstimos, sem aparecer nas contas): entra como conta fixa paga
  setLoans([loan('a', { payments: [{ id: 'p', date: now, amount: 600 }] })]);
  assert.deepEqual(split(), { fixed: 600, pending: 0, loans: ['paidOut'] });
  // sem vencimento ou sem parcelas: não conta
  setLoans([loan('a', { first: '' }), loan('b', { n: 0 }), { id: 'c', dir: 'concedi', n: 5, value: 100, first: now, payments: [] }]);
  assert.deepEqual(split(), { fixed: 0, pending: 0, loans: [] });
  // fora do prazo do contrato: não conta
  setLoans([loan('a', { first: app.run(`addM(curYM(), 1)`) })]);
  assert.deepEqual(split().loans, []);
});

test('renda prevista: só salário ou entrada fixa de verdade; Pix pequeno e cashback não contam', () => {
  const tx = [], dayNext = Math.min(28, new Date().getDate() + 1), d2 = String(dayNext).padStart(2, '0');
  for (let m = 1; m <= 3; m++) {
    const mm = app.run(`addM(curYM(), -${m})`);
    tx.push({ id: `pix${m}`, cardId: 'b', acct: 'bank', catRaw: 'Transfer - PIX', date: `${mm}-${d2}`, desc: 'Transferência Recebida|Fulana de Tal', category: 'Pix', amount: 150, kind: 'in' });
    tx.push({ id: `cb${m}`, cardId: 'b', acct: 'bank', catRaw: 'Transfer - PIX', date: `${mm}-${d2}`, desc: 'CASH AUTOMATICO Cashback Automático', category: 'Outros', amount: 0.4, kind: 'in' });
    if (m <= 2) tx.push({ id: `tr${m}`, cardId: 'b', acct: 'bank', catRaw: 'Transfer - PIX', date: `${mm}-${d2}`, desc: 'Transferência Recebida', category: 'Pix', amount: 5000, kind: 'in' });
    if (m !== 2) tx.push({ id: `sal${m}`, cardId: 'b', acct: 'bank', catRaw: 'Salary', date: `${mm}-${d2}`, desc: 'SALARIO EMPRESA', category: 'Salário', amount: 6000, kind: 'in' });
  }
  setData(tx, { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  const exp = plain(app.run('expectedIncome(curYM())'));
  // Pix de 150 (pequeno), cashback (centavos) e a transferência que só caiu em 2 meses ficam de fora;
  // o salário, que caiu em 2 dos 3 meses, entra.
  assert.deepEqual(exp.map(x => x.desc), ['SALARIO EMPRESA']);
});

test('topo da Visão geral mostra a conta em lista e separa renda recebida da prevista', () => {
  const tx = [], dayNext = Math.min(28, new Date().getDate() + 1), d2 = String(dayNext).padStart(2, '0');
  for (let m = 1; m <= 3; m++) {
    const mm = app.run(`addM(curYM(), -${m})`);
    tx.push({ id: `sal${m}`, cardId: 'b', acct: 'bank', catRaw: 'Salary', date: `${mm}-${d2}`, desc: 'SALARIO EMPRESA', category: 'Salário', amount: 5000, kind: 'in' });
    tx.push({ id: `alu${m}`, cardId: 'b', acct: 'bank', date: `${mm}-${d2}`, desc: 'ALUGUEL', category: 'Aluguel', amount: 1200, kind: 'out' });
  }
  setData(tx, { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  const html = app.run(`(() => { const c = context(), P = monthPace(c, curYM()); return heroFree(P, splitMonth(c, curYM()), incomeFor(curYM())); })()`);
  const txt = html.replace(/<[^>]+>/g, '');
  assert.match(txt, /contando a renda prevista/);
  assert.match(txt, /Renda recebida\s*R\$\s?0,00/);
  assert.match(txt, /Renda prevista.*?R\$\s?5\.000,00/);
  assert.match(txt, /Contas fixas que ainda vão cair.*?R\$\s?1\.200,00/);    // o aluguel que ainda vai cair
  assert.match(txt, /Ainda dá para gastar\s*R\$\s?3\.800,00/);              // 5.000 − 1.200 − 0
});

test('renda automática soma também as rendas de fora das contas e as entradas extras do mês', () => {
  setData([{ id: 's', cardId: 'b', acct: 'bank', catRaw: 'Salary', date: `${ym}-01`, desc: 'SALARIO', category: 'Salário', amount: 5000, kind: 'in' }],
    { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  app.run(`db.income = { auto: true, sources: [{ name: 'Salário antigo (modo manual)', amount: 9999 }], outside: [{ name: 'Aluguel em dinheiro', amount: 800 }], months: { [curYM()]: { extras: [{ desc: 'Freela', amount: 300 }] } } }`);
  const i = plain(app.run('incomeFor(curYM())'));
  assert.equal(i.bankIn, 5000);
  assert.equal(i.outside, 800);
  assert.equal(i.extras, 300);
  assert.equal(i.received, 6100);          // a renda fixa do modo manual não entra no automático
});

test("Sam's: pagamento parcial da fatura anterior passa o resto para a atual", () => {
  // a anterior fechou há 20 dias e venceu há 12; a atual está aberta
  const card = { close: shift(-20), due: shift(-12) };
  const base = [
    { id: 'pp', cardId: 'c1', date: shift(-60), desc: 'Compra antiga', category: 'Compras', amount: 200, kind: 'out' },   // fatura antes da anterior
    { id: 'p1', cardId: 'c1', date: shift(-30), desc: 'Mercado', category: 'Mercado', amount: 1000, kind: 'out' },        // fatura anterior: 1.000
    { id: 'a1', cardId: 'c1', date: shift(-2), desc: 'Padaria', category: 'Alimentação', amount: 78.11, kind: 'out' }      // fatura atual: 78,11
  ];
  const amount = () => Math.round(billNow().amount * 100) / 100;
  // pagou só 611,75 da anterior: sobram 388,25, que entram na atual (78,11 + 388,25 = 466,36)
  setCard(card, [...base, { id: 'pg', cardId: 'c1', date: shift(-12), desc: 'Pagamento recebido', category: 'Pix', amount: 611.75, kind: 'in' }]);
  assert.equal(amount(), 466.36);
  // pagou tudo: só os lançamentos da atual
  setCard(card, [...base, { id: 'pg', cardId: 'c1', date: shift(-12), desc: 'Pagamento recebido', category: 'Pix', amount: 1000, kind: 'in' }]);
  assert.equal(amount(), 78.11);
  // nenhum pagamento reconhecido: não inventa saldo (pode ter sido pago por outro meio)
  setCard(card, base);
  assert.equal(amount(), 78.11);
  // pagou a mais: sem o valor oficial do banco, não vira crédito; com o valor oficial, vira
  const over = [...base, { id: 'pg', cardId: 'c1', date: shift(-12), desc: 'Pagamento recebido', category: 'Pix', amount: 1050, kind: 'in' }];
  setCard(card, over);
  assert.equal(amount(), 78.11);
  setCard(card, over, [{ id: 'b0', due: shift(-12), total: 1000, min: 100 }]);
  assert.equal(amount(), 28.11);
});

test('Faturas abre na fatura que vence no mês atual e, fechada, usa o valor do banco', () => {
  // fechou há 2 dias e vence daqui a 2: a fatura do mês já fechou; a aberta é a do mês que vem
  const due = shift(2);
  setCard({ close: shift(-2), due }, [
    { id: 'a', cardId: 'c1', date: shift(-10), desc: 'Compra da fatura fechada', category: 'Compras', amount: 400, kind: 'out' },
    { id: 'b', cardId: 'c1', date: shift(0), desc: 'Compra nova', category: 'Compras', amount: 78.11, kind: 'out' }
  ], [{ id: 'f', due, total: 466.36, min: 50 }]);
  app.run(`ui.billCard = ''; ui.billKey = ''`);
  const html = app.run(`viewFaturas(context())`).replace(/<[^>]+>/g, ' ');
  if (due.slice(0, 7) === app.run('curYM()')) {
    assert.equal(app.run('ui.billKey'), app.run('curYM()'));
    assert.match(html, /Fatura fechada/);
    assert.match(html, /466,36/);
  } else {
    assert.equal(app.run('ui.billKey') <= app.run('billKeyFor(today(), context().cards[0])'), true);   // virada de mês: abre na aberta
  }
});

test("Sam's: sem o pagamento nos lançamentos, o saldo anterior vem do saldo em aberto do banco", () => {
  // dezembro fechou há 3 dias e vence daqui a 6; novembro (R$ 488,25 pelo banco) já venceu e foi pago só em parte
  const nov = (() => { const d = new Date(); d.setDate(d.getDate() + 6); d.setMonth(d.getMonth() - 1); return isoOf(d); })();
  const bills = [{ id: 'nov', due: nov, total: 488.25, min: 50 }];
  const tx = [
    { id: 'n1', cardId: 'c1', date: shift(-45), desc: 'Compras de novembro', category: 'Mercado', amount: 488.25, kind: 'out' },
    { id: 'd1', cardId: 'c1', date: shift(-10), desc: 'SAMS CLUB', category: 'Mercado', amount: 50, kind: 'out' },
    { id: 'd2', cardId: 'c1', date: shift(-9), desc: 'SAMS CLUB', category: 'Mercado', amount: 20, kind: 'out' },
    { id: 'd3', cardId: 'c1', date: shift(-8), desc: 'SAMS CLUB', category: 'Mercado', amount: 8.11, kind: 'out' }
  ];
  setCard({ close: shift(-3), due: shift(6), outstanding: 466.36 }, tx, bills);
  const b = billNow();
  assert.equal(b.closed, true);
  assert.equal(Math.round(b.amount * 100) / 100, 466.36);              // 78,11 + 388,25 que ficaram de novembro
  // com parcelas, o saldo em aberto inclui parcelas futuras: não usa esse cálculo
  setCard({ close: shift(-3), due: shift(6), outstanding: 466.36 }, [...tx,
    { id: 'p1', cardId: 'c1', date: shift(-9), desc: 'TV', category: 'Eletrônicos', amount: 100, kind: 'out', instN: 1, instT: 5 }], bills);
  assert.equal(Math.round(billNow().amount * 100) / 100, 178.11);
});

test('Relatórios: comparativo ordenado pelo valor do mês', () => {
  const prevM = app.run(`addM(curYM(), -1)`), d = shift(0);
  setCard({ close: shift(10), due: shift(17) }, [
    { id: 'a', cardId: 'c1', date: d, desc: 'Mercado', category: 'Mercado', amount: 900, kind: 'out' },
    { id: 'b', cardId: 'c1', date: d, desc: 'Uber', category: 'Transporte por app', amount: 50, kind: 'out' },
    { id: 'c', cardId: 'c1', date: d, desc: 'Farmácia', category: 'Farmácia', amount: 300, kind: 'out' },
    { id: 'x', cardId: 'c1', date: `${prevM}-01`, desc: 'Uber', category: 'Transporte por app', amount: 2000, kind: 'out' }
  ]);
  app.run(`prefs.groupCats = false`);
  const html = app.run(`viewRelatorios(context())`);
  const body = html.slice(html.indexOf('Comparativo com o mês anterior'));
  const order = [...body.matchAll(/data-gocat="([^"]+)"/g)].map(m => m[1]).slice(0, 3);
  assert.deepEqual(order, ['Mercado', 'Farmácia', 'Transporte por app']);   // 900, 300, 50 (e não pela maior variação)
  app.run(`prefs.groupCats = true`);
});

test('análises agrupam categorias parecidas; filtro de grupo em Transações', () => {
  const d = shift(0);
  setCard({ close: shift(10), due: shift(17) }, [
    { id: 'a', cardId: 'c1', date: d, desc: 'Mercado', category: 'Mercado', amount: 900, kind: 'out' },
    { id: 'b', cardId: 'c1', date: d, desc: 'iFood', category: 'Delivery', amount: 100, kind: 'out' },
    { id: 'c', cardId: 'c1', date: d, desc: 'Posto', category: 'Combustível', amount: 200, kind: 'out' },
    { id: 'e', cardId: 'c1', date: d, desc: 'Uber', category: 'Transporte por app', amount: 50, kind: 'out' },
    { id: 'x', cardId: 'c1', date: d, desc: 'Minha cat', category: 'Coisas do João', amount: 30, kind: 'out' }
  ]);
  app.run(`prefs.groupCats = true`);
  const g = plain(app.run(`byAna(spendIn(context(), curYM()))`));
  assert.deepEqual(g, { 'Alimentação': 1000, 'Transporte': 250, 'Coisas do João': 30 });   // categoria própria fica sozinha
  app.run(`ui.cat = 'g:Alimentação'; ui.q = ''; ui.kind = 'all'`);
  assert.deepEqual(plain(app.run(`filteredTx(context()).map(t => t.id)`)).sort(), ['a', 'b']);
  app.run(`prefs.groupCats = false; ui.cat = 'all'`);
  assert.equal(plain(app.run(`byAna(spendIn(context(), curYM()))`))['Mercado'], 900);
  app.run(`prefs.groupCats = true`);
});

test('compra de mercado de valor parecido todo mês continua sendo dia a dia, não conta fixa', () => {
  const tx = [];
  for (let m = 1; m <= 4; m++) {
    const mm = app.run(`addM(curYM(), -${m})`);
    tx.push({ id: 'as' + m, cardId: 'c1', date: `${mm}-03`, desc: 'ASSAI ATACADISTA', category: 'Mercado', amount: 400 + m * 5, kind: 'out' });
    tx.push({ id: 'nf' + m, cardId: 'c1', date: `${mm}-12`, desc: 'NETFLIX', category: 'Streaming', amount: 55.9, kind: 'out' });
  }
  setCard({ close: shift(10), due: shift(17) }, tx);
  const rec = plain(app.run('recurring(context())')).map(r => r.desc);
  assert.deepEqual(rec, ['NETFLIX']);
});

test('renda que se repete conta a partir do mês em que foi cadastrada, não para trás', () => {
  setData([], { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  const now = app.run('curYM()'), prev = app.run('addM(curYM(), -1)');
  app.run(`db.income = { auto: true, outside: [{ name: 'Aluguel recebido', amount: 800, since: ${JSON.stringify(now)} }], months: {} }`);
  assert.equal(app.run(`incomeFor(${JSON.stringify(now)}).outside`), 800);
  assert.equal(app.run(`incomeFor(${JSON.stringify(prev)}).outside`), 0);
  // modo manual: renda fixa nova também só daqui para frente; a antiga (sem mês de início) vale em todos
  app.run(`db.income = { auto: false, sources: [{ name: 'Salário', amount: 5000 }, { name: 'Freela fixo', amount: 1000, since: ${JSON.stringify(now)} }], months: {} }`);
  assert.equal(app.run(`incomeFor(${JSON.stringify(now)}).base`), 6000);
  assert.equal(app.run(`incomeFor(${JSON.stringify(prev)}).base`), 5000);
});

test('mês financeiro: com início no dia 5, dezembro vai de 5/12 a 4/1', () => {
  setData([]);
  app.run(`db.income = { monthStart: 5, months: {} }`);
  const f = app.run('finYM');
  assert.equal(f('2026-12-05'), '2026-12');
  assert.equal(f('2027-01-04'), '2026-12');   // ainda é o mês de dezembro
  assert.equal(f('2026-12-04'), '2026-11');   // antes do dia 5: mês anterior
  assert.equal(f('2026-12'), '2026-12');      // só mês e ano: fica como está
  assert.equal(app.run(`finDays('2026-12')`), 31);
  assert.equal(app.run(`finEnd('2026-12')`), '2027-01-04');
  assert.equal(app.run(`finRange('2026-12')`), '5/12 a 4/1');
  // gasto e renda caem no mês financeiro
  const d0 = app.run('finStart(curYM())');
  setData([
    { id: 'g', cardId: 'c1', date: d0, desc: 'Mercado', category: 'Mercado', amount: 100, kind: 'out' },
    { id: 's', cardId: 'b', acct: 'bank', catRaw: 'Salary', date: d0, desc: 'SALARIO', category: 'Salário', amount: 5000, kind: 'in' }
  ], { banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 0 }] });
  app.run(`db.income = { monthStart: 5, auto: true, months: {} }`);
  assert.equal(app.run(`sum(spendIn(context(), curYM()))`), 100);
  assert.equal(app.run(`incomeFor(curYM()).bankIn`), 5000);
  app.run(`db.income = { months: {} }`);                     // volta ao calendário
  assert.equal(app.run(`finYM('2026-12-04')`), '2026-12');
});

test('transferência de conta própria que não está no app conta como renda; entre contas conectadas, não', () => {
  const d = shift(0), bank = { banks: [{ id: 'b1', type: 'bank', name: 'Nu', balance: 0 }, { id: 'b2', type: 'bank', name: 'Outra', balance: 0 }] };
  const inn = { id: 'in', cardId: 'b1', acct: 'bank', catRaw: 'Same person transfer', date: d, desc: 'Transferência Recebida|FULANO DE TAL', category: 'Transferências', amount: 6691.21, kind: 'in' };
  // o salário caiu numa conta que não está no app e foi mandado para a conectada: é renda
  setData([inn], bank);
  app.run(`db.income = { auto: true, months: {} }`);
  assert.equal(cls('in')[0].category, 'Transferência de conta própria');
  assert.equal(app.run(`incomeFor(curYM()).bankIn`), 6691.21);
  // saiu de outra conta conectada no mesmo valor: é só movimentação entre contas
  setData([inn, { id: 'out', cardId: 'b2', acct: 'bank', catRaw: 'Same person transfer', date: d, desc: 'Transferência enviada|FULANO DE TAL', category: 'Transferências', amount: 6691.21, kind: 'out' }], bank);
  app.run(`db.income = { auto: true, months: {} }`);
  assert.equal(cls('in')[0].category, 'Movimentação entre contas');
  assert.equal(app.run(`incomeFor(curYM()).bankIn`), 0);
  // resgate de investimento continua fora da renda
  setData([{ ...inn, id: 'rg', desc: 'RESGATE CDB', catRaw: 'Same person transfer' }], bank);
  app.run(`db.income = { auto: true, months: {} }`);
  assert.equal(cls('rg')[0].category, 'Movimentação entre contas');
});

test('mandar para uma conta própria fora do app e trazer de volta não vira renda', () => {
  const d = shift(0), bank = { banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 0 }] };
  const own = (id, kind, amount) => ({ id, cardId: 'b1', acct: 'bank', catRaw: 'Same person transfer', date: d, desc: 'Transferência|FULANO DE TAL', category: 'Transferências', amount, kind });
  setData([own('sai', 'out', 3000), own('volta', 'in', 3000), own('sal', 'in', 5000)], bank);
  app.run(`db.income = { auto: true, months: {} }`);
  assert.equal(cls('sai')[0].category, 'Movimentação entre contas');      // foi e voltou o mesmo valor: ida e volta
  assert.equal(cls('sai')[0].isPayment, true);                         // não é gasto
  assert.equal(app.run(`incomeFor(curYM()).bankIn`), 5000);           // 3.000 + 5.000 recebidos − 3.000 que só foram e voltaram
});

test('painel do mês atual: uma resposta só, a partir do dinheiro na conta, e a conta que leva a ela', () => {
  const d = shift(0);
  setData([
    { id: 's', cardId: 'b1', acct: 'bank', catRaw: 'Salary', date: d, desc: 'SALARIO', category: 'Salário', amount: 10000, kind: 'in' },
    { id: 'm', cardId: 'c1', date: d, desc: 'Mercado', category: 'Mercado', amount: 1000, kind: 'out' }
  ], { cards: [{ id: 'c1', name: 'Cartão', close: shift(10), due: shift(17), limit: 9000, available: 5000 }], banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 2000 }] });
  app.run(`db.income = { auto: true, months: {} }; db.cardPrefs = {}; ui.month = curYM(); ui.card = 'all'`);
  const h = app.run(`(() => { const c = context(), P = monthPace(c, curYM()); return heroFree(P, splitMonth(c, curYM()), incomeFor(curYM()), c); })()`), txt = h.replace(/<[^>]+>/g, ' ');
  assert.match(h, /class="hero cash"/);
  // saldo 2.000 − fatura 1.000 = sobra 1.000 (o orçamento, que daria 9.000, não compete com o número principal)
  assert.match(txt, /Sobra na conta até [^R]+R\$\s?1\.000,00/);
  // a conta parte da renda: 10.000 − 1.000 de gastos − 8.000 (a conta estava em −8.000 antes do salário) = 1.000
  assert.match(txt, /Renda de \S+\s*R\$\s?10\.000,00[\s\S]*?Gastos de \S+\s*−R\$\s?1\.000,00[\s\S]*?começou com a conta negativa[\s\S]*?−R\$\s?8\.000,00[\s\S]*?Sobra na conta\s*R\$\s?1\.000,00/);
  assert.doesNotMatch(txt, /Vale o menor|Sobra pelo orçamento|Renda recebida|Pela renda/);
  assert.match(txt, /Faturas até [^R]+Cartão\s*vence [^R]+R\$\s?1\.000,00/);
  // linha do mês: gastos de R$ 1.000 de R$ 10.000 de renda
  assert.match(txt, /Já gastou\s*R\$\s?1\.000\s*de\s*R\$\s?10\.000\s*da renda de \S+\s*\(10%\)/);
});

test('dinheiro real: fatura que vence depois do fim do mês não sai do saldo de agora; fatura paga pela conta conta como paga', () => {
  const d = shift(0);
  const hero = () => app.run(`(() => { const c = context(), P = monthPace(c, curYM()); return heroFree(P, splitMonth(c, curYM()), incomeFor(curYM()), c); })()`).replace(/<[^>]+>/g, ' ');
  const base = [
    { id: 's', cardId: 'b1', acct: 'bank', catRaw: 'Salary', date: d, desc: 'SALARIO', category: 'Salário', amount: 10000, kind: 'in' },
    { id: 'm', cardId: 'c1', date: d, desc: 'Mercado', category: 'Mercado', amount: 1000, kind: 'out' }
  ];
  // fatura aberta que só vence depois do fim do mês: não é descontada do saldo de agora
  const endM = app.run(`(() => { db.income = { auto: true, months: {} }; return finEnd(curYM()); })()`);
  const after = (() => { const x = new Date(endM + 'T12:00:00'); x.setDate(x.getDate() + 5); return isoOf(x); })();
  const close = (() => { const x = new Date(endM + 'T12:00:00'); x.setDate(x.getDate() - 2); return isoOf(x); })();
  setData(base, { cards: [{ id: 'c1', name: 'Cartão', close, due: after, limit: 9000, available: 8000 }], banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 2000 }] });
  app.run(`db.income = { auto: true, months: {} }; ui.month = curYM(); ui.card = 'all'`);
  assert.doesNotMatch(hero(), /Fatura Cartão/);   // a fatura que vence depois do fim do mês fica de fora
  // fatura fechada paga pela conta corrente (o cartão não mandou o crédito): não conta como em aberto
  setData([
    { id: 'old', cardId: 'c1', date: shift(-12), desc: 'Compra antiga', category: 'Compras', amount: 700, kind: 'out' },
    { id: 'pg', cardId: 'b1', acct: 'bank', catRaw: 'Credit card payment', date: shift(-1), desc: 'PAGAMENTO FATURA CARTAO', category: 'Outros', amount: 700, kind: 'out' }
  ], { cards: [{ id: 'c1', name: 'Cartão', close: shift(-5), due: shift(2), limit: 9000, available: 8300 }], banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 2000 }] });
  app.run(`db.income = { auto: true, months: {} }`);
  assert.equal(app.run(`billNow(context().cards[0]).closed`), false);
});

test('contas próprias pelo nome do titular, mesmo quando o banco manda como Pix comum', () => {
  const d = shift(0), bank = { banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 0 }] };
  setData([
    // uma que o banco marca como mesma titularidade: ensina o nome
    { id: 'm', cardId: 'b1', acct: 'bank', catRaw: 'Same person transfer', date: shift(-20), desc: 'Transferência Recebida|FULANO DE TAL SOUZA', category: 'Transferências', amount: 2000, kind: 'in' },
    // as outras vêm como Pix comum, com o nome escrito de outro jeito
    { id: 'p1', cardId: 'b1', acct: 'bank', catRaw: 'Transfer - PIX', date: d, desc: 'Transferência enviada|Fulano de Tal Souza', category: 'Pix', amount: 1200, kind: 'out' },
    { id: 'p2', cardId: 'b1', acct: 'bank', catRaw: 'Transfer - PIX', date: d, desc: 'PIX - RECEBIDO 10/11 11:04 0001000912 FULANO DE', category: 'Pix', amount: 450, kind: 'in' },
    // terceiro: continua normal
    { id: 'x', cardId: 'b1', acct: 'bank', catRaw: 'Transfer - PIX', date: d, desc: 'Transferência enviada|BELTRANA SILVA', category: 'Pix', amount: 80, kind: 'out' }
  ], bank);
  assert.equal(cls('p1')[0].category, 'Transferência para conta própria');   // não é gasto
  assert.equal(cls('p1')[0].isPayment, true);
  assert.equal(cls('p2')[0].category, 'Transferência de conta própria');
  assert.equal(cls('x')[0].category, 'Pix');
});

test('ida e volta: saída e entrada de quase o mesmo valor em poucos dias não são gasto nem renda', () => {
  const bank = { banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 0 }] };
  setData([
    { id: 'out', cardId: 'b1', acct: 'bank', catRaw: 'Transfer - PIX', date: shift(-6), desc: 'Transferência enviada pelo Pix|CARTEIRA DIGITAL LTDA', category: 'Contas', amount: 7840.8, kind: 'out' },
    { id: 'in', cardId: 'b1', acct: 'bank', catRaw: 'Transfer', date: shift(0), desc: 'Crédito em conta', category: 'Transferências', amount: 7840, kind: 'in' },
    { id: 'big', cardId: 'b1', acct: 'bank', catRaw: 'Transfer - PIX', date: shift(0), desc: 'Pix enviado|LOJA', category: 'Compras', amount: 250, kind: 'out' }
  ], bank);
  assert.equal(cls('out')[0].category, 'Movimentação entre contas');
  assert.equal(cls('in')[0].category, 'Movimentação entre contas');
  assert.equal(cls('big')[0].category, 'Compras');                       // abaixo de R$ 300 e sem par: segue normal
});

test('"já paguei": fatura paga por uma conta que o app não vê sai do dinheiro a pagar', () => {
  const tx = [{ id: 'old', cardId: 'c1', date: shift(-12), desc: 'Compra', category: 'Compras', amount: 488.25, kind: 'out' }];
  setCard({ close: shift(-5), due: shift(2) }, tx);
  let b = billNow();
  assert.equal(b.closed, true);
  assert.equal(b.amount, 488.25);
  app.run(`togglePaid('c1', ${JSON.stringify(b.key)})`);
  b = billNow();
  assert.equal(b.closed, false);                          // a fechada saiu; agora mostra a aberta
  app.run(`togglePaid('c1', ${JSON.stringify(app.run('ymOf(' + JSON.stringify(shift(2)) + ')'))})`);   // desmarca
  assert.equal(billNow().closed, true);
});

test('pagamento da fatura: paga, paga em parte ou pela conta corrente aparece na fatura e no cartão', () => {
  // a anterior fechou há 20 dias e venceu há 12
  const card = { close: shift(-20), due: shift(-12) };
  const base = [
    { id: 'pp', cardId: 'c1', date: shift(-60), desc: 'Compra antiga', category: 'Compras', amount: 200, kind: 'out' },
    { id: 'p1', cardId: 'c1', date: shift(-30), desc: 'Mercado', category: 'Mercado', amount: 1000, kind: 'out' },
    { id: 'a1', cardId: 'c1', date: shift(-2), desc: 'Padaria', category: 'Alimentação', amount: 50, kind: 'out' }
  ];
  const pay = () => plain(app.run(`(() => { const c = context().cards[0], k = addM(billNow(c).B.open, -1); const p = billPayment(c, k); return { ...p, st: payState(p), tile: accountsPanel(context(), curYM()).replace(/<[^>]+>/g, ' ') }; })()`));
  setCard(card, [...base, { id: 'pg', cardId: 'c1', date: shift(-13), desc: 'Pagamento recebido', category: 'Pix', amount: 1000, kind: 'in' }]);
  let p = pay();
  assert.equal(p.st, 'paid'); assert.equal(p.how, 'no cartão'); assert.match(p.tile, /paga · R\$\s?1\.000/);
  setCard(card, [...base, { id: 'pg', cardId: 'c1', date: shift(-13), desc: 'Pagamento recebido', category: 'Pix', amount: 400, kind: 'in' }]);
  p = pay();
  assert.equal(p.st, 'part'); assert.equal(p.paid, 400);
  setCard(card, [...base, { id: 'pgb', cardId: 'b1', acct: 'bank', catRaw: 'Credit card payment', date: shift(-13), desc: 'PAGAMENTO FATURA', category: 'Outros', amount: 1000, kind: 'out' }]);
  p = pay();
  assert.equal(p.st, 'paid'); assert.equal(p.how, 'pela conta corrente');
});

test('fatura paga lista o pagamento junto dos lançamentos', () => {
  setCard({ close: shift(-20), due: shift(-12) }, [
    { id: 'pp', cardId: 'c1', date: shift(-60), desc: 'Compra antiga', category: 'Compras', amount: 200, kind: 'out' },
    { id: 'p1', cardId: 'c1', date: shift(-30), desc: 'Mercado', category: 'Mercado', amount: 1000, kind: 'out' },
    { id: 'pg', cardId: 'c1', date: shift(-13), desc: 'Pagamento recebido', category: 'Pix', amount: 1000, kind: 'in' }
  ]);
  const key = app.run(`addM(billNow(context().cards[0]).B.open, -1)`);
  app.run(`ui.billCard = 'c1'; ui.billKey = ${JSON.stringify(key)}`);
  const html = app.run(`viewFaturas(context())`).replace(/<[^>]+>/g, ' ');
  assert.match(html, /Fatura paga/);
  assert.match(html, /Pagamentos desta fatura/);
  assert.match(html, /Pagamento recebido[\s\S]*?crédito no cartão/);
});

test('nome do período: pelo mês em que termina (10/11 a 9/12 = dezembro)', () => {
  setData([]);
  app.run(`db.income = { monthStart: 10, monthName: 'end', months: {} }`);
  const f = app.run('finYM');
  assert.equal(f('2026-11-10'), '2026-12');
  assert.equal(f('2026-12-09'), '2026-12');
  assert.equal(f('2026-12-10'), '2027-01');
  assert.equal(app.run(`finStart('2026-12')`), '2026-11-10');
  assert.equal(app.run(`finEnd('2026-12')`), '2026-12-09');
  assert.equal(app.run(`finRange('2026-12')`), '10/11 a 9/12');
  // trocar o nome leva junto as entradas extras e o início das rendas
  app.run(`db.income = { monthStart: 10, months: { '2026-11': { extras: [{ desc: 'Freela', amount: 300 }] } }, outside: [{ name: 'Aluguel', amount: 800, since: '2026-11' }] }; ui.month = curYM()`);
  app.run(`setMonthName('end')`);
  assert.deepEqual(Object.keys(app.run('db.income.months')), ['2026-12']);
  assert.equal(app.run('db.income.outside[0].since'), '2026-12');
  app.run(`db.income = { months: {} }`);
});

test('Faturas abre na primeira fatura que ainda vai vencer (mês do vencimento, não o mês financeiro)', () => {
  const open = () => { app.run(`ui.billCard = ''; ui.billKey = ''; viewFaturas(context())`); return app.run('ui.billKey'); };
  // a fatura deste mês ainda não venceu: abre nela, mesmo com o mês financeiro bem deslocado
  const due = shift(2);
  setCard({ close: shift(-2), due }, [{ id: 'a', cardId: 'c1', date: shift(-10), desc: 'Compra', category: 'Compras', amount: 400, kind: 'out' }]);
  app.run(`db.income = { monthStart: 28, months: {} }`);
  assert.equal(open(), due.slice(0, 7));
  // a fatura deste mês já venceu (ex.: hoje 26/12, venceu em 9/12): abre na próxima, a que vai vencer
  const pastDue = shift(-5);
  setCard({ close: shift(-12), due: pastDue }, [{ id: 'a', cardId: 'c1', date: shift(-20), desc: 'Compra', category: 'Compras', amount: 400, kind: 'out' }]);
  app.run(`db.income = { monthStart: 10, months: {} }`);
  const k = open();
  assert.ok(k > pastDue.slice(0, 7), 'abriu em ' + k);
  assert.ok(app.run(`billDates(${JSON.stringify(k)}, context().cards[0]).due >= today()`));
  app.run(`db.income = { months: {} }`);
});

test('ao abrir com dados antigos, o topo avisa que está atualizando com o banco e os valores podem mudar', () => {
  const d = shift(0);
  setData([{ id: 's', cardId: 'b1', acct: 'bank', catRaw: 'Salary', date: d, desc: 'SALARIO', category: 'Salário', amount: 5000, kind: 'in' }],
    { banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 5000 }] });
  app.run(`db.income = { auto: true, months: {} }; ui.month = curYM(); ui.card = 'all'`);
  const hero = () => app.run(`(() => { const c = context(), P = monthPace(c, curYM()); return heroFree(P, splitMonth(c, curYM()), incomeFor(curYM()), c); })()`);
  app.run(`data.syncedAt = new Date(Date.now() - 3 * 3600e3).toISOString(); busy = true`);
  assert.match(hero(), /Atualizando com o banco/);
  app.run(`busy = false`);
  assert.doesNotMatch(hero(), /Atualizando com o banco/);
  app.run(`data.syncedAt = new Date().toISOString(); busy = true`);
  assert.doesNotMatch(hero(), /Atualizando com o banco/);
  app.run(`busy = false`);
});

test('"Outros N categorias" abre a lista completa do dia a dia', () => {
  const d = shift(0);
  const cs = ['Mercado', 'Restaurantes', 'Transporte', 'Saúde', 'Lazer', 'Educação', 'Vestuário', 'Compras'];
  setData(cs.map((c, i) => ({ id: 'v' + i, cardId: 'c1', date: d, desc: 'LOJA ' + i, category: c, amount: 1000 - i * 100, kind: 'out' })));
  app.run(`ui.month = curYM(); ui.card = 'all'; prefs.groupCats = false; ui.catsAll = false`);
  const view = () => app.run(`viewInicio(context())`).replace(/<[^>]+>/g, ' ');
  let txt = view();
  assert.match(txt, /Outros 2 categorias/);
  assert.match(txt, /Vestuário, Compras/);   // mostra quais estão dentro
  app.run(`ui.catsAll = true`);
  txt = view();
  assert.doesNotMatch(txt, /Outros 2 categorias/);
  assert.match(txt, /Mostrar só as 6 maiores/);
  app.run(`ui.catsAll = false`);
});

test('ida e volta: o par escolhido não depende da ordem dos lançamentos (melhor valor, depois data mais próxima)', () => {
  const bank = { banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 0 }] };
  const list = [
    { id: 'o1', cardId: 'b1', acct: 'bank', date: shift(-10), desc: 'PIX ENVIADO FULANO DE TAL', category: 'Transferências', amount: 500, kind: 'out' },
    { id: 'i1', cardId: 'b1', acct: 'bank', date: shift(-14), desc: 'PIX RECEBIDO', category: 'Transferências', amount: 500.02, kind: 'in' },
    { id: 'i2', cardId: 'b1', acct: 'bank', date: shift(-9), desc: 'TRANSFERENCIA RECEBIDA', category: 'Transferências', amount: 500, kind: 'in' },
    { id: 'i3', cardId: 'b1', acct: 'bank', date: shift(-3), desc: 'DEP DIN ATM', category: 'Transferências', amount: 500, kind: 'in' }
  ];
  const run = tx => { setData(tx, bank); return Object.fromEntries(['o1', 'i1', 'i2', 'i3'].map(id => [id, cls(id)[0].category])); };
  const a = run(list), b = run([...list].reverse()), c = run([list[2], list[0], list[3], list[1]]);
  assert.deepEqual(b, a);
  assert.deepEqual(c, a);
  // a saída de 500 volta com a entrada de 500 exatos mais próxima na data (i2); as outras continuam entradas
  assert.equal(a.o1, 'Movimentação entre contas');
  assert.equal(a.i2, 'Movimentação entre contas');
  assert.notEqual(a.i1, 'Movimentação entre contas');
  assert.notEqual(a.i3, 'Movimentação entre contas');
});

test('saque é gasto inteiro e depósito em dinheiro é entrada; transferência entre contas do app forma par uma vez só', () => {
  const d = shift(-5);
  const banks = { banks: [{ id: 'bA', type: 'bank', name: 'Conta A', balance: 0 }, { id: 'bB', type: 'bank', name: 'Conta B', balance: 0 }] };
  const list = [
    { id: 'tA', cardId: 'bA', acct: 'bank', catRaw: 'Same person transfer', date: d, desc: 'Transferência enviada pelo Pix|FULANO DE TAL', category: 'Transferências', amount: 3000, kind: 'out' },
    { id: 'tB', cardId: 'bB', acct: 'bank', catRaw: 'Same person transfer', date: d, desc: 'PIX - RECEBIDO FULANO', category: 'Transferências', amount: 3000, kind: 'in' },
    { id: 'sq', cardId: 'bB', acct: 'bank', catRaw: 'Same person transfer - CASH', date: d, desc: 'SAQUE DIN ATM CENTRO', category: 'Same person transfer - CASH', amount: 3000, kind: 'out' },
    { id: 'dp', cardId: 'bB', acct: 'bank', catRaw: 'Transfer - Cash', date: d, desc: 'DEP DIN ATM CENTRO', category: 'Transfer - Cash', amount: 500, kind: 'in' },
    { id: 'px', cardId: 'bA', acct: 'bank', catRaw: 'Transfers', date: shift(-8), desc: 'Transferência enviada pelo Pix|CICLANO', category: 'Transferências', amount: 500, kind: 'out' }
  ];
  const run = tx => { setData(tx, banks); return Object.fromEntries(list.map(t => [t.id, cls(t.id)[0].category])); };
  const a = run(list);
  for (const order of [[...list].reverse(), [list[2], list[4], list[1], list[3], list[0]]]) assert.deepEqual(run(order), a);
  assert.equal(a.tA, 'Movimentação entre contas');   // de uma conta do app para outra
  assert.equal(a.tB, 'Movimentação entre contas');
  assert.equal(a.sq, 'Saque');                        // o saque não "pega" a entrada de 3.000
  assert.equal(a.dp, 'Depósito em dinheiro');         // não vira ida e volta com o Pix de 500
  app.run(`ui.month = finYM(${JSON.stringify(d)}); ui.card = 'all'; db.income = { auto: true, months: {} }`);
  const S = app.run(`(() => { const s = splitMonth(context(), ui.month); return { v: s.variable.map(t => t.id), total: s.varTotal }; })()`);
  assert.ok(S.v.includes('sq'));
  assert.ok(app.run(`incomeFor(ui.month).bankList.some(t => t.id === 'dp')`));
});

test('painel: fatura marcada como paga continua na lista, marcada, e sai da conta', () => {
  const d = shift(0);
  setData([
    { id: 's', cardId: 'b1', acct: 'bank', catRaw: 'Salary', date: d, desc: 'SALARIO', category: 'Salário', amount: 10000, kind: 'in' },
    { id: 'm', cardId: 'c1', date: d, desc: 'Mercado', category: 'Mercado', amount: 1000, kind: 'out' }
  ], { cards: [{ id: 'c1', name: 'Cartão', close: shift(10), due: shift(17), limit: 9000, available: 5000 }], banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 2000 }] });
  app.run(`db.income = { auto: true, months: {} }; ui.month = curYM(); ui.card = 'all'`);
  const due = app.run(`billDates(billKeyFor(today(), context().cards[0]), context().cards[0]).due`);
  if (app.run(`finEnd(curYM())`) < due) return;   // a fatura aberta só vence depois do fim do mês: nada a mostrar
  app.run(`db.cardPrefs = { c1: { paid: [billKeyFor(today(), context().cards[0])] } }`);
  const h = app.run(`(() => { const c = context(), P = monthPace(c, curYM()); return heroFree(P, splitMonth(c, curYM()), incomeFor(curYM()), c); })()`), txt = h.replace(/<[^>]+>/g, ' ');
  assert.match(h, /type="checkbox" data-action="markpaid"[^>]*checked/);
  assert.match(txt, /Cartão\s*paga\s*R\$\s?1\.000,00/);
  assert.match(h, /class="hf-bill paid"/);
  assert.match(txt, /Sobra na conta\s*R\$\s?2\.000,00/);
  app.run(`db.cardPrefs = {}`);
});

test('pagamento de empréstimo conta como conta fixa, não como dia a dia', () => {
  const d = shift(0);
  setData([
    { id: 'e', cardId: 'b1', acct: 'bank', catRaw: 'Loans and financing', date: d, desc: 'PAGAMENTO EMPRESTIMO EXEMPLO', category: 'Empréstimos e financiamentos', amount: 1200, kind: 'out' },
    { id: 'm', cardId: 'b1', acct: 'bank', date: d, desc: 'MERCADO EXEMPLO', category: 'Mercado', amount: 300, kind: 'out' }
  ], { cards: [], banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 1000 }] });
  app.run(`ui.month = curYM(); ui.card = 'all'`);
  const S = app.run(`(() => { const s = splitMonth(context(), curYM()); return { fixed: s.fixed.map(t => t.id), variable: s.variable.map(t => t.id) }; })()`);
  assert.ok(S.fixed.includes('e'));
  assert.ok(!S.variable.includes('e'));
  assert.ok(S.variable.includes('m'));
});

test('topo negativo: "Falta na conta" (com saldo) ou "Passou da renda" (sem saldo), com o valor sem sinal de menos', () => {
  const d = shift(0);
  const hero = () => app.run(`(() => { const c = context(), P = monthPace(c, curYM()); return heroFree(P, splitMonth(c, curYM()), incomeFor(curYM()), c); })()`).replace(/<[^>]+>/g, ' ');
  // com saldo: renda 5.000, gasto 1.000, saldo −500 → falta 500 na conta; o orçamento aparece só na linha do mês
  setData([
    { id: 's', cardId: 'b1', acct: 'bank', catRaw: 'Salary', date: d, desc: 'SALARIO', category: 'Salário', amount: 5000, kind: 'in' },
    { id: 'm', cardId: 'b1', acct: 'bank', date: d, desc: 'MERCADO EXEMPLO', category: 'Mercado', amount: 1000, kind: 'out' }
  ], { cards: [], banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: -500 }] });
  app.run(`db.income = { auto: true, months: {} }; ui.month = curYM(); ui.card = 'all'`);
  let t = hero();
  assert.match(t, /Falta na conta até [^R]+R\$\s?500,00/);
  assert.match(t, /Falta na conta\s*−R\$\s?500,00/);
  // sem saldo conhecido: vale o orçamento (renda 5.000, gasto 6.000)
  setData([
    { id: 's', cardId: 'b1', acct: 'bank', catRaw: 'Salary', date: d, desc: 'SALARIO', category: 'Salário', amount: 5000, kind: 'in' },
    { id: 'm', cardId: 'b1', acct: 'bank', date: d, desc: 'MERCADO EXEMPLO', category: 'Mercado', amount: 6000, kind: 'out' }
  ], { cards: [], banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: null }] });
  app.run(`db.income = { auto: true, months: {} }; ui.month = curYM(); ui.card = 'all'`);
  t = hero();
  assert.match(t, /Passou da renda em \S+\s+R\$\s?1\.000,00/);
  assert.doesNotMatch(t, /Ainda dá para gastar em/);
});

test('Relatórios: comparativo do mês em andamento usa o mês anterior inteiro', () => {
  const d = shift(0);
  app.run(`db.income = { auto: true, months: {}, monthStart: 10 }`);
  const prevStart = app.run(`finStart(addM(curYM(), -1))`), prevEnd = app.run(`finEnd(addM(curYM(), -1))`);
  setData([{ id: 'm', cardId: 'c1', date: d, desc: 'Mercado', category: 'Mercado', amount: 100, kind: 'out' },
           { id: 'p1', cardId: 'c1', date: prevStart, desc: 'Mercado', category: 'Mercado', amount: 80, kind: 'out' },
           { id: 'p2', cardId: 'c1', date: prevEnd, desc: 'Mercado', category: 'Mercado', amount: 20, kind: 'out' }]);
  app.run(`db.income = { auto: true, months: {}, monthStart: 10 }; ui.month = curYM(); ui.card = 'all'; prefs.groupCats = false`);
  const html = app.run(`viewRelatorios(context())`);
  assert.match(html, /\(mês inteiro\)/);
  const range = app.run(`shortDate(finStart(addM(curYM(), -1))) + ' a ' + shortDate(finEnd(addM(curYM(), -1)))`);
  assert.ok(html.includes(range), 'esperava ' + range);
  // o último dia do mês anterior (ex.: 9/11) também entra: 80 + 20 = 100
  const txt = html.replace(/<[^>]+>/g, ' ');
  assert.match(txt, /Mercado\s+R\$\s?100,00\s+R\$\s?100,00/);
  app.run(`db.income = { auto: true, months: {} }`);
});

test('parcela não conta duas vezes quando o mês financeiro começa no dia 10 (fatura vence dia 9)', () => {
  // hoje (relógio dos testes) é 3/12/2026; fatura aberta fecha 2/1 e vence 9/1 (mês financeiro de dezembro)
  const tx = [{ id: 'p2', cardId: 'c1', date: '2026-11-20', desc: 'Loja Exemplo', category: 'Compras', amount: 100, kind: 'out', instN: 2, instT: 5, billId: 'b-jan' }];
  setCard({ close: '2027-01-02', due: '2027-01-09' }, tx);
  app.set('data', { ...plain(app.run('data')), bills: { c1: [{ id: 'b-jan', due: '2027-01-09', total: 0 }] } });
  app.run(`db.income = { monthStart: 10, months: {} }`);
  const r = plain(app.run(`(() => { const card = context().cards[0], B = cardBills(card); return { jan: B.totalOf('2027-01'), fev: B.totalOf('2027-02'), abr: B.totalOf('2027-04'), mai: B.totalOf('2027-05') }; })()`));
  assert.equal(r.jan, 100);   // só a parcela 2, sem a 3 projetada por cima
  assert.equal(r.fev, 100);   // parcela 3
  assert.equal(r.abr, 100);   // parcela 5 (última)
  assert.equal(r.mai, 0);
  // Parcelas e assinaturas: janeiro (fatura aberta, ainda não paga) também conta
  const by = plain(app.run(`commitments(context()).by`));
  assert.equal(by['2027-01'].inst, 100);
  assert.equal(by['2027-02'].inst, 100);
  app.run(`db.income = { months: {} }`);
});

test('saldo da fatura anterior: não entra se você marcou como paga, nem passa do limite em uso que o banco informa', () => {
  const setup = (limit, available) => {
    setCard({ close: shift(10), due: shift(17), limit, available }, []);
    const prevDue = app.run(`billDates(addM(billKeyFor(today(), context().cards[0]), -1), context().cards[0]).due`);
    setCard({ close: shift(10), due: shift(17), limit, available }, [
      { id: 'pg', cardId: 'c1', date: shift(-5), desc: 'Pagamento recebido', category: 'Pagamento de fatura', amount: 150, kind: 'in', isPayment: true },
      { id: 'c', cardId: 'c1', date: shift(-2), desc: 'Compra', category: 'Compras', amount: 3599, kind: 'out' }
    ], [{ id: 'prev', due: prevDue, total: 4061.52 }]);
  };
  const open = () => plain(app.run(`(() => { const card = context().cards[0], B = cardBills(card); return { carry: B.carryInto(B.open), bal: B.balanceOf(B.open) }; })()`));
  // sem o dado do banco, o resto (3.911,52) passa para a fatura atual
  setup(null, null);
  assert.equal(Math.round(open().carry * 100) / 100, 3911.52);
  // o banco diz que estão em uso 3.599 (só a fatura atual): não sobrou nada da anterior
  setup(10000, 6401);
  assert.equal(open().carry, 0);
  assert.equal(open().bal, 3599);
  // em uso 4.000: no máximo 401 podem ter ficado da anterior
  setup(10000, 6000);
  assert.equal(Math.round(open().carry), 401);
  // marcada como paga: nada passa, qualquer que seja o dado do banco
  setup(null, null);
  app.run(`db.cardPrefs = { c1: { paid: [addM(billKeyFor(today(), context().cards[0]), -1)] } }`);
  assert.equal(open().carry, 0);
});

test('pagamento no dia do fechamento paga a fatura que fechou; pagamentos depois abatem a próxima', () => {
  setCard({ close: shift(10), due: shift(17), limit: null, available: null }, []);
  const card = () => 'context().cards[0]';
  const prevKey = app.run(`addM(billKeyFor(today(), ${card()}), -1)`);
  const pd = plain(app.run(`billDates(${JSON.stringify(prevKey)}, ${card()})`));
  setCard({ close: shift(10), due: shift(17), limit: null, available: null }, [
    { id: 'full', cardId: 'c1', date: pd.close, desc: 'Pagamento recebido', category: 'Pagamento de fatura', amount: 4061.52, kind: 'in', isPayment: true },
    { id: 'adv', cardId: 'c1', date: shift(-3), desc: 'Pagamento recebido', category: 'Pagamento de fatura', amount: 150, kind: 'in', isPayment: true },
    { id: 'c', cardId: 'c1', date: shift(-2), desc: 'Compra', category: 'Compras', amount: 3843.65, kind: 'out' }
  ], [{ id: 'prev', due: pd.due, total: 4061.52 }]);
  const r = plain(app.run(`(() => { const B = cardBills(${card()}); return { carry: B.carryInto(B.open), bal: B.balanceOf(B.open) }; })()`));
  assert.equal(Math.round(r.carry * 100) / 100, -150);   // pagou a anterior inteira no dia do fechamento + 150 adiantados
  assert.equal(Math.round(r.bal * 100) / 100, 3693.65);
});

test('fatura anterior marcada como paga: não sobra dívida dela, mas o pagamento adiantado abate a atual', () => {
  setCard({ close: shift(10), due: shift(17), limit: null, available: null }, []);
  const prevKey = app.run(`addM(billKeyFor(today(), context().cards[0]), -1)`);
  const pd = plain(app.run(`billDates(${JSON.stringify(prevKey)}, context().cards[0])`));
  setCard({ close: shift(10), due: shift(17), limit: null, available: null }, [
    { id: 'full', cardId: 'c1', date: pd.close, desc: 'Pagamento recebido', category: 'Pagamento de fatura', amount: 4061.52, kind: 'in', isPayment: true },
    { id: 'adv', cardId: 'c1', date: shift(-3), desc: 'Pagamento recebido', category: 'Pagamento de fatura', amount: 150, kind: 'in', isPayment: true },
    { id: 'c', cardId: 'c1', date: shift(-2), desc: 'Compra', category: 'Compras', amount: 3843.65, kind: 'out' }
  ], [{ id: 'prev', due: pd.due, total: 4061.52 }]);
  app.run(`db.cardPrefs = { c1: { paid: [${JSON.stringify(prevKey)}] } }`);
  const bal = app.run(`(() => { const B = cardBills(context().cards[0]); return B.balanceOf(B.open); })()`);
  assert.equal(Math.round(bal * 100) / 100, 3693.65);
});

test('parcela com centavos diferentes (45,51 → 45,48) é a mesma compra: não projeta a parcela de novo', () => {
  // relógio dos testes: 3/12/2026; fatura aberta vence em janeiro
  setCard({ close: '2027-01-02', due: '2027-01-09' }, [
    { id: 'a1', cardId: 'c1', date: '2026-11-03', desc: 'Loja Exemplo 1/4', category: 'Compras', amount: 45.51, kind: 'out', instN: 1, instT: 4, billMonth: '2026-12' },
    { id: 'a2', cardId: 'c1', date: '2026-12-04', desc: 'Loja Exemplo 2/4', category: 'Compras', amount: 45.48, kind: 'out', instN: 2, instT: 4 }
  ]);
  const r = plain(app.run(`(() => { const B = cardBills(context().cards[0]); return [B.totalOf('2027-01'), B.totalOf('2027-02'), B.totalOf('2027-03'), B.totalOf('2027-04')]; })()`));
  assert.deepEqual(r.map(v => Math.round(v * 100) / 100), [45.48, 45.48, 45.48, 0]);
});

test('compra parcelada estornada: as parcelas seguintes não são cobradas nem projetadas', () => {
  setCard({ close: '2027-01-02', due: '2027-01-09' }, [
    { id: 'm1', cardId: 'c1', date: '2026-11-04', desc: 'Loja Exemplo 1/2', category: 'Compras', amount: 39.53, kind: 'out', instN: 1, instT: 2, billMonth: '2026-12' },
    { id: 'est', cardId: 'c1', date: '2026-11-10', desc: 'Estorno de compra', category: 'Outros', amount: 39.53, kind: 'in', billMonth: '2026-12' },
    { id: 'm2', cardId: 'c1', date: '2026-12-04', desc: 'Loja Exemplo 2/2', category: 'Compras', amount: 39.52, kind: 'out', instN: 2, instT: 2 },
    // outra compra parcelada, sem estorno, continua normal
    { id: 'o2', cardId: 'c1', date: '2026-12-05', desc: 'Outra Loja 2/3', category: 'Compras', amount: 39.52, kind: 'out', instN: 2, instT: 3 }
  ]);
  const r = plain(app.run(`(() => { const B = cardBills(context().cards[0]); return { dez: B.totalOf('2026-12'), jan: B.totalOf('2027-01'), fev: B.totalOf('2027-02') }; })()`));
  assert.equal(Math.round(r.dez * 100) / 100, 0);       // 39,53 cobrados e estornados
  assert.equal(Math.round(r.jan * 100) / 100, 39.52);   // só a parcela da outra loja
  assert.equal(Math.round(r.fev * 100) / 100, 39.52);   // 3/3 da outra loja
  assert.equal(app.run(`allTx().find(t => t.id === 'm2').ignored`), true);
});

test('fatura já fechada não recebe parcela prevista: vale o que o banco lançou', () => {
  // relógio dos testes: 3/12/2026. Fatura de dezembro fechou em 2/12 (vence 9/12); aberta é a de janeiro.
  setCard({ close: '2026-12-02', due: '2026-12-09' }, [
    { id: 'x1', cardId: 'c1', date: '2026-10-05', desc: 'Loja Exemplo 1/3', category: 'Compras', amount: 80, kind: 'out', instN: 1, instT: 3, billMonth: '2026-11' }
    // a 2/3 não veio na fatura de dezembro (ex.: compra cancelada): não inventa
  ]);
  const r = plain(app.run(`(() => { const B = cardBills(context().cards[0]); return { open: B.open, dez: B.totalOf('2026-12'), jan: B.totalOf('2027-01') }; })()`));
  assert.equal(r.open, '2027-01');
  assert.equal(r.dez, 0);
  assert.equal(r.jan, 80);   // a 3/3 ainda é prevista na fatura aberta
});

test('próximas parcelas pelo valor total da compra (o banco põe o arredondamento na 1ª)', () => {
  // relógio dos testes: 3/12/2026; fatura aberta vence em janeiro
  setCard({ close: '2027-01-02', due: '2027-01-09' }, [
    { id: 'a1', cardId: 'c1', date: '2026-11-05', desc: 'Loja Exemplo 01/02', category: 'Compras', amount: 100.96, kind: 'out', instN: 1, instT: 2, instTotal: 201.91, billMonth: '2026-12' },
    { id: 'b1', cardId: 'c1', date: '2026-11-05', desc: 'Outra Loja 01/03', category: 'Compras', amount: 25.34, kind: 'out', instN: 1, instT: 3, instTotal: 76, billMonth: '2026-12' },
    // sem o total (dados antigos): repete a parcela conhecida
    { id: 'c1', cardId: 'c1', date: '2026-11-05', desc: 'Terceira Loja 01/02', category: 'Compras', amount: 32, kind: 'out', instN: 1, instT: 2, billMonth: '2026-12' },
    // total que não faz sentido (ex.: o banco mandou o valor da parcela): ignora
    { id: 'd1', cardId: 'c1', date: '2026-11-05', desc: 'Quarta Loja 01/02', category: 'Compras', amount: 50, kind: 'out', instN: 1, instT: 2, instTotal: 50, billMonth: '2026-12' }
  ]);
  const r = plain(app.run(`(() => { const B = cardBills(context().cards[0]); return { jan: B.totalOf('2027-01'), fev: B.totalOf('2027-02'), proj: B.projected('2027-01').map(p => p.value).sort((a, b) => a - b) }; })()`));
  assert.deepEqual(r.proj, [25.33, 32, 50, 100.95]);
  assert.equal(Math.round(r.jan * 100) / 100, 208.28);
  assert.equal(Math.round(r.fev * 100) / 100, 25.33);
  const by = plain(app.run(`commitments(context()).by`));
  assert.equal(Math.round(by['2027-01'].inst * 100) / 100, 208.28);
});

test('painel: explica por que a conta tem menos do que sobra da renda (faturas × gasto no cartão, saldo do começo do mês)', () => {
  // relógio dos testes: 3/12/2026, mês de 1 a 31/12
  setData([
    { id: 's', cardId: 'b1', acct: 'bank', catRaw: 'Salary', date: '2026-12-01', desc: 'SALARIO', category: 'Salário', amount: 5000, kind: 'in' },
    { id: 'p', cardId: 'b1', acct: 'bank', date: '2026-12-02', desc: 'PAGAMENTO FATURA CARTAO', category: 'Pagamento de fatura', amount: 3000, kind: 'out', isPayment: true },
    { id: 'm', cardId: 'c1', date: '2026-12-02', desc: 'Mercado', category: 'Mercado', amount: 500, kind: 'out' }
  ], { cards: [{ id: 'c1', name: 'Cartão', close: '2026-12-13', due: '2026-12-20', limit: 9000, available: 8500 }], banks: [{ id: 'b1', type: 'bank', name: 'Conta', balance: 1800 }] });
  app.run(`db.income = { auto: true, months: {} }; db.cardPrefs = {}; ui.month = curYM(); ui.card = 'all'`);
  const Bg = plain(app.run(`(() => { const c = context(), S = splitMonth(c, curYM()), I = incomeFor(curYM()); return cashBridge(c, S, I, realCash(c, S, I)); })()`));
  assert.equal(Bg.budget, 4500);          // 5.000 − 500
  assert.equal(Bg.bills, 3500);           // 3.000 pagos + 500 a vencer
  assert.equal(Bg.extra, 3000);           // faturas − gasto no cartão do mês
  assert.equal(Math.round(Bg.startBal), -200);
  assert.equal(Math.round(Bg.other), 0);
  const txt = app.run(`(() => { const c = context(), P = monthPace(c, curYM()); return heroFree(P, splitMonth(c, curYM()), incomeFor(curYM()), c); })()`).replace(/<[^>]+>/g, ' ');
  // tudo na conta, sem frase: renda − gastos − compras do mês passado nas faturas − saldo negativo do começo = sobra
  assert.match(txt, /Renda de \S+\s*R\$\s?5\.000,00[\s\S]*?Gastos de \S+\s*−R\$\s?500,00[\s\S]*?Compras de \S+ nas faturas de agora[\s\S]*?−R\$\s?3\.000,00[\s\S]*?começou com a conta negativa[\s\S]*?−R\$\s?200,00[\s\S]*?Sobra na conta\s*R\$\s?1\.300,00/);
  assert.doesNotMatch(txt, /Pela renda|Outros/);
  assert.equal((txt.match(/Sobra na conta\s*R\$/g) || []).length, 1);
});

test('painel: a caixinha "paga" da lista de faturas marca e desmarca a fatura', () => {
  setData([]);
  const ev = { target: { dataset: { action: 'markpaid', id: 'c1', key: '2026-12' }, classList: { contains: () => false }, type: 'checkbox' } };
  const render0 = app.run('render'); app.set('render', () => {});
  try {
    app.run('onChange')(ev);
    assert.deepEqual(plain(app.run('db.cardPrefs.c1.paid')), ['2026-12']);
    app.run('onChange')(ev);
    assert.deepEqual(plain(app.run('db.cardPrefs.c1.paid')), []);
  } finally { app.set('render', render0); }
});

// Sincronização com uma Pluggy falsa: respostas vazias ou incompletas não podem apagar nada.
async function syncWith(routes, prev){
  const keep = ['api', 'render'].map(n => [n, app.run(n)]);
  app.set('render', () => {}); assert.equal(app.run('canSync()'), false);
  app.set('api', async p => { for (const [re, fn] of routes) if (re.test(p)) return fn(p); throw new Error('rota não prevista: ' + p); });
  app.set('cfg', { itemIds: ['i1'] }); app.set('cloudEmpty', false);
  app.set('data', prev); app.set('db', app.run('loadDbDefaults()'));
  try { await app.run('sync()'); return { data: plain(app.run('data')), err: app.run('lastError') }; }
  finally { for (const [n, v] of keep) app.set(n, v); app.set('cfg', null); }
}
const prevSync = () => ({
  cards: [{ id: 'c1', name: 'Cartão', bank: 'Banco', itemId: 'i1' }], banks: [],
  tx: [{ id: 'old', cardId: 'c1', acct: 'card', date: day(5), desc: 'COMPRA', category: 'Outros', amount: 50, kind: 'out' }],
  bills: { c1: [{ id: 'b1', due: day(-5), total: 50 }] }, syncedAt: new Date(Date.now() - 3600e3).toISOString()
});
const pTx = (id, date) => ({ id, date: date + 'T12:00:00Z', description: 'COMPRA', amount: 50, type: 'DEBIT' });
const cardAcc = { id: 'c1', type: 'CREDIT', name: 'Cartão', creditData: {} };

test('sync: conexão que não devolve contas mantém cartão, transações e faturas', async () => {
  const { data, err } = await syncWith([[/^\/items\//, () => ({ connector: { name: 'Banco' } })], [/^\/accounts/, () => ({ results: [] })]], prevSync());
  assert.deepEqual(data.cards.map(c => c.id), ['c1']);
  assert.deepEqual(data.tx.map(t => t.id), ['old']);
  assert.equal(data.bills.c1.length, 1);
  assert.match(err, /Mantive os dados anteriores/);
});

test('sync: busca de transações interrompida no meio não apaga as que não vieram', async () => {
  const { data } = await syncWith([
    [/^\/items\//, () => ({})], [/^\/accounts/, () => ({ results: [cardAcc] })],
    [/^\/v2\/transactions/, () => ({ results: [pTx('novo', day(1))], next: '?after=X' })],
    [/^\/bills/, () => ({ results: [] })]
  ], prevSync());
  assert.deepEqual(data.tx.map(t => t.id).sort(), ['novo', 'old']);
});

test('sync: falha ao buscar faturas mantém as que já havia; busca completa ainda tira o que sumiu', async () => {
  const { data } = await syncWith([
    [/^\/items\//, () => ({})], [/^\/accounts/, () => ({ results: [cardAcc] })],
    [/^\/v2\/transactions/, () => ({ results: [pTx('novo', day(1))], next: null })],
    [/^\/bills/, () => { throw new Error('500'); }]
  ], prevSync());
  assert.equal(data.bills.c1.length, 1);
  assert.deepEqual(data.tx.map(t => t.id), ['novo']);
});

test('sync: nenhuma conta em nenhuma conexão não troca os dados por uma lista vazia', async () => {
  const prev = prevSync(); prev.cards[0].itemId = 'outro';
  const { data, err } = await syncWith([[/^\/items\//, () => ({})], [/^\/accounts/, () => ({ results: [] })]], prev);
  assert.deepEqual(data.tx.map(t => t.id), ['old']);
  assert.match(err, /dados salvos foram mantidos/);
});

test('Início abre com qualquer dia de início do mês e os dois nomes de período', () => {
  setData([{ id: 'a', cardId: 'c1', date: day(10), desc: 'Loja', category: 'Compras', amount: 100, kind: 'out', instN: 2, instT: 5 }]);
  for (const start of [1, 2, 3, 4, 5, 10, 15, 25, 28]) for (const name of ['start', 'end']) {
    app.run(`db.income.monthStart = ${start}; db.income.monthName = ${JSON.stringify(name)}; ui.month = curYM()`);
    assert.doesNotThrow(() => app.run('viewInicio(context())'), `início ${start}, nome ${name}`);
    assert.match(app.run('viewInicio(context())'), /Já comprometido em/, `início ${start}, nome ${name}`);
  }
  app.run('db.income.monthStart = 1; delete db.income.monthName; ui.month = curYM()');
});

test('valores digitados no formato brasileiro', () => {
  const num = app.run('num'), numIn = app.run('numIn');
  const casos = { '1.500': 1500, '1.234,56': 1234.56, 'R$ 99,90': 99.9, '99,9': 99.9, '12.5': 12.5, '1234.56': 1234.56, '1.500.000': 1500000, '150': 150, ' 2 500 ': 2500, '-1.500,00': -1500, '': 0, 'abc': 0 };
  for (const [txt, v] of Object.entries(casos)) assert.equal(num(txt), v, txt);
  for (const v of [1500, 1234.56, 99.9, 0.5, 1500000]) assert.equal(num(numIn(v)), v, String(v));
  assert.equal(numIn(1234.56), '1.234,56');
  assert.equal(numIn(1500), '1.500');
  assert.equal(numIn(0), '');
  // O navegador compila o pattern com a flag "v": tem de ser válido e aceitar/recusar o esperado.
  const re = new RegExp('^(?:' + app.run('MONEY_PAT') + ')$', 'v');
  for (const ok of ['1.500', '1.234,56', 'R$ 99,90', '12.5']) assert.ok(re.test(ok), ok);
  for (const bad of ['abc', 'R$', '1,5x']) assert.ok(!re.test(bad), bad);
});

test('estorno com nome de loja só cancela parcelado da mesma loja', () => {
  const base = [
    { id: 'p1', cardId: 'c1', date: day(40), desc: 'MAGAZINE EXEMPLO 1/10', category: 'Eletrônicos', amount: 99.9, kind: 'out', instN: 1, instT: 10 },
    { id: 'p2', cardId: 'c1', date: day(10), desc: 'MAGAZINE EXEMPLO 2/10', category: 'Eletrônicos', amount: 99.9, kind: 'out', instN: 2, instT: 10 },
    { id: 'v', cardId: 'c1', date: day(20), desc: 'LOJA ONLINE TESTE', category: 'Compras online', amount: 99.9, kind: 'out' }
  ];
  setData([...base, { id: 'e', cardId: 'c1', date: day(15), desc: 'ESTORNO LOJA ONLINE TESTE', category: 'Compras online', amount: 99.9, kind: 'in' }]);
  assert.equal(cls('p2')[0].instCancelled, undefined);
  assert.ok(!cls('p2')[0].ignored);
  setData([...base, { id: 'e', cardId: 'c1', date: day(15), desc: 'ESTORNO MAGAZINE EXEMPLO', category: 'Eletrônicos', amount: 99.9, kind: 'in' }]);
  assert.equal(cls('p2')[0].instCancelled, true);
});

test('troca de conta: dados guardados de outra conta não passam para a nova', async () => {
  const keep = ['checkAccess', 'render', 'user'].map(n => [n, app.run(n)]);
  app.set('render', () => {}); app.set('checkAccess', async () => false);
  try {
    setData([{ id: 'x', cardId: 'c1', date: day(1), desc: 'COMPRA', category: 'Outros', amount: 10, kind: 'out' }]);
    app.run(`store.set(K.cache, data); store.set(K.cfg, { itemIds: ['i1'] }); cfg = store.get(K.cfg); store.set(OWNER_KEY, 'conta-a')`);
    // mesma conta: nada é apagado
    app.set('user', { id: 'conta-a' }); await app.run('afterLogin()');
    assert.ok(app.run('data && cfg && store.get(K.cache)'));
    // outra conta: memória e aparelho limpos, e o aparelho passa a ser da nova conta
    app.set('user', { id: 'conta-b' }); await app.run('afterLogin()');
    assert.equal(app.run('data'), null);
    assert.equal(app.run('cfg'), null);
    assert.equal(app.run('store.get(K.cache, null)'), null);
    assert.equal(app.run('store.get(OWNER_KEY)'), 'conta-b');
  } finally { for (const [n, v] of keep) app.set(n, v); app.run('store.del(OWNER_KEY)'); }
});

// Totais das próximas faturas do cartão c1 (hoje = 03/12/2026 no relógio dos testes).
const nextBills = keys => plain(app.run(`(() => { const B = cardBills(context().cards[0]); return ${JSON.stringify(keys)}.map(k => Math.round(B.totalOf(k) * 100) / 100); })()`));
const parc = (id, billMonth, n, tot, amount, desc = 'LOJA EXEMPLO') => ({ id, cardId: 'c1', date: billMonth + '-01', desc, category: 'Compras', amount, kind: 'out', instN: n, instT: tot, billMonth });

test('duas compras parceladas iguais na mesma loja são projetadas as duas', () => {
  setCard({ close: '2026-12-20', due: '2026-12-28' }, [
    parc('a1', '2026-10', 1, 5, 100), parc('a2', '2026-11', 2, 5, 100), parc('a3', '2026-12', 3, 5, 100),
    parc('b1', '2026-11', 1, 5, 100), parc('b2', '2026-12', 2, 5, 100)
  ]);
  assert.deepEqual(nextBills(['2026-12', '2027-01', '2027-02', '2027-03', '2027-04']), [200, 200, 200, 100, 0]);
});

test('parcelas adiantadas na mesma fatura são de uma compra só, e não voltam nas próximas', () => {
  setCard({ close: '2026-12-20', due: '2026-12-28' }, [
    parc('a1', '2026-11', 1, 4, 100), parc('a2', '2026-12', 2, 4, 100), parc('a3', '2026-12', 3, 4, 100), parc('a4', '2026-12', 4, 4, 100)
  ]);
  assert.deepEqual(nextBills(['2026-12', '2027-01', '2027-02']), [300, 0, 0]);
});

test('parcelado dividido entre categorias ou ignorado continua inteiro nas próximas faturas', () => {
  const tx = () => [parc('a1', '2026-12', 1, 3, 200)];
  setCard({ close: '2026-12-20', due: '2026-12-28' }, tx());
  app.run(`db.overrides.a1 = { split: [{ category: 'Mercado', amount: 100 }, { category: 'Lazer', amount: 100 }] }`);
  assert.deepEqual(nextBills(['2026-12', '2027-01', '2027-02', '2027-03']), [200, 200, 200, 0]);
  setCard({ close: '2026-12-20', due: '2026-12-28' }, tx());
  app.run(`db.overrides.a1 = { ignored: true }`);
  assert.deepEqual(nextBills(['2026-12', '2027-01', '2027-02', '2027-03']), [200, 200, 200, 0]);
  assert.equal(app.run('installments(context()).length'), 0);   // fora da análise, como pedido
});

test('parcela da fatura aberta conta no mês financeiro do vencimento, como na fechada', () => {
  setCard({ close: '2026-12-28', due: '2027-01-05' }, [parc('a1', '2027-01', 2, 6, 100)]);
  app.run(`db.income = { monthStart: 10, months: {} }`);
  assert.equal(cls('a1')[0].cm, '2026-12');   // vence em 5/1, dentro de 10/12 a 9/1
  app.run(`db.income = { monthStart: 1, months: {} }`);
  assert.equal(cls('a1')[0].cm, '2027-01');
});

test('previsão da fatura aberta: parcelas não entram no ritmo diário', () => {
  setCard({ close: '2026-12-20', due: '2026-12-28' }, [
    parc('i', '2026-12', 3, 10, 1000), { id: 'v', cardId: 'c1', date: '2026-12-01', desc: 'PADARIA', category: 'Outros', amount: 130, kind: 'out' }
  ]);
  app.run(`ui.billCard = 'c1'; ui.billKey = '2026-12'`);
  const v = +(app.run('viewFaturas(context())').match(/deve fechar em torno de <b>R\$\s?([\d.]+)/) || [])[1].replace(/\./g, '');
  assert.ok(v > 1130 && v < 1400, String(v));
});

test('previsão do mês: conta fixa já paga não acelera o ritmo diário', () => {
  const tx = []; let n = 0;
  const bank = (date, desc, category, amount) => tx.push({ id: 'k' + n++, acct: 'bank', cardId: 'b', date, desc, category, amount, kind: 'out' });
  for (const m of ['2026-09', '2026-10', '2026-11']) { bank(m + '-02', 'PLANO EXEMPLO', 'Plano de saúde', 450); for (let d = 3; d < 28; d++) bank(`${m}-${d < 10 ? '0' + d : d}`, 'MERCADINHO', 'Mercado', 30); }
  bank('2026-12-02', 'MERCADINHO', 'Mercado', 30);
  // Dia 12 do mês financeiro, para o ritmo do mês atual entrar na conta.
  const proj = list => { setData(list, { cards: [], banks: [{ id: 'b', type: 'bank', name: 'Conta', balance: 1000 }] });
    app.run(`db.income = { monthStart: 22, months: {} }; ui.month = curYM()`); return app.run('monthPace(context(), curYM())'); };
  const open = proj(tx); assert.ok(open.day >= 10);
  const paid = proj([...tx, { id: 'pg', acct: 'bank', cardId: 'b', date: '2026-12-02', desc: 'PLANO EXEMPLO', category: 'Plano de saúde', amount: 450, kind: 'out' }]);
  assert.ok(Math.abs(open.projection - paid.projection) < 1, `${open.projection} x ${paid.projection}`);
});

test('duas abas: o que a outra aba gravou passa a valer nesta', () => {
  setData([]);
  app.run(`localStorage.setItem(K.budgets, JSON.stringify({ Mercado: 700 }))`);
  app.run('onStorage')({ key: 'cartoes.budgets', newValue: '{}' });
  assert.deepEqual(plain(app.run('db.budgets')), { Mercado: 700 });
  app.run('clearTimeout(storageTimer); store.del(K.budgets)');
});

test('valor quase zero não aparece como negativo', () => {
  assert.doesNotMatch(app.run('money(0.3 - 0.1 - 0.2)'), /-|−/);
  assert.match(app.run('money(-0.01)'), /0,01/);
});
