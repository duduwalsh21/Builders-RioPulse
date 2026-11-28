# GitHub e Vercel

Repositório: [duduwalsh21/Builders-RioPulse](https://github.com/duduwalsh21/Builders-RioPulse). A branch de produção é `main`.

## Configuração já versionada

- Node 22 em `.nvmrc` e `package.json`.
- `vercel.json`: preset Next.js, instalação com `npm ci` e build com `npm run build`.
- `docs/github-actions-ci.yml`: modelo de CI com testes, lint, build e tipos, sem segredos nem banco real; ativação abaixo.
- `.gitignore` e `.vercelignore`: credenciais, banco local, dados brutos e arquivos temporários fora do envio.

O aplicativo precisa de um servidor Node.js e PostgreSQL. Não use exportação estática nem GitHub Pages. Python e os arquivos de `data/` servem somente à preparação e avaliação local.

## 1. Preparar o banco remoto

O projeto Rio Pulse já possui um [ambiente Supabase configurado](SUPABASE.md). Nesta máquina, use `npm run supabase` para verificar a base e `npm run supabase -- dev --port 3001` para abrir a aplicação com essa conexão. As instruções abaixo servem para provisionar outro ambiente.

Crie um projeto PostgreSQL no Supabase e copie a conexão do **pooler em modo Transaction**, porta **6543**. O cliente já usa `prepare: false` e no máximo três conexões por instância. O banco local em `localhost` não pode ser acessado pela Vercel.

Em um terminal local, na raiz deste projeto, prepare os dados conforme o README e selecione a conexão remota. Em Bash, a leitura abaixo evita salvar a senha no histórico ou mostrá-la na tela:

```bash
npm ci
npm run dados:preparar -- ../builders-day-rio/mobilidade
read -rsp 'DATABASE_URL do banco remoto: ' DATABASE_URL
export DATABASE_URL
npm run db:migrate
npm run db:seed
npm run db:atualizar
npm run db:size
unset DATABASE_URL
```

Execute cada comando somente se o anterior terminar com sucesso. A variável exportada tem prioridade sobre `.env.local`. Ao encerrar, `unset` devolve os scripts à configuração local. Use um banco dedicado à demonstração; a operação permite reiniciar o replay.

As migrations incluem as proteções das tabelas. Use a conexão administrativa do servidor; não coloque a URL de conexão no navegador. A carga e as migrations não fazem parte do build da Vercel, para que cada deploy não altere o banco automaticamente.

## 2. Importar o GitHub na Vercel

1. Entre em [Vercel → New Project](https://vercel.com/new) com sua conta.
2. Conecte o GitHub e importe **Builders-RioPulse** do proprietário **duduwalsh21**. Autorize o acesso da integração a esse repositório se ele não aparecer.
3. Use a raiz `./`, preset **Next.js**, Node **22.x** e branch de produção **main**. Instalação e build já vêm de `vercel.json`; mantenha o diretório de saída padrão do framework.
4. Cadastre as variáveis abaixo antes do primeiro deploy.
5. Faça o deploy e confira os logs do build.

## 3. Variáveis de ambiente

Cadastre em **Project Settings → Environment Variables**. Os nomes e valores padrão estão em `.env.example`; os valores reais ficam exclusivamente na Vercel e nos arquivos locais ignorados pelo Git.

| Variável | Production |
| --- | --- |
| `DATABASE_URL` | Obrigatória: pooler do PostgreSQL remoto já preparado. |
| `OPERATOR_TOKEN` | Obrigatória para controlar o relógio, investigar e publicar. Use uma senha aleatória própria deste ambiente. |
| `DEMO_LOCAL` | `false`; o modo sem senha é ignorado em produção. |
| `LLM_FREE_TIER_CONFIRMED` | `false` para começar em modo manual. |
| `DETECTOR_CONFIANCA_MIN` | `0.65`. |

Para gerar uma senha local sem substituir uma existente, execute `npm run operador:configurar` e consulte `OPERATOR_TOKEN` em `.env.local` pelo editor. Se desejar uma senha diferente para produção, gere outra com `openssl rand -hex 24` no seu terminal e salve-a na Vercel.

IA é opcional. Para habilitá-la, configure `LLM_PROVIDER`, `LLM_MODEL` e a chave do provedor (`GROQ_API_KEY` ou `GOOGLE_GENERATIVE_AI_API_KEY`). A reserva usa `LLM_FALLBACK_PROVIDER` e `LLM_FALLBACK_MODEL`. Confirme a cota da conta antes de definir `LLM_FREE_TIER_CONFIRMED=true`. Mantenha os limites de `.env.example`.

Nenhum desses segredos deve ter prefixo `NEXT_PUBLIC_`. O build importa os módulos de banco e exige uma `DATABASE_URL` definida, mas não precisa consultar o banco nem ter chave de IA. A CI usa uma URL fictícia somente para compilar; ela não serve para o deploy.

Configure **Preview com outro banco e outro `OPERATOR_TOKEN`**, aplicando as mesmas migrations e carga. Preview também executa em modo de produção e altera o banco. Caso só vá preparar Production agora, deixe os previews sem credenciais até disponibilizar esse segundo banco; eles não terão uma demonstração funcional. Development pode continuar usando o PostgreSQL local.

Após alterar variáveis na Vercel, faça um novo deploy para que entrem em vigor.

### Build falhou com `DATABASE_URL não definida`

Esse erro durante `Collecting page data` significa que o build não recebeu a variável de conexão. O Next importa as rotas de API nessa etapa, e o cliente PostgreSQL verifica sua configuração. Os avisos de dependências do `npm ci` não são a causa desse erro.

No projeto **Builders-RioPulse**, abra **Settings → Environment Variables** e adicione `DATABASE_URL` em **Production**, usando o valor salvo em `.env.supabase.local` (pooler remoto na porta 6543). Cole somente o valor, sem `DATABASE_URL=`. Confira também `OPERATOR_TOKEN` do mesmo arquivo e `DEMO_LOCAL=false`. Salve e execute **Redeploy**. Uma variável cadastrada somente em Development ou Preview não atende ao deploy de produção.

O `.env.local` deste projeto usa o banco local. Os arquivos `.env*` são excluídos do Git e do envio à Vercel; a configuração precisa ser cadastrada no painel, não enviada no repositório. A URL fictícia do modelo de GitHub Actions serve apenas à compilação e não substitui o banco remoto.

Referência: [gerenciar variáveis e aplicar mudanças em um novo deploy](https://vercel.com/docs/environment-variables/managing-environment-variables).

## 4. Conferir o primeiro deploy

1. Abra `/` e confira o carregamento dos dados.
2. Em **Opções**, informe a senha de operação; teste play e pausa.
3. Abra `/totem/2020O00082C0` e `/p/2020O00082C0`.
4. Confira o fluxo de revisão e publicação de um aviso na demonstração.

O relógio avança por consultas; não há cron para configurar. A rota de investigação já declara duração máxima de 60 segundos. Os arquivos brutos permanecem fora do deploy; a aplicação consulta o PostgreSQL.

Com a integração do GitHub conectada, novos commits na `main` geram deploys de produção, e branches/PRs podem gerar previews. O deploy da Vercel não depende do GitHub Actions.

## 5. Ativar o GitHub Actions (opcional)

A credencial GitHub CLI usada na criação do repositório não possui o escopo `workflow`. Por isso, a automação está versionada como modelo em `docs/github-actions-ci.yml`, sem execução automática. Para ativar, autorize esse escopo na sua conta e copie o modelo:

```bash
gh auth refresh -h github.com -s workflow
mkdir -p .github/workflows
cp docs/github-actions-ci.yml .github/workflows/ci.yml
git add .github/workflows/ci.yml
git commit -m "ci: enable checks on pushes and pull requests"
git push
```

A autorização pode pedir confirmação no navegador. Depois de ativada, a CI executa em pushes na `main` e pull requests. Não há regra configurada para aguardar a CI antes do deploy da Vercel.

Referências: [Next.js na Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs), [Node.js suportado](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [configuração versionada](https://vercel.com/docs/project-configuration/vercel-json), [integração com GitHub](https://vercel.com/docs/git/vercel-for-github).
