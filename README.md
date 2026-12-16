# FR PERÍCIAS – Gestão Pericial

Sistema web (PWA) para gestão de perícias judiciais: processos, prazos e providências, honorários, documentos e linha do tempo, com consulta de movimentações pela API Pública do Datajud (CNJ).

## Arquitetura

| Camada | Tecnologia | Onde |
| --- | --- | --- |
| Interface e regras de negócio | Next.js 16 (App Router, Server Actions), TypeScript, Tailwind CSS 4 | Vercel |
| Banco de dados | PostgreSQL (driver `postgres`) | Neon, via integração da Vercel |
| Autenticação | Própria: senhas com scrypt, sessão em cookie HttpOnly (hash no banco) | `src/lib/auth.ts` |
| Arquivos | Vercel Blob **privado** (upload direto do navegador, leitura só pelo servidor) | Vercel |
| Integração externa | API Pública do Datajud (CNJ) | `src/lib/datajud.ts`, `src/lib/sync.ts` |
| Rotina diária | Vercel Cron → `/api/cron/datajud` (07:00, horário de Brasília) | Vercel |

```
src/
  app/
    (app)/            páginas autenticadas: início, processos, prazos, honorários, documentos
    (app)/actions.ts  Server Actions (todas as gravações passam por aqui, sempre filtradas pelo escritório da sessão)
    (app)/equipe      pessoas com acesso, convites, link de nova senha, troca de senha
    login/            login, primeiro acesso, bloqueio após 5 erros
    redefinir-senha/  nova senha por link de uso único
    api/cron/datajud  sincronização diária com o Datajud
    api/documentos    upload (token do Blob) e leitura de arquivos privados
  components/         UI (formulários, listas, gráficos)
  lib/                banco, autenticação, constantes, formatação, Datajud
  proxy.ts            renovação de sessão e proteção das rotas
db/migrations/        esquema do banco (aplicado automaticamente no build)
scripts/migrate.mjs   aplica as migrações pendentes antes do `next build`
```

### Banco de dados

- `usuarios`, `sessoes`, `tokens_senha`, `tentativas_login` – autenticação própria.
- `escritorios`, `membros`, `convites` – acesso individualizado; preparado para colaboradores (`admin`, `colaborador`, `leitura`).
- `processos` – identificação, partes, informações periciais, controle processual e estado da consulta ao Datajud.
- `providencias` – prazos e providências (situação, prioridade, vencimento, conclusão).
- `honorarios` – lançamentos por processo, separando valores propostos, arbitrados, depositados e recebidos.
- `documentos` – metadados dos arquivos, com versões (`grupo_id` + `versao`) e categorias.
- `movimentacoes` – linha do tempo (manual, sistema ou Datajud); a aplicação não apaga registros.
- `audit_log` – registro de toda inclusão, alteração e exclusão nas tabelas principais (antes/depois em JSON).
- `tribunais` – TJSP, TJRJ, TJPR, TJMT (outros podem ser incluídos).

Toda consulta e gravação é filtrada pelo escritório da sessão. As gravações rodam numa transação que registra o usuário (`app.user_id`) para o log de auditoria.

### Segurança

- Cadastro fechado: só é possível criar conta com um e-mail presente em `convites`. Os convites vêm da variável `ADMIN_EMAILS`.
- Senhas com no mínimo 10 caracteres, guardadas com scrypt. Sessão de 30 dias em cookie HttpOnly; o banco guarda só o hash do token.
- Bloqueio de 15 minutos após 5 tentativas erradas de login.
- Sem envio de e-mail por enquanto: "esqueci minha senha" é resolvido por um administrador, que gera na tela Equipe um link de uso único válido por 24 h.
- Arquivos no Vercel Blob privado; só são lidos pelo servidor depois de conferir a sessão.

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
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Integração Neon da Vercel |
| `BLOB_READ_WRITE_TOKEN` | Store Blob `fr-pericias-documentos` |
| `ADMIN_EMAILS` | E-mails autorizados a criar conta (separados por vírgula), todos no mesmo escritório |
| `CRON_SECRET` | Segredo aleatório que protege a rotina diária |
| `DATAJUD_API_KEY` | Opcional |

## Desenvolvimento local

```bash
npm install
cp .env.example .env.local   # preencha DATABASE_URL e BLOB_READ_WRITE_TOKEN
npm run migrate              # aplica o esquema
npm run dev
```

## Etapas

- [x] **Etapa 1** – login, equipe, dashboard, processos, prazos e providências, honorários, documentos, linha do tempo, Datajud.
- [ ] **Etapa 2** – agenda (dia/semana/mês), diligências com checklists, relatórios e exportação em PDF/Excel.
- [ ] **Etapa 3** – importação da planilha existente, notificações, IA, integrações externas.
