# Banco remoto do Rio Pulse

Projeto: [Builders-RioPulse](https://supabase.com/dashboard/project/lxzvzvvpebycctpikyzo), na organização Eduardo Walsh, região São Paulo (`sa-east-1`). A organização estava no plano Free na criação, em 28/11/2026.

## Usar o banco remoto nesta máquina

As credenciais ficam em `.env.supabase.local`, ignorado pelo Git e com acesso restrito ao usuário local. `.env.local` continua apontando para o PostgreSQL local, preservando os testes e o desenvolvimento em andamento.

```bash
# Confere conexão, migrations, carga e RLS sem alterar o banco:
npm run supabase

# Abre uma instância da aplicação usando o banco remoto:
npm run supabase -- dev --port 3001
```

Abra `http://localhost:3001`. Os controles da operação exigem o `OPERATOR_TOKEN` de `.env.supabase.local`, disponível no editor. O modo sem senha `DEMO_LOCAL` fica desabilitado para a conexão remota. O comando aplica as variáveis remotas somente ao processo iniciado; a conexão local permanece intacta.

O arquivo privado contém:

- `DATABASE_URL`: pooler de transação na porta 6543, usado pelo app.
- `DATABASE_MIGRATION_URL`: pooler de sessão na porta 5432, usado pelo Drizzle nas migrations.
- `SUPABASE_PROJECT_REF`: identificador do projeto.
- `OPERATOR_TOKEN`: senha da operação nesse ambiente.
- `DEMO_LOCAL=false`.

As duas URLs usam `sslmode=verify-full`. O certificado público do Supabase está incluído em `lib/db/supabase-ca.ts`; aplicação e migrations verificam a autoridade e o hostname do servidor automaticamente, inclusive na Vercel. O cliente do app já desabilita prepared statements para o pooler de transação. As chaves de IA continuam sendo configuradas separadamente em `.env.local` ou na Vercel.

Em outro computador, crie `.env.supabase.local` pelo editor com as conexões obtidas em **Supabase → Connect**, preenchendo a senha do banco. Não envie esse arquivo ao repositório nem cole seu conteúdo em mensagens.

## Estrutura e carga

O schema é gerenciado pelo Drizzle em `lib/db/migrations`; não há um segundo histórico de migrations do Supabase CLI. Para preparar uma base vazia ou aplicar migrations futuras:

```bash
npm run supabase -- db:migrate
npm run supabase -- db:seed
npm run supabase -- db:atualizar
npm run supabase -- preprocess:cidade
npm run supabase
```

Execute cada comando somente se o anterior terminar com sucesso. A preparação dos arquivos em `data/` segue o README. A carga inclui GPS, histórico de trechos, embarques sintéticos e rede GTFS compacta; não copia decisões, mensagens nem histórico de testes da base local. As tabelas da aplicação têm RLS habilitada e o acesso é feito pelo servidor.

O comando de verificação salva um relatório sem credenciais em `reports/supabase.json`. Não execute testes que reiniciam o replay contra esse banco compartilhado; os testes de integração existentes continuam voltados ao PostgreSQL local.

## Usar na Vercel

`vercel.json` seleciona São Paulo (`gru1`) para manter as funções na mesma região do banco.

Em **Project Settings → Environment Variables → Production**, configure `DATABASE_URL`, `OPERATOR_TOKEN` e `DEMO_LOCAL=false` com os valores do arquivo privado. As credenciais de IA são opcionais e seguem `.env.example`. `DATABASE_MIGRATION_URL` não é necessária para servir o app, pois o build não executa migrations.

Depois, faça um novo deploy. Preview deve usar outro banco e outra senha de operação, pois cada instância da aplicação compartilha e altera o relógio e os avisos do ambiente escolhido.

Referência: [conexões PostgreSQL no Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres).
