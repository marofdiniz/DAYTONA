// Templates de email (HTML com tabelas e estilos inline, compatível com Gmail/Outlook/iPhone)
import { formatBRL, esc, MESES, MESES_LONGOS, APP_URL } from "./daytona.mjs";

const C = {
  navy: "#142544", navy2: "#1e3a5f", gold: "#b8845c", goldLight: "#d4af37",
  bg: "#eef2f6", card: "#fdfdfa", border: "#c9d6e3", muted: "#5b7a99", text: "#1f2937",
  green: "#2e7d32", red: "#c62828", orange: "#ea580c",
};
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
const SANS = "Manrope, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const dataBR = (d) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

function variacaoHTML(v, inversa = false) {
  if (v == null || !isFinite(v)) return `<span style="color:${C.muted}">sem base no mês anterior</span>`;
  const sobe = v >= 0;
  const bom = inversa ? !sobe : sobe;
  return `<span style="color:${bom ? C.green : C.red};font-weight:700">${sobe ? "▲" : "▼"} ${Math.abs(v).toFixed(0)}%</span> <span style="color:${C.muted}">vs mês anterior</span>`;
}

function layout({ preheader, titulo, subtitulo, corpo }) {
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${esc(titulo)}</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Manrope:wght@400;600;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${C.bg};font-family:${SANS};color:${C.text}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px">
  <tr><td style="background:${C.navy};background-image:linear-gradient(135deg,${C.navy},${C.navy2});border-radius:14px 14px 0 0;padding:28px 28px 22px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="vertical-align:middle">
        <div style="font-family:${SERIF};font-size:30px;font-weight:700;color:#fff;letter-spacing:.5px">Daytona</div>
        <div style="font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:${C.goldLight};margin-top:2px">Gestão de Investimentos</div>
      </td>
      <td align="right" style="vertical-align:middle;font-size:28px;color:${C.goldLight}">◆</td>
    </tr></table>
    <div style="height:1px;background:${C.goldLight};opacity:.45;margin:18px 0 16px"></div>
    <div style="font-family:${SERIF};font-size:24px;font-weight:700;color:#fff">${esc(titulo)}</div>
    <div style="font-size:13px;color:#c9d6e3;margin-top:4px">${esc(subtitulo)}</div>
  </td></tr>
  <tr><td style="background:${C.card};border:1px solid ${C.border};border-top:0;border-radius:0 0 14px 14px;padding:24px 22px">
    ${corpo}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:26px"><tr><td align="center">
      <a href="${APP_URL}" style="display:inline-block;background:${C.navy2};color:#fff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 26px;border-radius:8px">Abrir o Daytona →</a>
    </td></tr></table>
  </td></tr>
  <tr><td align="center" style="padding:16px 8px;font-size:11px;color:${C.muted}">
    Relatório automático do Daytona · enviado em ${dataBR(new Date())}
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

const secao = (titulo, conteudo, extra = "") => `
<div style="margin-top:26px">
  <div style="font-family:${SERIF};font-size:21px;font-weight:700;color:${C.navy};border-bottom:2px solid ${C.goldLight};padding-bottom:6px;margin-bottom:12px">${esc(titulo)}${extra}</div>
  ${conteudo}
</div>`;

function kpi(rotulo, valor, cor, sub) {
  return `<td width="50%" style="padding:5px;vertical-align:top">
    <div style="background:#fff;border:1px solid ${C.border};border-left:4px solid ${cor};border-radius:10px;padding:12px 14px">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${C.muted};font-weight:700">${rotulo}</div>
      <div style="font-size:20px;font-weight:800;color:${cor};margin-top:4px;white-space:nowrap">${valor}</div>
      ${sub ? `<div style="font-size:11px;margin-top:4px">${sub}</div>` : ""}
    </div></td>`;
}

const th = (t, align = "left") => `<th align="${align}" style="font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:${C.muted};padding:7px 6px;border-bottom:1px solid ${C.border}">${t}</th>`;
const td = (t, align = "left", extra = "") => `<td align="${align}" style="font-size:13px;padding:8px 6px;border-bottom:1px solid #e6edf4;${extra}">${t}</td>`;
const tabela = (cab, linhas) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>${cab}</tr>${linhas}</table>`;
const corValor = (v) => v > 0 ? C.green : v < 0 ? C.red : C.text;

function badgeVenc(dias) {
  if (dias < 0) return `<span style="background:#fee2e2;color:#991b1b;border:1px solid #fca5a5;border-radius:999px;padding:2px 8px;font-size:10px;font-weight:700">VENCIDO ${-dias}d</span>`;
  if (dias === 0) return `<span style="background:#fed7aa;color:#9a3412;border:1px solid #fdba74;border-radius:999px;padding:2px 8px;font-size:10px;font-weight:700">HOJE</span>`;
  if (dias <= 7) return `<span style="background:#fed7aa;color:#9a3412;border:1px solid #fdba74;border-radius:999px;padding:2px 8px;font-size:10px;font-weight:700">em ${dias}d</span>`;
  return `<span style="background:#fef3c7;color:#854d0e;border:1px solid #fde68a;border-radius:999px;padding:2px 8px;font-size:10px;font-weight:700">em ${dias}d</span>`;
}

function tabelaVencimentos(lista) {
  return tabela(th("Vencimento") + th("Imóvel / categoria") + th("Valor", "right"),
    lista.map(v => `<tr>${td(`${dataBR(v.data)}<br>${badgeVenc(v.dias)}`, "left", "white-space:nowrap")}${td(`<b>${esc(v.imovel)}</b><br><span style="color:${C.muted};font-size:12px">${esc(v.categoria)}${v.obs ? " · " + esc(v.obs) : ""}</span>`)}${td(formatBRL(v.valor), "right", "font-weight:700;white-space:nowrap")}</tr>`).join(""));
}

function barrasEvolucao(evolucao) {
  const max = Math.max(1, ...evolucao.map(e => Math.max(e.receitas, e.despesas + e.investimentos)));
  const barra = (v, cor) => `<div style="height:8px;border-radius:4px;background:${cor};width:${Math.max(v > 0 ? 2 : 0, v / max * 100).toFixed(1)}%"></div>`;
  return tabela(th("Mês") + th("Receitas / Saídas") + th("Resultado", "right"),
    evolucao.map(e => `<tr>${td(`${MESES[e.mes - 1]}/${String(e.ano).slice(2)}`, "left", "white-space:nowrap;font-weight:700")}
      ${td(`${barra(e.receitas, C.green)}<div style="height:3px"></div>${barra(e.despesas + e.investimentos, C.navy2)}`, "left", "width:60%")}
      ${td(formatBRL(e.resultado), "right", `white-space:nowrap;font-weight:700;color:${corValor(e.resultado)}`)}</tr>`).join("")) +
    `<div style="font-size:11px;color:${C.muted};margin-top:6px"><span style="color:${C.green}">■</span> Receitas &nbsp; <span style="color:${C.navy2}">■</span> Despesas + investimentos</div>`;
}

// ========== RELATÓRIO MENSAL ==========
export function htmlRelatorioMensal(c) {
  const { ano, mes } = c.ref;
  const nomeMes = `${MESES_LONGOS[mes - 1]} de ${ano}`;
  const r = c.mesRef;

  let corpo = `<p style="font-size:14px;line-height:1.6;margin:0 0 6px">Olá! Aqui está o fechamento de <b>${nomeMes}</b> do Daytona.</p>`;

  if (c.alertas.length) {
    corpo += `<div style="background:#fff7ed;border:1px solid #fdba74;border-radius:10px;padding:12px 14px;margin-top:14px">
      <div style="font-weight:800;color:#9a3412;font-size:13px;margin-bottom:4px">⚠️ Pontos de atenção</div>
      ${c.alertas.map(a => `<div style="font-size:13px;color:#7c2d12;margin-top:3px">• ${esc(a)}</div>`).join("")}</div>`;
  }

  corpo += secao(`Resumo de ${MESES_LONGOS[mes - 1]}`, `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      ${kpi("Receitas", formatBRL(r.receitas), C.green, variacaoHTML(c.varReceita))}
      ${kpi("Despesas", formatBRL(r.despesas), C.red, variacaoHTML(c.varDespesa, true))}
    </tr><tr>
      ${kpi("Investimentos", formatBRL(r.investimentos), C.navy2, variacaoHTML(c.varInvest, true))}
      ${kpi("Resultado do mês", formatBRL(r.resultado), corValor(r.resultado), `<span style="color:${C.muted}">receitas − despesas − investimentos</span>`)}
    </tr></table>`);

  corpo += secao(`Acumulado ${ano} (jan–${MESES[mes - 1].toLowerCase()})`, tabela("",
    `<tr>${td("Receitas")}${td(formatBRL(c.anoAcum.receitas), "right", `color:${C.green};font-weight:700`)}</tr>
     <tr>${td("Despesas")}${td(formatBRL(c.anoAcum.despesas), "right", `color:${C.red};font-weight:700`)}</tr>
     <tr>${td("Investimentos")}${td(formatBRL(c.anoAcum.investimentos), "right", `color:${C.navy2};font-weight:700`)}</tr>
     <tr>${td("<b>Resultado</b>")}${td(formatBRL(c.anoAcum.resultado), "right", `color:${corValor(c.anoAcum.resultado)};font-weight:800;font-size:15px`)}</tr>`));

  if (c.saldoRef) {
    const s = c.saldoRef;
    corpo += secao(`Saldos em conta (${MESES[s.mes - 1]}/${s.ano})`, `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        ${kpi("Conta corrente", formatBRL(s.conta_corrente), C.navy2)}
        ${kpi("Investimentos", formatBRL(s.conta_investimento), C.gold)}
      </tr></table>
      <div style="font-size:13px;margin-top:8px">Total: <b>${formatBRL(c.saldoTotal)}</b>${c.saldoVar != null ? ` <span style="color:${corValor(c.saldoVar)};font-weight:700">(${c.saldoVar >= 0 ? "+" : ""}${formatBRL(c.saldoVar)} vs saldo anterior)</span>` : ""}</div>`);
  }

  const imComMov = c.porImovel.filter(im => im.mes.receitas || im.mes.despesas || im.mes.investimentos);
  corpo += secao("Por imóvel no mês", imComMov.length ? tabela(th("Imóvel") + th("Entradas", "right") + th("Saídas", "right") + th("Resultado", "right"),
    imComMov.map(im => `<tr>${td(`<b>${esc(im.nome)}</b>${im.alugadoAgora ? ` <span style="font-size:10px;color:${C.green};font-weight:700">ALUGADO</span>` : ""}${im.em_obra ? ` <span style="font-size:10px;color:${C.orange};font-weight:700">OBRA</span>` : ""}`)}
      ${td(formatBRL(im.mes.receitas), "right", `color:${C.green};white-space:nowrap`)}
      ${td(formatBRL(im.mes.despesas + im.mes.investimentos), "right", `color:${C.red};white-space:nowrap`)}
      ${td(formatBRL(im.mes.resultado), "right", `font-weight:700;white-space:nowrap;color:${corValor(im.mes.resultado)}`)}</tr>`).join(""))
    : `<p style="font-size:13px;color:${C.muted}">Nenhum lançamento no mês.</p>`);

  if (c.porCategoria.length) {
    const tot = c.porCategoria.reduce((s, x) => s + x.valor, 0);
    corpo += secao("Despesas por categoria", tabela(th("Categoria") + th("%", "right") + th("Valor", "right"),
      c.porCategoria.slice(0, 10).map(x => `<tr>${td(esc(x.categoria))}${td(`${(x.valor / tot * 100).toFixed(0)}%`, "right", `color:${C.muted}`)}${td(formatBRL(x.valor), "right", "white-space:nowrap;font-weight:600")}</tr>`).join("")));
  }

  const obras = c.porImovel.filter(im => im.em_obra || im.obraPendente > 0);
  if (obras.length) {
    corpo += secao("Obras", obras.map(im => {
      const orc = Number(im.orcamento_obra) || 0;
      const pct = orc > 0 ? Math.min(100, im.obraPaga / orc * 100) : 0;
      const cor = pct >= 100 ? C.red : pct >= 75 ? C.orange : C.navy2;
      return `<div style="background:#fff;border:1px solid ${C.border};border-radius:10px;padding:12px 14px;margin-bottom:8px">
        <div style="font-weight:800;color:${C.navy}">${esc(im.nome)}</div>
        <div style="font-size:13px;margin-top:6px">Gasto: <b>${formatBRL(im.obraPaga)}</b>${orc ? ` de ${formatBRL(orc)}` : ""}${im.obraPendente ? ` · <span style="color:${C.orange}">a pagar ${formatBRL(im.obraPendente)}</span>` : ""}</div>
        ${orc ? `<div style="background:#e3edf7;border-radius:4px;height:8px;margin-top:8px"><div style="background:${cor};height:8px;border-radius:4px;width:${pct.toFixed(0)}%"></div></div>
        <div style="font-size:11px;color:${C.muted};text-align:right;margin-top:3px">${pct.toFixed(0)}% do orçamento</div>` : ""}
      </div>`;
    }).join(""));
  }

  if (c.maioresDespesas.length) {
    corpo += secao("Maiores saídas do mês", tabela(th("Imóvel / categoria") + th("Status") + th("Valor", "right"),
      c.maioresDespesas.map(l => `<tr>${td(`<b>${esc(l.imovel)}</b><br><span style="color:${C.muted};font-size:12px">${esc(l.categoria)}</span>`)}
        ${td(l.status === "pago" ? `<span style="color:${C.green};font-weight:700;font-size:12px">pago</span>` : `<span style="color:${C.orange};font-weight:700;font-size:12px">pendente</span>`)}
        ${td(formatBRL(l.valor), "right", "white-space:nowrap;font-weight:700")}</tr>`).join("")));
  }

  corpo += secao("Evolução — últimos 6 meses", barrasEvolucao(c.evolucao));

  const venc = [...c.vencidos, ...c.proximos30];
  corpo += secao("Contas a pagar (vencidas + próximos 30 dias)", venc.length
    ? tabelaVencimentos(venc) + `<div style="font-size:13px;text-align:right;margin-top:8px">Total: <b>${formatBRL(venc.reduce((s, v) => s + v.valor, 0))}</b></div>`
    : `<p style="font-size:13px;color:${C.green};font-weight:700">Nada pendente nos próximos 30 dias. ✅</p>`);

  corpo += secao("Projeção de saídas (pendentes)", tabela(th("Mês") + th("Despesas", "right") + th("Investimentos", "right") + th("Total", "right"),
    c.projecao.map(p => `<tr>${td(`${MESES[p.mes - 1]}/${p.ano}`, "left", "font-weight:700")}${td(formatBRL(p.despesas), "right")}${td(formatBRL(p.investimentos), "right")}${td(formatBRL(p.total), "right", "font-weight:700")}</tr>`).join("")));

  return {
    assunto: `Daytona · Relatório de ${MESES_LONGOS[mes - 1]}/${ano} · resultado ${formatBRL(r.resultado)}`,
    html: layout({ preheader: `Receitas ${formatBRL(r.receitas)} · Despesas ${formatBRL(r.despesas)} · Resultado ${formatBRL(r.resultado)}`, titulo: `Relatório mensal · ${nomeMes}`, subtitulo: "Fechamento do mês, saldos, obras e contas a pagar", corpo }),
  };
}

// ========== LEMBRETE DE VENCIMENTOS ==========
export function htmlLembrete(c, diasAntecedencia = 3) {
  const vencidos = c.vencidos;
  const proximos = c.proximos30.filter(v => v.dias <= diasAntecedencia);
  const lista = [...vencidos, ...proximos];
  const total = lista.reduce((s, v) => s + v.valor, 0);
  const hojeQtd = proximos.filter(v => v.dias === 0).length;

  let corpo = `<p style="font-size:14px;line-height:1.6;margin:0">Bom dia! Você tem <b>${lista.length} conta(s)</b> para olhar no Daytona, somando <b>${formatBRL(total)}</b>.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px"><tr>
    ${kpi("Vencidas", String(vencidos.length), vencidos.length ? C.red : C.green, vencidos.length ? formatBRL(vencidos.reduce((s, v) => s + v.valor, 0)) : "")}
    ${kpi(`Vencem em até ${diasAntecedencia} dias`, String(proximos.length), proximos.length ? C.orange : C.green, proximos.length ? formatBRL(proximos.reduce((s, v) => s + v.valor, 0)) : "")}
  </tr></table>`;
  corpo += secao("Contas", tabelaVencimentos(lista));
  corpo += `<p style="font-size:12px;color:${C.muted};margin-top:12px">Depois de pagar, marque como <b>pago</b> no app para o lembrete parar de aparecer.</p>`;

  const partes = [];
  if (vencidos.length) partes.push(`${vencidos.length} vencida(s)`);
  if (hojeQtd) partes.push(`${hojeQtd} vence(m) hoje`);
  if (proximos.length - hojeQtd > 0) partes.push(`${proximos.length - hojeQtd} nos próximos dias`);
  return {
    vazio: lista.length === 0,
    assunto: `Daytona · Contas a pagar: ${partes.join(", ")} (${formatBRL(total)})`,
    html: layout({ preheader: `${lista.length} conta(s) · ${formatBRL(total)}`, titulo: "Lembrete de vencimentos", subtitulo: `${dataBR(c.hoje)} · contas pendentes`, corpo }),
  };
}
