// Relatórios por e-mail – Daytona (roda no GitHub Actions, como no Mille Miglia).
//   TIPO=mensal    dia 5: fechamento do mês anterior (ou MES/ANO)
//   TIPO=lembrete  todo dia: contas vencidas ou vencendo nos próximos dias (só envia se houver)
// Secrets: FIREBASE_SERVICE_ACCOUNT, RESEND_API_KEY, RELATORIO_PARA, (opcional) RELATORIO_DE
// DRY_RUN=1 só mostra no log, sem enviar.
import { carregarDados, calcular, hojeSP, enviarEmail, env } from "./lib/daytona.mjs";
import { htmlRelatorioMensal, htmlLembrete } from "./lib/templates.mjs";

const tipo = env("TIPO", "mensal");
const dry = env("DRY_RUN") === "1";
const hoje = hojeSP();
const dados = await carregarDados();
console.log(`Dados: ${dados.imoveis.length} imóveis, ${dados.lancamentos.length} lançamentos, ${dados.saldos.length} saldos.`);

let email;
if (tipo === "lembrete") {
  const dias = Number(env("LEMBRETE_DIAS", "3")) || 3;
  email = htmlLembrete(calcular(dados, { ano: hoje.getFullYear(), mes: hoje.getMonth() + 1 }, hoje), dias);
} else {
  let mes = Number(env("MES")) || 0, ano = Number(env("ANO")) || 0;
  if (!mes) { mes = hoje.getMonth(); ano = ano || hoje.getFullYear(); if (mes === 0) { mes = 12; ano = Number(env("ANO")) || ano - 1; } }
  if (!ano) ano = hoje.getFullYear();
  email = htmlRelatorioMensal(calcular(dados, { ano, mes }, hoje));
}

if (email.vazio) { console.log("Nada a lembrar hoje."); process.exit(0); }
console.log("Assunto:", email.assunto);
if (dry) { console.log("Só simulação: não enviei. Tamanho do HTML:", email.html.length); process.exit(0); }
const r = await enviarEmail(email);
console.log(`Enviado via ${r.via} para`, r.destino.join(", "));
