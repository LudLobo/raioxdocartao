/* Raio · leitura de faturas no navegador da própria pessoa.
   Nada é enviado para fora: o PDF é lido aqui mesmo com o pdf.js. */
(function (g) {
  'use strict';
  const AMT = '(\\d{1,3}(?:\\.\\d{3})*,\\d{2})';
  const num = (s) => +String(s).replace(/\./g, '').replace(',', '.');
  const r2 = (v) => Math.round(v * 100) / 100;
  const MES3 = {jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12};
  const MESN = {janeiro: 1, fevereiro: 2, 'março': 3, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12};
  const p2 = (n) => String(n).padStart(2, '0');

  // ---------- texto com posição ----------
  async function lerPdf(file) {
    const doc = await g.pdfjsLib.getDocument({data: new Uint8Array(await file.arrayBuffer())}).promise;
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const pg = await doc.getPage(p), vp = pg.getViewport({scale: 1}), tc = await pg.getTextContent();
      pages.push({w: vp.width, h: vp.height, items: tc.items.filter((i) => i.str && i.str.trim()).map((i) => ({x: i.transform[4], y: i.transform[5], w: i.width, s: i.str}))});
    }
    return pages;
  }
  function linhas(items, x0 = -1e9, x1 = 1e9) {
    const m = new Map();
    for (const it of items) {
      if (it.x < x0 || it.x >= x1) continue;
      const k = Math.round(it.y / 3);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(it);
    }
    return [...m.entries()].sort((a, b) => b[0] - a[0]).map(([k, its]) => {
      its.sort((a, b) => a.x - b.x);
      let s = '', end = null;
      for (const it of its) { if (end != null) s += it.x - end > 12 ? '   ' : (it.x - end > 1.5 ? ' ' : ''); s += it.s; end = it.x + it.w; }
      return {y: k, its, s: s.trim()};
    });
  }
  const textoPaginas = (pages) => pages.map((p) => linhas(p.items).map((l) => l.s).join('\n'));
  const pega = (re, t) => { const m = t.match(re); return m ? m[1] : null; };
  const pegaNum = (re, t) => { const v = pega(re, t); return v == null ? null : num(v); };
  // valor na mesma altura, à direita de um rótulo (o PDF separa rótulo e número)
  function aoLado(pages, rotulo, valor) {
    const vre = new RegExp(valor);
    for (const p of pages) for (const it of p.items) {
      if (!rotulo.test(it.s)) continue;
      const viz = p.items.filter((o) => o !== it && Math.abs(o.y - it.y) < 3 && o.x > it.x).sort((a, b) => a.x - b.x);
      for (const o of viz) { const m = o.s.match(vre); if (m) return num(m[1]); }
    }
    return null;
  }

  // ---------- categorias (regras gerais, sem nomes de ninguém) ----------
  const REGRAS = [
    ['Tarifas e IOF', /\bIOF\b|CUSTO TRANS|ANUIDADE|TARIFA|MENSALIDADE DO CART|SEGURO FATURA|JUROS|MULTA|ENCARGOS/],
    ['Assinaturas e serviços digitais', /NETFLIX|SPOTIFY|DEEZER|GLOBOPLAY|PRODUTOS GLOBO|AMAZON PRIME|PRIME VIDEO|AMAZONPRIME|KINDLE|APPLE\.?COM|APPLECOMBILL|ICLOUD|GOOGLE ONE|GOOGLE STORAGE|YOUTUBE|YOUTUB|OPENAI|CHATGPT|CLAUDE|ANTHROPIC|HBO ?MAX|MAX\.COM|DISNEY|PARAMOUNT|STAR\+|CRUNCHYROLL|DAZN|MELIMAIS|MICROSOFT|XBOX|PLAYSTATION|STEAM|NINTENDO|ADOBE|CANVA|DROPBOX|NOTION|DUOLINGO|TINDER|LINKEDIN|UMBRELLA|DL\*GOOGLE|GOOGLE \*/],
    ['Investimentos e cripto', /BINANCE|MERCADO BITCOIN|MOONPAY|COINBASE|CRIPTO|CRYPTO|FOXBIT|NOVADAX/],
    ['Educação e cursos', /HOTMART|EDUZZ|KIWIFY|UDEMY|COURSERA|ALURA|ESCOLA|COLEGIO|FACULDADE|UNIVERSIDADE|CURSO|LIVRARIA|SARAIVA|AMAZON KINDLE/],
    ['Viagens', /LATAM|GOL LINHAS|GOLLINHAS|AZUL LINHAS|VOEAZUL|TAP AIR|AMERICAN AIR|UNITED AIR|DELTA AIR|AIR FRANCE|KLM|IBERIA|TURKISH|EMIRATES|COPA AIR|AVIANCA|HOTEIS|HOTEL|HOTELS|BOOKING|AIRBNB|DECOLAR|123MILHAS|MAXMILHAS|CVC|EXPEDIA|TRIVAGO|LOCALIZA|MOVIDA|UNIDAS|RENT ?A ?CAR|HERTZ|AVIS|ASSIST CARD|SEGURO VIAGEM|AEROPORTO|AIRPORT|DUTY ?FREE|DUFRY/],
    ['Clubes de milhas', /SMILES|LIVELO|LATAM PASS|ESFERA|TUDOAZUL/],
    ['Pets', /\bPET|PETZ|COBASI|PETLOVE|VETERIN|AGROPECUARIA|DOG|CAT\b/],
    ['Saúde e farmácia', /DROGA|FARMA|RAIA|PACHECO|PAGUE MENOS|PANVEL|NISSEI|SAO JOAO|CLINIC|HOSPITAL|LABORATORIO|ODONTO|DENTAL|OTICA|MEDIC|EXAME|UNIMED|HAPVIDA|AMIL/],
    ['Beleza e bem-estar', /\bSPA\b|BEAUTY|BELEZA|COSMET|SALAO|BARBEARIA|ESTETICA|BOTICARIO|NATURA|SEPHORA|LOCCITANE|DEPIL|MANICURE/],
    ['Seguros', /SEGURO|SEGUROS|PORTO SEGURO|ALLIANZ|MAPFRE|TOKIO MARINE|SULAMERICA/],
    ['Delivery', /^IFD\*|IFOOD|RAPPI|99FOOD|ZE DELIVERY|AIQFOME|JAMES DELIVERY/],
    ['Doces, cafés e sorvetes', /CHOCOLA|BOMBON|DOCES?\b|BOLO|PATISSERIE|CONFEITARIA|GELAT|SORVET|COOKIE|KOPENHAGEN|LINDT|CACAU SHOW|DONUT|MILKSHAKE|ACAI|FROZEN|NESPRESSO|STARBUCKS|CAFE|CAFETERIA|PADARIA|PANIFICADORA|\bPAES\b|BRIGADEIRO/],
    ['Mercado', /SUPERMERC|SUPERMARKET|MERCADO(?! ?LIVRE| ?PAGO| ?BITCOIN)|ATACAD|ASSAI|CARREFOUR|EXTRA |PAO DE ACUCAR|HORTIFRUTI|SACOLAO|EMPORIO|ACOUGUE|CASA DE CARNE|DIA BRASIL|OXXO|MINUTO PA/],
    ['Combustível e carro', /POSTO|COMBUST|SHELL|IPIRANGA|PETROBRAS|\bBR MANIA|AUTO ?POSTO|ESTACION|ESTAPAR|PARKING|SEM PARAR|CONECTCAR|VELOE|PEDAGIO|PNEU|AUTO PECAS|OFICINA|LAVA ?JATO|DETRAN|IPVA/],
    ['Transporte', /UBER|99 ?APP|99 ?TAXI|99POP|\bTAXI|CABIFY|INDRIVE|METRO|BILHETE UNICO|ONIBUS|BLABLACAR/],
    ['Lazer e eventos', /INGRESSO|TICKET|SYMPLA|EVENTIM|CINEMA|CINEMARK|KINOPLEX|CINEPOLIS|TEATRO|SHOW|PARQUE|MUSEU|BOLICHE|KART|BALADA|CLUBE/],
    ['Restaurantes e bares', /RESTAUR|\bBAR\b|BARES|PIZZ|BURGER|HAMBURG|LANCH|CHURRASC|SUSHI|TEMAKI|JAPONES|TRATTORIA|CANTINA|BISTRO|GASTRONOM|STEAK|OUTBACK|MADERO|COCO BAMBU|SPOLETO|SUBWAY|MC ?DONALDS|MCDONALD|BURGER KING|BK |KFC|HABIB|GIRAFFAS|CERVEJARIA|BOTEC|PUB\b|COZINHA|COMIDA|SABOR/],
    ['Moda e acessórios', /RENNER|RIACHUELO|\bC&A|CEA |ZARA|HERING|SHEIN|NETSHOES|CENTAURO|DECATHLON|NIKE|ADIDAS|PUMA|CROCS|AREZZO|SCHUTZ|LEVI|CALCAD|SAPAT|MODA|BOUTIQUE|RELOJ|RELOG|JOALH|OTICA|PANDORA|VIVARA|LINGERIE|JEANS|OUTLET/],
    ['Compras online', /AMAZON|MERCADO ?LIVRE|MERCADOLIVRE|MERCADO ?PAGO|ALI ?EXPRESS|SHOPEE|TEMU|MAGALU|MAGAZINE LUIZA|AMERICANAS|CASAS BAHIA|PONTO ?FRIO|KABUM|SUBMARINO|SHOPTIME|MP\*|PG \*|PAYPAL/],
    ['Casa e utilidades', /LEROY|TELHA ?NORTE|C&C|TOK ?STOK|ETNA|CAMICADO|MOBLY|MADEIRA|FERRAGEM|FERRAGISTA|MATERIAIS|CONSTRU|ELETRO|LAVANDERIA|PAPELARIA|FLORICULTURA|PRESENTES|UTILIDADES|DECOR|MOVEIS|COLCHAO|VIVO|CLARO|\bTIM\b|NET SERV|ENERGIA|SANEAMENTO|CONDOMINIO/],
  ];
  const ASSIN = [
    ['Netflix', /NETFLIX/], ['Spotify', /SPOTIFY/], ['Deezer', /DEEZER/], ['Globoplay', /GLOBOPLAY|PRODUTOS GLOBO/],
    ['Amazon Prime', /AMAZON PRIME|AMAZONPRIME|PRIME VIDEO/], ['Kindle Unlimited', /KINDLE UNL/], ['Apple', /APPLE\.?COM|APPLECOMBILL|ICLOUD/],
    ['Google One', /GOOGLE ONE|GOOGLE STORAGE/], ['YouTube Premium', /YOUTUB/], ['ChatGPT', /OPENAI|CHATGPT/], ['Claude', /CLAUDE|ANTHROPIC/],
    ['Max', /HBO ?MAX|MAX\.COM/], ['Disney+', /DISNEY/], ['Paramount+', /PARAMOUNT/], ['Crunchyroll', /CRUNCHYROLL/], ['DAZN', /DAZN/],
    ['Meli+', /MELIMAIS/], ['Microsoft 365', /MICROSOFT|MSFT/], ['Xbox Game Pass', /XBOX/], ['PlayStation Plus', /PLAYSTATION|SONY INTERACTIVE/],
    ['Adobe', /ADOBE/], ['Canva', /CANVA/], ['Dropbox', /DROPBOX/], ['Notion', /NOTION/], ['Duolingo', /DUOLINGO/], ['Tinder', /TINDER/],
    ['Clube Smiles', /SMILES CLUBE|CLUBE SMILES/], ['Clube Livelo', /CLUBE LIVELO/], ['Clube Latam Pass', /CLUBE LATAM/],
    ['Academia', /SMART ?FIT|BLUEFIT|BODYTECH|SELFIT|GYMPASS|WELLHUB|TOTALPASS/],
  ];
  function categoria(nome) {
    const u = nome.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    for (const [c, re] of REGRAS) if (re.test(u)) return c === 'Clubes de milhas' ? 'Assinaturas e serviços digitais' : c;
    return 'Outros';
  }
  function assinatura(nome) {
    const u = nome.toUpperCase();
    for (const [n, re] of ASSIN) if (re.test(u)) return n;
    return '';
  }
  const lanc = (dia, nome, valor, parcela, tipo) => [dia, nome.slice(0, 60), r2(valor), parcela || '', tipo,
    tipo === 'c' ? categoria(nome) : 'Outros', tipo === 'c' ? assinatura(nome) : ''];

  // ---------- Bradesco ----------
  function bradesco(pages, txt) {
    const total = pegaNum(new RegExp('Total da fatura em real\\s+' + AMT), txt);
    const v = txt.match(new RegExp('R\\$ ' + AMT + '\\s+(\\d{2})/(\\d{2})/(20\\d{2})'));
    const venc = v ? `${v[4]}-${v[3]}-${v[2]}` : null;
    const final = pega(/\d{4} XXXX XXXX (\d{4})/, txt);
    const l = [];
    for (const p of pages.slice(1)) {
      // o sinal de crédito ("-") às vezes fica um pouco mais baixo que o valor: junta na linha do valor
      const its = p.items.map((it) => {
        if (it.s.trim() !== '-') return it;
        const alvo = p.items.filter((o) => o !== it && o.x < it.x && it.x - (o.x + o.w) < 12 && Math.abs(o.y - it.y) < 4 && /\d,\d{2}$/.test(o.s)).sort((a, b) => Math.abs(a.y - it.y) - Math.abs(b.y - it.y))[0];
        return alvo ? {...it, y: alvo.y} : it;
      });
      for (const ln of linhas(its, 30, 352)) {
        const left = ln.its.filter((i) => i.x < 203).map((i) => i.s).join(' ').replace(/\s+/g, ' ').trim();
        const right = ln.its.filter((i) => i.x >= 203).map((i) => i.s).join(' ').replace(/\s+/g, ' ').trim();
        const m = (left + ' ' + right).trim().match(new RegExp('^(\\d{2})/(\\d{2})\\s+(.*?)\\s+' + AMT + '(\\s*-)?\\s*$'));
        if (!m || +m[2] > 12 || +m[1] > 31) continue;
        let desc = left.replace(/^\d{2}\/\d{2}\s+/, '');
        if (/^Total/i.test(desc)) continue;
        let parc = '';
        const ip = desc.match(/\s(\d{2})\/(\d{2})\s*$/);
        if (ip) { parc = `${+ip[1]}/${+ip[2]}`; desc = desc.slice(0, ip.index); }
        desc = desc.replace(/\s+(USD|EUR|GBP|CAD)\s.*$/, '').trim();
        const val = num(m[4]), neg = !!m[5], up = desc.toUpperCase();
        const tipo = /PAGTO|PAGAMENTO/.test(up) ? 'p' : neg ? 'e' : 'c';
        l.push(lanc(`${m[1]}/${m[2]}`, desc, val, parc, tipo));
      }
    }
    const rot = aoLado(pages, /^Juros m.ximo/, '([\\d,]+) ?% a\\.m');
    const resumo = {
      total_fatura: total, minimo: pegaNum(new RegExp('Pagamento m.nimo[^\\n]*\\n[^\\n]*R\\$ ' + AMT + '\\s*$', 'm'), txt),
      saldo_anterior: pegaNum(new RegExp('Saldo anterior\\.+\\s*R\\$\\s*' + AMT), txt),
      pagamentos: pegaNum(new RegExp('Cr.ditos/Pagamentos\\.+\\s*R\\$\\s*' + AMT), txt),
      juros_rotativo_am: rot, juros_parcelamento_am: aoLado(pages, /^Juros de parcelamento/, '([\\d,]+) ?% a\\.m'),
      encargos_minimo: aoLado(pages, /^Encargos pag\. m.nimo/, 'R\\$ ' + AMT),
      limite_total: pegaNum(new RegExp('(?:^|\\s)Compras\\s+R\\$ ' + AMT + '\\s+R\\$ [\\d.]+,\\d\\d'), txt),
      limite_usado: pegaNum(new RegExp('(?:^|\\s)Compras\\s+R\\$ [\\d.]+,\\d\\d\\s+R\\$ ' + AMT), txt),
      parcelas_futuras: pegaNum(new RegExp('Total para as pr.ximas faturas\\s+R\\$ ' + AMT), txt),
    };
    return {banco: 'Bradesco', final, vencimento: venc, total_compras: pegaNum(new RegExp('Compras/D.bitos\\.+\\s*R\\$\\s*' + AMT), txt), resumo, lancamentos: l};
  }

  // ---------- BTG Pactual ----------
  function btg(pages, txt) {
    const fm = txt.match(/fatura de (\S+) de (\d{4})/i);
    const vm = fm ? MESN[fm[1].toLowerCase()] : null, vy = fm ? +fm[2] : null;
    const vd = pega(/Vencimento: (\d{2})\/\d{2}/, txt);
    const venc = vm && vy && vd ? `${vy}-${p2(vm)}-${vd}` : null;
    const final = pega(/cart.o final (\d{4})/i, txt);
    const l = [];
    const re = new RegExp('^(\\d{2}) (Jan|Fev|Mar|Abr|Mai|Jun|Jul|Ago|Set|Out|Nov|Dez)\\s+(.*?)\\s+(-\\s*)?(R\\$|US\\$|[A-Z]{3})\\s*(-\\s*)?' + AMT + '$');
    for (const p of pages) {
      const half = p.w / 2;
      for (const [x0, x1] of [[0, half], [half, p.w]]) {
        let ultimo = null;
        for (const ln of linhas(p.items, x0, x1)) {
          const s = ln.s.replace(/\s+/g, ' ');
          const cv = s.match(new RegExp('Convers.o para Real\\s*-\\s*R\\$\\s*' + AMT));
          if (cv && ultimo) { ultimo[2] = num(cv[1]); l.push(ultimo); ultimo = null; continue; }
          const m = s.match(re);
          if (!m) continue;
          let desc = m[3].replace(/[\s-]+$/, ''), parc = '';
          const ip = desc.match(/\((\d+)\/(\d+)\)\s*$/);
          if (ip) { parc = `${+ip[1]}/${+ip[2]}`; desc = desc.slice(0, ip.index).trim(); }
          const neg = !!(m[4] || m[6]);
          const tipo = /Pagamento de fatura/i.test(desc) ? 'p' : neg ? 'e' : 'c';
          const r = lanc(`${m[1]}/${p2(MES3[m[2].toLowerCase()])}`, desc, num(m[7]), parc, tipo);
          if (m[5] !== 'R$') ultimo = r; else l.push(r);
        }
      }
    }
    const resumo = {
      total_fatura: pegaNum(new RegExp('Total a pagar\\s+R\\$ ' + AMT), txt), minimo: pegaNum(new RegExp('Pagamento m.nimo: R\\$ ' + AMT), txt),
      saldo_anterior: pegaNum(new RegExp('Total da fatura anterior\\s+R\\$ ' + AMT), txt),
      pagamentos: pegaNum(new RegExp('Total de pagamentos feitos pelo cliente\\s+-\\s?R\\$ ' + AMT), txt) ?? pegaNum(new RegExp('Pagamentos feitos pelo cliente\\s+-\\s?R\\$ ' + AMT), txt),
      juros_rotativo_am: pegaNum(/Cr.dito Rotativo: ([\d,]+)% a\.m/, txt), juros_parcelamento_am: pegaNum(/Parcelamento: ([\d,]+)% a\.m/, txt),
      encargos_minimo: null, limite_total: null, limite_usado: null,
      parcelas_futuras: pegaNum(new RegExp('Total de obriga..es futuras: R\\$ ' + AMT), txt),
    };
    return {banco: 'BTG Pactual', final, vencimento: venc, total_compras: pegaNum(new RegExp('Total de compras e despesas dessa fatura\\s+R\\$ ' + AMT), txt), resumo, lancamentos: l};
  }

  // ---------- CSV e OFX (qualquer banco) ----------
  function dataBR(s) {
    let m = String(s).match(/(\d{4})-(\d{2})-(\d{2})/); if (m) return {d: m[3], m: m[2], y: m[1]};
    m = String(s).match(/(\d{2})\/(\d{2})\/(\d{2,4})/); if (m) return {d: m[1], m: m[2], y: m[3].length === 2 ? '20' + m[3] : m[3]};
    m = String(s).match(/^(\d{4})(\d{2})(\d{2})/); if (m) return {d: m[3], m: m[2], y: m[1]};
    return null;
  }
  const valorTxt = (s) => { s = String(s).replace(/R\$|\s/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); return +s; };
  function montar(rows, banco) {
    // decide o sinal da compra: na maioria dos extratos de cartão, as compras são o sinal mais comum
    const pos = rows.filter((r) => r.v > 0).length, neg = rows.filter((r) => r.v < 0).length;
    const compraPositiva = pos >= neg;
    const l = [];
    let ult = null;
    for (const r of rows) {
      if (!r.v || !r.dt) continue;
      const compra = compraPositiva ? r.v > 0 : r.v < 0;
      const tipo = /PAGAMENTO|PAGTO|PAYMENT/i.test(r.nome) && !compra ? 'p' : compra ? 'c' : 'e';
      const ip = r.nome.match(/(?:\(|\s|-\s?)(\d{1,2})\s?(?:\/|de)\s?(\d{1,2})\)?\s*$/);
      const nome = (ip ? r.nome.slice(0, ip.index) : r.nome).replace(/[\s-]*(parcela|parc\.?)\s*$/i, '').trim();
      l.push(lanc(`${r.dt.d}/${r.dt.m}`, nome || 'Lançamento', Math.abs(r.v), ip ? `${+ip[1]}/${+ip[2]}` : '', tipo));
      if (!ult || `${r.dt.y}-${r.dt.m}-${r.dt.d}` > ult) ult = `${r.dt.y}-${r.dt.m}-${r.dt.d}`;
    }
    return {banco, final: null, vencimento: ult, total_compras: null, resumo: {}, lancamentos: l, sem_vencimento: true};
  }
  function csv(texto, nomeArq) {
    const ls = texto.replace(/^﻿/, '').split(/\r?\n/).filter((x) => x.trim());
    if (ls.length < 2) return null;
    const sep = (ls[0].match(/;/g) || []).length > (ls[0].match(/,/g) || []).length ? ';' : ls[0].includes('\t') ? '\t' : ',';
    const split = (line) => { const out = []; let cur = '', q = false; for (const ch of line) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); };
    const head = split(ls[0]).map((h) => h.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
    const iD = head.findIndex((h) => /^data|date/.test(h)), iN = head.findIndex((h) => /descri|estabelec|lancamento|historico|title|titulo|nome|memo/.test(h)),
      iV = head.findIndex((h) => /valor|amount|quantia|montante/.test(h) && !/dolar|usd|us\$/.test(h));
    if (iD < 0 || iN < 0 || iV < 0) return null;
    const rows = ls.slice(1).map(split).map((c) => ({dt: dataBR(c[iD]), nome: c[iN] || '', v: valorTxt(c[iV])}));
    return montar(rows, ((nomeArq || '').replace(/\.[^.]+$/, '').replace(/[_\-\d.]+/g, ' ').trim().split(/\s+/)[0] || 'Cartão').slice(0, 30));
  }
  function ofx(texto) {
    const tag = (b, t) => { const m = b.match(new RegExp('<' + t + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
    const blocos = texto.split(/<STMTTRN>/i).slice(1);
    if (!blocos.length) return null;
    const rows = blocos.map((b) => ({dt: dataBR(tag(b, 'DTPOSTED')), nome: tag(b, 'MEMO') || tag(b, 'NAME'), v: valorTxt(tag(b, 'TRNAMT').replace('.', ','))}));
    // em OFX de cartão, compra costuma vir negativa
    const r = montar(rows.map((x) => ({...x})), tag(texto, 'ORG') || 'Cartão');
    const fin = tag(texto, 'ACCTID').replace(/\D/g, '').slice(-4); if (fin) r.final = fin;
    return r;
  }

  // ---------- entrada ----------
  async function ler(file) {
    const nome = file.name || '';
    if (/\.ofx$|\.qfx$/i.test(nome)) return ofx(await file.text());
    if (/\.csv$|\.txt$/i.test(nome)) { const t = await file.text(); return /<STMTTRN>/i.test(t) ? ofx(t) : csv(t, nome); }
    const pages = await lerPdf(file);
    const paginas = textoPaginas(pages), txt = paginas.join('\n');
    if (txt.replace(/\s/g, '').length < 200) return {erro: 'vazio'};
    let r = null;
    if (/BTG Pactual/i.test(txt) && /fatura de \S+ de \d{4}/i.test(txt)) r = btg(pages, txt);
    else if (/Bradesco/i.test(txt) && /XXXX XXXX \d{4}/.test(txt)) r = bradesco(pages, txt);
    return r ? r : {erro: 'banco', paginas};
  }

  const L = {ler, lerPdf, linhas, textoPaginas, bradesco, btg, csv, ofx, categoria, assinatura, num};
  g.Leitor = L;
  if (typeof module !== 'undefined') module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
