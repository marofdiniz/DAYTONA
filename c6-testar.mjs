// Testa a conexão com o C6 da Daytona: login (mTLS + token), escopos e extrato dos últimos 30 dias.
// Não gera boleto e nunca mostra token nem chaves.
// Secrets: C6_DAYTONA_* (sandbox) e C6_PROD_DAYTONA_* (produção):
//   CLIENT_ID, CLIENT_SECRET, CERT (.crt/.pem), KEY (.key) e, opcional, PIX_CHAVE.
const amb = (process.env.C6_AMBIENTE || "sandbox").toLowerCase().startsWith("prod") ? "producao" : "sandbox";
const pre = amb === "producao" ? "C6_PROD_DAYTONA_" : "C6_DAYTONA_";
for (const k of ["CLIENT_ID", "CLIENT_SECRET", "CERT", "KEY"]) {
  if (!process.env[pre + k]) { console.error(`Falta o secret ${pre + k}.`); process.exit(1); }
  process.env["C6_" + k] = process.env[pre + k];
}
if (process.env.C6_CLIENT_ID_TESTE?.trim()) { process.env.C6_CLIENT_ID = process.env.C6_CLIENT_ID_TESTE.trim(); console.log("Usando o Client ID informado no teste."); }
if (process.env.C6_CLIENT_SECRET_TESTE?.trim()) { process.env.C6_CLIENT_SECRET = process.env.C6_CLIENT_SECRET_TESTE.trim(); console.log("Usando o Client Secret informado no teste."); }
const { token, get, host } = await import("./lib/c6.mjs");
console.log(`Ambiente: ${amb} (${host()})`);
const mascara = (v) => { v = String(v).trim(); return `${v.length} caracteres, começa com "${v.slice(0, 4)}"`; };
console.log("Client ID:", mascara(process.env.C6_CLIENT_ID), "| Client secret:", String(process.env.C6_CLIENT_SECRET).trim().length, "caracteres");
let t;
try { t = await token(); }
catch (e) { console.error(e.message, "Resposta do C6:", JSON.stringify(e.detalhe)); process.exit(1); }
console.log("Login OK. Escopos:", t.scope || "(nenhum informado)");
const iso = (d) => d.toISOString().slice(0, 10);
const fim = new Date(Date.now() - 3 * 3600e3), ini = new Date(fim - 29 * 864e5);
const e = await get(`/v1/statement/?start_date=${iso(ini)}&end_date=${iso(fim)}`);
console.log(`Extrato ${iso(ini)} a ${iso(fim)}: HTTP ${e.status}, ${e.json?.entries?.length ?? 0} movimentações.`);
const s = await get("/v1/statement/balance");
console.log(`Saldo: HTTP ${s.status}${s.status === 200 ? "" : " (o sandbox costuma responder 501)"}`);
if (e.status !== 200) process.exit(1);
