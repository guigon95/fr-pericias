# FR PERÍCIAS – Gestão Pericial

Sistema web (PWA) para gestão de perícias judiciais: processos, prazos e providências, honorários, documentos e linha do tempo, com consulta de movimentações pela API Pública do Datajud (CNJ).

## Arquitetura

| Camada | Tecnologia | Onde |
| --- | --- | --- |
| Interface e regras de negócio | Next.js 16 (App Router, Server Actions), TypeScript, Tailwind CSS 4 | Vercel |
| Banco de dados | PostgreSQL com Row Level Security | Supabase |
| Autenticação | Supabase Auth (e-mail e senha) | Supabase |
| Arquivos | Supabase Storage, bucket privado `documentos` | Supabase |
| Integração externa | API Pública do Datajud (CNJ) | `src/lib/datajud.ts`, `src/lib/sync.ts` |
| Rotina diária | Vercel Cron → `/api/cron/datajud` (07:00, horário de Brasília) | Vercel |

```
src/
  app/
    (app)/            páginas autenticadas: início, processos, prazos, honorários, documentos
    (app)/actions.ts  Server Actions (todas as gravações passam por aqui, com RLS do usuário)
    login/            login, primeiro acesso e recuperação de senha
    api/cron/datajud  sincronização diária com o Datajud
    api/documentos    abre/baixa arquivos por link temporário
  components/         UI (formulários, listas, gráficos)
  lib/                constantes, formatação, Supabase, Datajud
  proxy.ts            renovação de sessão e proteção das rotas
supabase/migrations/  esquema do banco (aplicado automaticamente no build)
scripts/migrate.mjs   aplica as migrações pendentes antes do `next build`
```

### Banco de dados

- `escritorios`, `membros`, `convites` – acesso individualizado; preparado para colaboradores (`admin`, `colaborador`, `leitura`).
- `processos` – identificação, partes, informações periciais, controle processual e estado da consulta ao Datajud.
- `providencias` – prazos e providências (situação, prioridade, vencimento, conclusão).
- `honorarios` – lançamentos por processo, separando valores propostos, arbitrados, depositados e recebidos.
- `documentos` – metadados dos arquivos, com versões (`grupo_id` + `versao`) e categorias.
- `movimentacoes` – linha do tempo (manual, sistema ou Datajud); a aplicação não apaga registros.
- `audit_log` – registro de toda inclusão, alteração e exclusão nas tabelas principais (antes/depois em JSON).
- `tribunais` – TJSP, TJRJ, TJPR, TJMT (outros podem ser incluídos).

Todas as tabelas têm RLS: cada usuário só enxerga dados do próprio escritório.

### Segurança

- Cadastro fechado: só é possível criar conta com um e-mail presente em `convites`. Os convites vêm da variável `ADMIN_EMAILS`.
- Senhas com no mínimo 10 caracteres; sessão em cookies HttpOnly renovada pelo `proxy.ts`.
- Arquivos em bucket privado, abertos por links assinados de 5 minutos.
- A chave de serviço do Supabase só é usada no servidor, no primeiro acesso.

### Prazos

O sistema **não calcula prazos processuais**. A data de vencimento é a informada pelo usuário. Regras de contagem (dias úteis, feriados, suspensões) ficam para uma etapa futura, depois de validadas.

### Datajud

- Endpoint escolhido pelo número CNJ (`J` e `TR`): Justiça Estadual (todos os TJs), TRFs e TRTs.
- Chave pública em `DATAJUD_API_KEY` (opcional; há um valor padrão). O CNJ publica a chave vigente em https://datajud-wiki.cnj.jus.br/api-publica/acesso e pode trocá-la.
- Os dados do Datajud têm atraso em relação aos tribunais e não incluem processos em segredo de justiça. A tela mostra a data da última consulta.
- Intimações do perito no eproc não são acessíveis por API; registre-as manualmente na linha do tempo.

## Variáveis de ambiente

| Variável | Origem |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Integração Supabase da Vercel |
| `SUPABASE_SERVICE_ROLE_KEY` | Integração Supabase da Vercel |
| `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING` | Integração Supabase da Vercel |
| `ADMIN_EMAILS` | E-mails autorizados a criar conta (separados por vírgula), todos no mesmo escritório |
| `CRON_SECRET` | Segredo aleatório que protege a rotina diária |
| `DATAJUD_API_KEY` | Opcional |

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local   # preencha com os dados do Supabase
npm run migrate              # aplica o esquema
npm run dev
```

## Etapas

- [x] **Etapa 1** – login, dashboard, processos, prazos e providências, honorários, documentos, linha do tempo, Datajud.
- [ ] **Etapa 2** – agenda (dia/semana/mês), diligências com checklists, relatórios e exportação em PDF/Excel.
- [ ] **Etapa 3** – importação da planilha existente, notificações, IA, integrações externas.
