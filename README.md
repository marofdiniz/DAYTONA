# Daytona

App em um arquivo só (`index.html`) com dados no Firebase (projeto `daytona-d4af5`), publicado no Netlify
(`daytonacontrole`). Regras do banco em `regras/`. O passo a passo de instalação está em `PASSO-A-PASSO.md`.

## Relatórios por e-mail (`relatorios.mjs`)

GitHub Actions › "Relatórios por e-mail". Usa a conta de serviço do Firebase, como no Mille Miglia.

- **Dia 5, 8h**: relatório mensal do mês anterior.
- **Todo dia, 8h**: lembrete de contas que vencem nos próximos 3 dias ou já venceram (só envia se houver).

Para reenviar um mês: Run workflow, tipo "mensal", mês e ano.

## Testar conexão com o C6 (`c6-testar.mjs`)

Faz login no C6 e lê o extrato dos últimos 30 dias. Não gera boleto.

## Secrets (Settings › Secrets and variables › Actions)

| Secret | O que é |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | JSON da conta de serviço do Firebase `daytona-d4af5` (Configurações do projeto › Contas de serviço › Gerar nova chave privada) |
| `RESEND_API_KEY` | chave do Resend |
| `RELATORIO_PARA` | e-mail(s) de destino, separados por vírgula |
| `RELATORIO_DE` | opcional: remetente de um domínio verificado no Resend |
| `C6_PROD_DAYTONA_CLIENT_ID`, `C6_PROD_DAYTONA_CLIENT_SECRET` | credenciais de produção do C6 (Web Banking › Integrações via API) |
| `C6_PROD_DAYTONA_CERT`, `C6_PROD_DAYTONA_KEY` | conteúdo do .crt/.pem e do .key de produção |
| `C6_PROD_DAYTONA_PIX_CHAVE` | chave Pix aleatória da Daytona no C6 |
| `C6_DAYTONA_*` | mesmos nomes sem `PROD`: sandbox |

Enquanto os relatórios rodarem aqui, desligue as funções agendadas do site Netlify `daytonarelatorios`
para não chegar e-mail duplicado. A função `c6-extrato` continua lá, porque o app chama ela.
