// Cliente da API do C6 Bank (mTLS + OAuth2 client_credentials).
// Variáveis no Netlify: C6_CLIENT_ID, C6_CLIENT_SECRET, C6_CERT (.crt), C6_KEY (.key),
// C6_CONTA_DAYTONA (agência/conta/CNPJ da Daytona) e, opcional, C6_AMBIENTE=producao.
import https from "node:https";

const env = (k, def = "") => {
  try { if (typeof Netlify !== "undefined") return Netlify.env.get(k) ?? def; } catch {}
  return process.env[k] ?? def;
};

export const C6_HOSTS = {
  sandbox: "baas-api-sandbox.c6bank.info",
  producao: "baas-api.c6bank.info",
};
export const ambiente = () => (env("C6_AMBIENTE", "sandbox").toLowerCase().startsWith("prod") ? "producao" : "sandbox");
export const host = () => C6_HOSTS[ambiente()];

// Recompõe um PEM que tenha perdido as quebras de linha ao ser colado.
export function pem(txt) {
  if (!txt) return "";
  let s = String(txt).replace(/\\n/g, "\n").replace(/\r/g, "").trim();
  const blocos = s.match(/-----BEGIN [^-]+-----[\s\S]*?-----END [^-]+-----/g) || [];
  return blocos.map(b => {
    const m = b.match(/^(-----BEGIN [^-]+-----)([\s\S]*?)(-----END [^-]+-----)$/);
    const corpo = m[2].replace(/\s+/g, "");
    return `${m[1]}\n${corpo.match(/.{1,64}/g).join("\n")}\n${m[3]}`;
  }).join("\n") + "\n";
}

export function conta() {
  const t = env("C6_CONTA_DAYTONA");
  const so = (x) => (x || "").replace(/\D/g, "");
  const ag = t.match(/ag[^0-9]*([0-9]+)/i)?.[1] || "";
  const cc = t.match(/conta[^0-9]*([0-9][0-9.\-]*)/i)?.[1] || "";
  const cnpj = t.match(/cnpj[^0-9]*([0-9./\-]+)/i)?.[1] || "";
  return { agencia: so(ag), conta: so(cc), cnpj: so(cnpj) };
}

let agente = null;
function agent() {
  if (agente) return agente;
  const cert = pem(env("C6_CERT")), key = pem(env("C6_KEY"));
  if (!cert || !key) throw new Error("Faltam as variáveis C6_CERT e C6_KEY.");
  agente = new https.Agent({ cert, key, keepAlive: true });
  return agente;
}

export function request(method, path, { headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = https.request({ host: host(), path, method, agent: agent(), headers, timeout: 20000 }, (res) => {
      let data = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        let json = null;
        try { json = JSON.parse(data); } catch {}
        resolve({ status: res.statusCode, json, text: data });
      });
    });
    req.on("timeout", () => req.destroy(new Error("Tempo esgotado falando com o C6.")));
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

let tokenCache = null;
export async function token() {
  if (tokenCache && tokenCache.expira > Date.now()) return tokenCache;
  const id = env("C6_CLIENT_ID"), secret = env("C6_CLIENT_SECRET");
  if (!id || !secret) throw new Error("Faltam as variáveis C6_CLIENT_ID e C6_CLIENT_SECRET.");
  const body = new URLSearchParams({ client_id: id.trim(), client_secret: secret.trim(), grant_type: "client_credentials" }).toString();
  const r = await request("POST", "/v1/auth/", {
    headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(body) },
    body,
  });
  if (r.status !== 200 || !r.json?.access_token) {
    const e = new Error(`Login no C6 falhou (HTTP ${r.status}).`);
    e.detalhe = r.json || r.text?.slice(0, 500);
    throw e;
  }
  tokenCache = {
    access_token: r.json.access_token,
    scope: r.json.scope || "",
    expires_in: r.json.expires_in,
    expira: Date.now() + (Number(r.json.expires_in || 300) - 30) * 1000,
  };
  return tokenCache;
}

export async function get(path, extraHeaders = {}) {
  const t = await token();
  return request("GET", path, { headers: { Authorization: `Bearer ${t.access_token}`, Accept: "application/json", ...extraHeaders } });
}
