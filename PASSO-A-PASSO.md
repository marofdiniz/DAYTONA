# Daytona no Firebase próprio: passo a passo

Projeto novo: **daytona-d4af5**. Leva uns 15 minutos. Faça na ordem.

## 1. Banco de dados (Firestore)
Firebase → **Firestore Database** → *Criar banco de dados* → local **southamerica-east1 (São Paulo)** → modo **produção**.
(Hoje o banco ainda não existe nesse projeto.)

## 2. Login (Authentication)
1. **Authentication** → *Começar*.
2. Aba **Método de login**: ative **Google** e também **E-mail/senha**.
3. Aba **Usuários** → *Adicionar usuário*:
   - email: `relatorios@daytona-d4af5.firebaseapp.com`
   - senha: crie uma senha forte e guarde (vai no Netlify, passo 7)
   Esse usuário é só para os relatórios por email lerem os dados.
4. Aba **Configurações** → **Domínios autorizados** → *Adicionar domínio*: `daytonacontrole.netlify.app`

## 3. Regras do Firestore
**Firestore Database** → aba **Regras** → apague tudo, cole o texto abaixo e clique em **Publicar**.
Depois disso, para dar acesso a outras pessoas, use a tela **Acessos** do app. Não precisa mais mexer nas regras.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function logado() {
      return request.auth != null && request.auth.token.email_verified == true;
    }
    function meuEmail() {
      return request.auth.token.email.lower();
    }
    // Administradoras fixas (as mesmas do app). As demais pessoas são cadastradas na tela Acessos.
    function dona() {
      return logado() && meuEmail() in ['marofdiniz@gmail.com'];
    }
    function cadastrada() {
      return logado() && exists(/databases/$(database)/documents/daytona_acessos/$(meuEmail()));
    }
    function admin() {
      return dona() || (cadastrada() && get(/databases/$(database)/documents/daytona_acessos/$(meuEmail())).data.papel == 'admin');
    }
    function temAcesso() {
      return dona() || cadastrada();
    }
    // Usuário dos relatórios por email (só leitura)
    function roboRelatorios() {
      return request.auth != null && request.auth.token.email == 'relatorios@daytona-d4af5.firebaseapp.com';
    }

    // Lista de quem pode entrar: todos com acesso leem, só administradoras mudam
    match /daytona_acessos/{email} {
      allow read: if temAcesso();
      allow write: if admin();
    }
    // Dados do Daytona
    match /{colecao}/{documento=**} {
      allow read, write: if colecao != 'daytona_acessos' && temAcesso();
      allow read: if colecao != 'daytona_acessos' && roboRelatorios();
    }
  }
}
```

## 4. Regras do Storage (anexos)
**Storage** → aba **Regras** → cole o texto abaixo e clique em **Publicar**. Se o Firebase pedir permissão para o Storage consultar o Firestore, aceite. É assim que ele lê a lista da tela Acessos.
Projetos novos do Firebase só têm Storage no plano **Blaze**. Ao criar o Storage, escolha a região **us-east1**, porque a cota gratuita do Storage só vale para algumas regiões nos EUA. Com isso o custo esperado é zero. Crie também um alerta de orçamento (ex.: R$ 10) no faturamento. Se preferir não ativar, o app funciona normalmente e só os anexos ficam sem funcionar.

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    function temAcesso() {
      return request.auth != null
        && request.auth.token.email_verified == true
        && (request.auth.token.email.lower() in ['marofdiniz@gmail.com']
            || firestore.exists(/databases/(default)/documents/daytona_acessos/$(request.auth.token.email.lower())));
    }
    match /{arquivo=**} {
      allow read, delete: if temAcesso();
      allow write: if temAcesso() && request.resource.size < 10 * 1024 * 1024;
    }
  }
}
```

## 5. Publicar o app novo
Netlify → site **daytonacontrole** → *Deploys* → arraste o arquivo `daytona-app.zip` (ou a pasta descompactada).

## 6. Copiar os dados da Mille Miglia
1. O Firebase da Mille Miglia precisa estar liberando a leitura (é o mesmo problema que está derrubando os apps agora).
2. Abra **daytonacontrole.netlify.app/migrar.html** → *Entrar com Google* → *Copiar dados*.
3. Depois abra o app, entre com Google e confira o Fechamento.

Se o Firebase da Mille Miglia não voltar, dá para seguir sem ele: no app novo, use **Importar planilha** com o `Fechamento_Daytona.xlsx`. Entra tudo o que está na planilha, mas os anexos e o que foi lançado só no app ficam de fora.

## 7. Relatórios por email
1. Netlify → site **daytonarelatorios** → *Environment variables* → crie:
   - `RELATORIO_EMAIL` = `relatorios@daytona-d4af5.firebaseapp.com`
   - `RELATORIO_SENHA` = a senha do passo 2
2. *Deploys* → arraste o `daytona-relatorios.zip` novo.
3. Abra daytonarelatorios.netlify.app e clique em "Enviar agora" para testar.
