// Núcleo compartilhado dos relatórios Daytona:
// leitura do Firestore (REST), cálculos (mesma lógica do app) e envio de email.

const FIREBASE_PROJECT = "daytona-d4af5";
// Chave web pública do Firebase (a mesma que já está no index.html do app).
const FIREBASE_WEB_KEY = "AIzaSyCENVvrfy9G25h80pAXvWcn2_lXY1AJRS8";

export const COL_IM = "daytona_imoveis";
export const COL_LA = "daytona_lancamentos";
export const COL_SA = "daytona_saldos";

export const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const MESES_LONGOS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const APP_URL = "https://daytonacontrole.netlify.app";

const env = (k, def = "") => {
  try { if (typeof Netlify !== "undefined") return Netlify.env.get(k) ?? def; } catch {}
  return process.env[k] ?? def;
};

export const formatBRL = (v) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0);
export const esc = (s) => s == null ? "" : String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// "Hoje" no fuso de São Paulo (as funções rodam em UTC)
export function hojeSP(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(date).map(x => [x.type, x.value]));
  return new Date(Number(p.year), Number(p.month) - 1, Number(p.day));
}

// ---------- Firestore REST ----------
function decode(v) {
  if (v == null) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decode);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decode(x)]));
  return null;
}

// Login do usuário dos relatórios (Authentication → Email/senha).
// Variáveis no Netlify: RELATORIO_EMAIL e RELATORIO_SENHA.
let tokenCache = null;
async function tokenFirebase() {
  if (tokenCache && tokenCache.expira > Date.now()) return tokenCache.token;
  const email = env("RELATORIO_EMAIL") || env("relatorio_email"), password = env("RELATORIO_SENHA") || env("relatorio_senha");
  if (!email || !password) throw new Error("Falta o secret FIREBASE_SERVICE_ACCOUNT (ou RELATORIO_EMAIL e RELATORIO_SENHA).");
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_WEB_KEY}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Login do relatório no Firebase falhou: ${j.error?.message || r.status}`);
  tokenCache = { token: j.idToken, expira: Date.now() + (Number(j.expiresIn) - 120) * 1000 };
  return j.idToken;
}

// No GitHub Actions: conta de serviço do Firebase (secret FIREBASE_SERVICE_ACCOUNT), igual ao Mille Miglia.
// Assim o robô não depende das regras do banco nem de usuário e senha.
let dbAdmin = null;
// Aceita o JSON mesmo com texto sobrando antes/depois (colagem). Se não achar, explica sem mostrar a chave.
function lerContaServico(txt) {
  const t = String(txt || "").trim();
  const i = t.indexOf("{"), f = t.lastIndexOf("}");
  if (i >= 0 && f > i) { try { const j = JSON.parse(t.slice(i, f + 1)); if (j.private_key && j.client_email) return j; } catch {} }
  // Colado sem as chaves { } do começo e do fim
  if (!t.startsWith("{")) { try { const j = JSON.parse("{" + t.replace(/^[{\s]+|[}\s,]+$/g, "") + "}"); if (j.private_key && j.client_email) return j; } catch (e) { console.log("Tentei completar com { }:", e.message); } }
  // Copiado da tabela do visualizador de JSON do navegador: "nome<TAB>valor" por linha (o 1º às vezes sem o nome "type")
  try {
    const j = {};
    for (const l of t.split(/\r?\n/).filter(x => x.trim())) {
      const m = l.match(/^\s*([A-Za-z0-9_]*)\s*\t\s*(".*")\s*,?\s*$/) || l.match(/^\s*()(".*")\s*,?\s*$/);
      if (!m) throw 0;
      j[m[1] || "type"] = JSON.parse(m[2]);
    }
    if (j.private_key && j.client_email) { console.log("Secret copiado em formato de tabela; montei o JSON."); return j; }
  } catch {}
  // Colado só com os valores, um por linha (sem os nomes dos campos), na ordem do arquivo do Google
  try {
    const v = t.split(/\r?\n/).map(l => l.trim().replace(/,$/, "")).filter(Boolean).map(l => JSON.parse(l));
    const k = ["type", "project_id", "private_key_id", "private_key", "client_email", "client_id", "auth_uri", "token_uri", "auth_provider_x509_cert_url", "client_x509_cert_url", "universe_domain"];
    if (v[0] === "service_account" && v.length >= 10) {
      const j = Object.fromEntries(k.map((n, i) => [n, v[i]]));
      if (String(j.private_key).includes("BEGIN PRIVATE KEY") && /@.*gserviceaccount\.com$/.test(j.client_email)) { console.log("Secret colado só com os valores; montei o JSON."); return j; }
    }
  } catch {}
  const linhas = t.split(/\r?\n/);
  // Formato de cada linha, com letras e números trocados por x (não mostra a chave)
  linhas.forEach((l, n) => console.log(`linha ${n + 1} (${l.length}): ${l.slice(0, 40).replace(/[A-Za-z0-9]/g, "x")}${l.length > 40 ? "…" + l.slice(-6).replace(/[A-Za-z0-9]/g, "x") : ""}`));
  throw new Error(`O secret FIREBASE_SERVICE_ACCOUNT não é o arquivo .json da conta de serviço. ` +
    `Ele tem ${t.length} caracteres em ${linhas.length} linha(s); o arquivo certo tem ~2300 caracteres, começa com { e tem ` +
    `"private_key" (${t.includes("private_key") ? "achei" : "não achei"}) e "client_email" (${t.includes("client_email") ? "achei" : "não achei"}). ` +
    `Primeira linha com ${linhas[0].length} caracteres, começa com ${JSON.stringify(linhas[0].slice(0, 1))}.`);
}
function adminDb() {
  return dbAdmin ||= criarAdminDb();
}
async function criarAdminDb() {
  const { initializeApp, cert } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const app = initializeApp({ credential: cert(lerContaServico(env("FIREBASE_SERVICE_ACCOUNT"))) });
  return getFirestore(app);
}
function normalizar(v) {
  if (v && typeof v.toDate === "function") return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(normalizar);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, normalizar(x)]));
  return v;
}

async function lerColecao(nome) {
  if (env("FIREBASE_SERVICE_ACCOUNT")) {
    const snap = await (await adminDb()).collection(nome).get();
    return snap.docs.map(d => ({ ...normalizar(d.data()), id: d.id }));
  }
  const token = await tokenFirebase();
  const docs = [];
  let pageToken = "";
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT}/databases/(default)/documents/${nome}?pageSize=300&key=${FIREBASE_WEB_KEY}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`Firestore ${nome}: ${r.status} ${await r.text()}`);
    const j = await r.json();
    for (const d of j.documents || []) {
      const obj = Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, decode(v)]));
      obj.id = d.name.split("/").pop();
      docs.push(obj);
    }
    pageToken = j.nextPageToken || "";
  } while (pageToken);
  return docs;
}

export async function carregarDados() {
  const [imoveis, lancamentos, saldos] = await Promise.all([lerColecao(COL_IM), lerColecao(COL_LA), lerColecao(COL_SA)]);
  lancamentos.forEach(l => { l.ano = Number(l.ano); l.mes = Number(l.mes); l.dia = Number(l.dia) || 5; l.valor = Number(l.valor) || 0; });
  saldos.forEach(s => { s.ano = Number(s.ano); s.mes = Number(s.mes); });
  return { imoveis, lancamentos, saldos };
}

// ---------- Cálculos (espelham getDados() do app) ----------
const soma = (arr) => arr.reduce((s, l) => s + Number(l.valor || 0), 0);
const doTipo = (arr, t) => arr.filter(l => l.tipo === t);

function alugadoAteOk(im, ano, mes) {
  if (!im || !im.alugado_ate) return true;
  const [aa, am] = String(im.alugado_ate).split("-").map(Number);
  if (!aa) return true;
  return ano < aa || (ano === aa && mes <= am);
}

/**
 * @param dados  {imoveis, lancamentos, saldos}
 * @param ref    {ano, mes} mês de referência do relatório
 * @param hoje   Date (meia-noite local SP)
 */
export function calcular(dados, ref, hoje) {
  const { lancamentos: lan, saldos } = dados;
  // imóveis com nome repetido no banco viram um só (os lançamentos são ligados pelo nome)
  const imoveis = [...new Map(dados.imoveis.map(i => [i.nome, i])).values()];
  const { ano, mes } = ref;
  let mesAnt = mes - 1, anoAnt = ano;
  if (mesAnt === 0) { mesAnt = 12; anoAnt--; }

  const imPorNome = Object.fromEntries(imoveis.map(i => [i.nome, i]));
  const valida = (l) => l.tipo !== "receita" || alugadoAteOk(imPorNome[l.imovel], l.ano, l.mes);
  const lanV = lan.filter(valida);

  const doMes = (a, m) => lanV.filter(l => l.ano === a && l.mes === m);
  const totais = (arr) => {
    const receitas = soma(doTipo(arr, "receita"));
    const despesas = soma(doTipo(arr, "despesa"));
    const investimentos = soma(doTipo(arr, "investimento"));
    return { receitas, despesas, investimentos, resultado: receitas - despesas - investimentos };
  };

  const mesRef = totais(doMes(ano, mes));
  const mesAnterior = totais(doMes(anoAnt, mesAnt));
  const anoAcum = totais(lanV.filter(l => l.ano === ano && l.mes <= mes));
  const variacao = (a, b) => b > 0 ? (a - b) / b * 100 : null;

  // Por imóvel
  const porImovel = imoveis.map(im => {
    const li = lanV.filter(l => l.imovel === im.nome);
    const liTodos = lan.filter(l => l.imovel === im.nome);
    const m = totais(li.filter(l => l.ano === ano && l.mes === mes));
    const a = totais(li.filter(l => l.ano === ano && l.mes <= mes));
    const t = totais(li);
    const obraPaga = soma(liTodos.filter(l => l.eh_obra && l.status === "pago"));
    const obraPendente = soma(liTodos.filter(l => l.eh_obra && l.status === "pendente"));
    let alugadoAgora = im.status === "alugado" && alugadoAteOk(im, ano, mes);
    return { ...im, mes: m, ano: a, total: t, obraPaga, obraPendente, alugadoAgora,
      yieldPercent: t.investimentos > 0 ? t.receitas / t.investimentos * 100 : null };
  });

  // Maiores despesas do mês
  const maioresDespesas = doMes(ano, mes).filter(l => l.tipo !== "receita")
    .sort((a, b) => b.valor - a.valor).slice(0, 8);

  // Despesas do mês por categoria
  const catMap = {};
  doMes(ano, mes).filter(l => l.tipo === "despesa").forEach(l => { catMap[l.categoria] = (catMap[l.categoria] || 0) + l.valor; });
  const porCategoria = Object.entries(catMap).map(([categoria, valor]) => ({ categoria, valor })).sort((a, b) => b.valor - a.valor);

  // Vencimentos
  const vencimentos = lan.filter(l => l.status === "pendente" && l.tipo !== "receita").map(l => {
    const data = new Date(l.ano, l.mes - 1, l.dia || 5);
    return { ...l, data, dias: Math.round((data - hoje) / 86400000) };
  }).sort((a, b) => a.dias - b.dias);
  const vencidos = vencimentos.filter(v => v.dias < 0);
  const proximos30 = vencimentos.filter(v => v.dias >= 0 && v.dias <= 30);

  // Projeção 3 meses a partir do mês de hoje
  const projecao = [];
  for (let i = 0; i < 3; i++) {
    let pm = hoje.getMonth() + 1 + i, pa = hoje.getFullYear();
    while (pm > 12) { pm -= 12; pa++; }
    const p = lan.filter(l => l.ano === pa && l.mes === pm && l.status === "pendente");
    const despesas = soma(doTipo(p, "despesa")), investimentos = soma(doTipo(p, "investimento"));
    projecao.push({ ano: pa, mes: pm, despesas, investimentos, total: despesas + investimentos });
  }

  // Alertas
  const alertas = [];
  porImovel.forEach(im => {
    if (im.alugadoAgora && !lan.some(l => l.imovel === im.nome && l.tipo === "receita" && l.ano === ano && l.mes === mes)) {
      alertas.push(`Aluguel de ${im.nome} não foi lançado em ${MESES[mes - 1]}/${ano}.`);
    }
    const orc = Number(im.orcamento_obra) || 0;
    if (orc > 0 && im.obraPaga > orc) alertas.push(`Obra de ${im.nome} passou do orçamento (${formatBRL(im.obraPaga)} de ${formatBRL(orc)}).`);
  });
  if (vencidos.length) alertas.push(`${vencidos.length} conta(s) vencida(s) somando ${formatBRL(soma(vencidos))}.`);

  // Saldos
  const saldosOrd = [...saldos].sort((a, b) => (a.ano - b.ano) || (a.mes - b.mes));
  const saldoRef = [...saldosOrd].reverse().find(s => s.ano < ano || (s.ano === ano && s.mes <= mes)) || null;
  const idx = saldoRef ? saldosOrd.indexOf(saldoRef) : -1;
  const saldoAnt = idx > 0 ? saldosOrd[idx - 1] : null;
  const totSaldo = (s) => s ? (Number(s.conta_corrente) || 0) + (Number(s.conta_investimento) || 0) : 0;

  // Evolução (últimos 6 meses até o mês de referência)
  const evolucao = [];
  for (let i = 5; i >= 0; i--) {
    let em = mes - i, ea = ano;
    while (em < 1) { em += 12; ea--; }
    evolucao.push({ ano: ea, mes: em, ...totais(doMes(ea, em)) });
  }

  return {
    ref, mesAnt, anoAnt, hoje,
    mesRef, mesAnterior, anoAcum,
    varReceita: variacao(mesRef.receitas, mesAnterior.receitas),
    varDespesa: variacao(mesRef.despesas, mesAnterior.despesas),
    varInvest: variacao(mesRef.investimentos, mesAnterior.investimentos),
    porImovel, maioresDespesas, porCategoria,
    vencidos, proximos30, projecao, alertas,
    saldoRef, saldoAnt, saldoTotal: totSaldo(saldoRef), saldoVar: saldoRef && saldoAnt ? totSaldo(saldoRef) - totSaldo(saldoAnt) : null,
    evolucao,
  };
}

// ---------- Email ----------
export async function enviarEmail({ assunto, html, para }) {
  const apiKey = env("RESEND_API_KEY");
  // Aceita e-mails separados por vírgula, ponto e vírgula, espaço ou quebra de linha (e ignora aspas/nomes).
  const destino = [...new Set(String(para || env("RELATORIO_PARA") || env("EMAIL_DESTINO") || "").match(/[^\s,;:<>"'()]+@[^\s,;:<>"'()]+\.[^\s,;:<>"'()]+/g) || [])];
  if (!destino.length) throw new Error("Falta o secret RELATORIO_PARA.");
  // Se houver Gmail configurado (GMAIL_USUARIO + GMAIL_SENHA_APP), envia por ele; senão, pelo Resend.
  const gUser = env("GMAIL_USUARIO").trim(), gSenha = env("GMAIL_SENHA_APP").replace(/\s+/g, "");
  if (gUser && gSenha) {
    const { default: nodemailer } = await import("nodemailer");
    const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: gUser, pass: gSenha } });
    const info = await t.sendMail({ from: `Daytona <${gUser}>`, to: destino.join(", "), subject: assunto, html });
    return { destino, via: "Gmail", resposta: { id: info.messageId } };
  }
  const remetente = env("RELATORIO_DE") || env("EMAIL_REMETENTE", "Daytona <onboarding@resend.dev>");
  if (!apiKey) throw new Error("Falta o secret RESEND_API_KEY (ou GMAIL_USUARIO e GMAIL_SENHA_APP).");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: remetente, to: destino, subject: assunto, html }),
  });
  const body = await r.text();
  if (!r.ok) throw new Error(`Resend ${r.status}: ${body}`);
  return { destino, via: "Resend", resposta: JSON.parse(body || "{}") };
}

export { env };
