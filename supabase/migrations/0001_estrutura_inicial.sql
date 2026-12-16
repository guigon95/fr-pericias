-- FR PERÍCIAS – estrutura inicial (Etapa 1)
-- Idempotente o suficiente para rodar via script de migração (scripts/migrate.mjs).

create extension if not exists pgcrypto;

-- =====================================================================
-- Escritório e membros (preparado para colaboradores no futuro)
-- =====================================================================
create table if not exists public.escritorios (
  id uuid primary key default gen_random_uuid(),
  nome text not null default 'FR PERÍCIAS',
  criado_em timestamptz not null default now()
);

create table if not exists public.membros (
  escritorio_id uuid not null references public.escritorios(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null default 'admin' check (papel in ('admin','colaborador','leitura')),
  nome text,
  email text,
  criado_em timestamptz not null default now(),
  primary key (escritorio_id, user_id)
);

-- E-mails autorizados a criar conta. O primeiro vem da variável ADMIN_EMAIL.
create table if not exists public.convites (
  email text primary key,
  escritorio_id uuid references public.escritorios(id) on delete cascade,
  papel text not null default 'admin',
  usado_em timestamptz,
  criado_em timestamptz not null default now()
);

create or replace function public.is_membro(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m where m.escritorio_id = e and m.user_id = auth.uid());
$$;

create or replace function public.pode_editar(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m where m.escritorio_id = e and m.user_id = auth.uid() and m.papel in ('admin','colaborador'));
$$;

create or replace function public.escritorio_atual()
returns uuid language sql stable security definer set search_path = public as $$
  select m.escritorio_id from public.membros m where m.user_id = auth.uid() order by m.criado_em limit 1;
$$;

-- Bloqueia cadastro de quem não foi convidado; confirma o e-mail do convidado
create or replace function public.antes_novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.convites c where lower(c.email) = lower(new.email) and c.usado_em is null) then
    raise exception 'Cadastro não autorizado para este e-mail';
  end if;
  return new;
end $$;

create or replace function public.depois_novo_usuario()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  c record;
  e uuid;
begin
  select * into c from public.convites where lower(email) = lower(new.email) and usado_em is null limit 1;
  e := c.escritorio_id;
  if e is null then
    insert into public.escritorios(nome) values ('FR PERÍCIAS') returning id into e;
  end if;
  insert into public.membros(escritorio_id, user_id, papel, email, nome)
  values (e, new.id, coalesce(c.papel,'admin'), new.email, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)))
  on conflict do nothing;
  update public.convites set usado_em = now(), escritorio_id = e where lower(email) = lower(new.email);
  return new;
end $$;

drop trigger if exists fr_antes_novo_usuario on auth.users;
create trigger fr_antes_novo_usuario before insert on auth.users
  for each row execute function public.antes_novo_usuario();

drop trigger if exists fr_depois_novo_usuario on auth.users;
create trigger fr_depois_novo_usuario after insert on auth.users
  for each row execute function public.depois_novo_usuario();

-- =====================================================================
-- Tribunais
-- =====================================================================
create table if not exists public.tribunais (
  sigla text primary key,
  nome text not null,
  datajud_alias text,
  ativo boolean not null default true
);

insert into public.tribunais(sigla, nome, datajud_alias) values
  ('TJSP','Tribunal de Justiça de São Paulo','api_publica_tjsp'),
  ('TJRJ','Tribunal de Justiça do Rio de Janeiro','api_publica_tjrj'),
  ('TJPR','Tribunal de Justiça do Paraná','api_publica_tjpr'),
  ('TJMT','Tribunal de Justiça de Mato Grosso','api_publica_tjmt')
on conflict (sigla) do nothing;

-- =====================================================================
-- Processos
-- =====================================================================
create table if not exists public.processos (
  id uuid primary key default gen_random_uuid(),
  escritorio_id uuid not null default public.escritorio_atual() references public.escritorios(id) on delete cascade,
  numero text not null,
  tribunal text not null references public.tribunais(sigla),
  comarca text,
  vara text,
  juiz text,
  classe text,
  area_pericia text,
  assunto_pericia text,
  data_nomeacao date,
  -- partes
  autor text,
  reu text,
  advogado_autor text,
  advogado_reu text,
  contatos text,
  -- informações periciais
  objeto text,
  equipamento text,
  fabricante text,
  modelo text,
  ano text,
  numero_serie text,
  local_diligencia text,
  tipo_pericia text check (tipo_pericia in ('direta','indireta','documental')),
  necessita_desmontagem boolean default false,
  instrumentos text,
  documentos_necessarios text,
  observacoes_tecnicas text,
  -- controle processual
  situacao text not null default 'nomeado',
  ultima_movimentacao text,
  ultima_movimentacao_em date,
  proxima_providencia text,
  observacoes text,
  -- Datajud
  datajud_consultado_em timestamptz,
  datajud_ultimo_movimento_em timestamptz,
  datajud_erro text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (escritorio_id, numero, tribunal)
);
create index if not exists processos_escritorio_idx on public.processos(escritorio_id);

-- =====================================================================
-- Providências / prazos
-- =====================================================================
create table if not exists public.providencias (
  id uuid primary key default gen_random_uuid(),
  escritorio_id uuid not null default public.escritorio_atual() references public.escritorios(id) on delete cascade,
  processo_id uuid not null references public.processos(id) on delete cascade,
  tipo text not null default 'outra',
  descricao text not null,
  data_inicio date,
  data_vencimento date,
  prioridade text not null default 'normal' check (prioridade in ('baixa','normal','alta','urgente')),
  responsavel text,
  situacao text not null default 'pendente' check (situacao in ('pendente','concluida','cancelada')),
  concluida_em timestamptz,
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists providencias_proc_idx on public.providencias(processo_id);
create index if not exists providencias_venc_idx on public.providencias(escritorio_id, situacao, data_vencimento);

-- =====================================================================
-- Honorários
-- =====================================================================
create table if not exists public.honorarios (
  id uuid primary key default gen_random_uuid(),
  escritorio_id uuid not null default public.escritorio_atual() references public.escritorios(id) on delete cascade,
  processo_id uuid not null references public.processos(id) on delete cascade,
  descricao text default 'Honorários periciais',
  valor_proposto numeric(14,2),
  data_proposta date,
  valor_arbitrado numeric(14,2),
  data_arbitramento date,
  valor_depositado numeric(14,2),
  data_deposito date,
  percentual_adiantamento numeric(5,2),
  valor_adiantamento numeric(14,2),
  data_liberacao date,
  valor_recebido numeric(14,2),
  data_recebimento date,
  forma_pagamento text,
  situacao text not null default 'a_propor',
  observacoes text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists honorarios_proc_idx on public.honorarios(processo_id);

-- =====================================================================
-- Documentos (arquivos no Storage, bucket "documentos")
-- =====================================================================
create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  escritorio_id uuid not null default public.escritorio_atual() references public.escritorios(id) on delete cascade,
  processo_id uuid not null references public.processos(id) on delete cascade,
  grupo_id uuid not null default gen_random_uuid(),
  versao int not null default 1,
  nome text not null,
  tipo_documento text not null default 'outro',
  categoria text not null default 'recebido' check (categoria in ('recebido','produzido','protocolado','pendente','substituido')),
  caminho text not null,
  mime text,
  tamanho bigint,
  observacoes text,
  enviado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists documentos_proc_idx on public.documentos(processo_id);
create index if not exists documentos_grupo_idx on public.documentos(grupo_id);

-- =====================================================================
-- Movimentações (linha do tempo) – nunca apagadas pela aplicação
-- =====================================================================
create table if not exists public.movimentacoes (
  id uuid primary key default gen_random_uuid(),
  escritorio_id uuid not null default public.escritorio_atual() references public.escritorios(id) on delete cascade,
  processo_id uuid not null references public.processos(id) on delete cascade,
  data timestamptz not null default now(),
  tipo text not null default 'outro',
  descricao text not null,
  origem text not null default 'manual' check (origem in ('manual','sistema','datajud')),
  documento_id uuid references public.documentos(id) on delete set null,
  observacao text,
  chave_externa text,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists movimentacoes_proc_idx on public.movimentacoes(processo_id, data desc);
create unique index if not exists movimentacoes_chave_idx on public.movimentacoes(processo_id, chave_externa);

-- =====================================================================
-- Log de auditoria
-- =====================================================================
create table if not exists public.audit_log (
  id bigserial primary key,
  escritorio_id uuid,
  tabela text not null,
  registro_id uuid,
  acao text not null,
  antes jsonb,
  depois jsonb,
  user_id uuid default auth.uid(),
  em timestamptz not null default now()
);
create index if not exists audit_log_idx on public.audit_log(escritorio_id, em desc);

create or replace function public.fr_auditar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    insert into public.audit_log(escritorio_id, tabela, registro_id, acao, antes)
    values (old.escritorio_id, tg_table_name, old.id, 'DELETE', to_jsonb(old));
    return old;
  elsif tg_op = 'UPDATE' then
    insert into public.audit_log(escritorio_id, tabela, registro_id, acao, antes, depois)
    values (new.escritorio_id, tg_table_name, new.id, 'UPDATE', to_jsonb(old), to_jsonb(new));
    return new;
  else
    insert into public.audit_log(escritorio_id, tabela, registro_id, acao, depois)
    values (new.escritorio_id, tg_table_name, new.id, 'INSERT', to_jsonb(new));
    return new;
  end if;
end $$;

create or replace function public.fr_tocar_atualizado()
returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['processos','providencias','honorarios','documentos','movimentacoes'] loop
    execute format('drop trigger if exists fr_audit on public.%I', t);
    execute format('create trigger fr_audit after insert or update or delete on public.%I for each row execute function public.fr_auditar()', t);
  end loop;
  foreach t in array array['processos','providencias','honorarios'] loop
    execute format('drop trigger if exists fr_touch on public.%I', t);
    execute format('create trigger fr_touch before update on public.%I for each row execute function public.fr_tocar_atualizado()', t);
  end loop;
end $$;

-- Rótulos legíveis das situações
create or replace function public.fr_rotulo(v text)
returns text language sql immutable as $$
  select case v
    when 'nomeado' then 'Nomeação recebida'
    when 'aguardando_honorarios' then 'Aguardando fixação de honorários'
    when 'aguardando_deposito' then 'Aguardando depósito'
    when 'aguardando_diligencia' then 'Aguardando diligência'
    when 'laudo_em_elaboracao' then 'Laudo em elaboração'
    when 'laudo_apresentado' then 'Laudo apresentado'
    when 'aguardando_esclarecimentos' then 'Aguardando esclarecimentos'
    when 'suspenso' then 'Suspenso'
    when 'encerrado' then 'Encerrado'
    when 'a_propor' then 'Honorários a propor'
    when 'proposta_apresentada' then 'Proposta apresentada'
    when 'aguardando_arbitramento' then 'Aguardando arbitramento'
    when 'arbitrados' then 'Honorários arbitrados'
    when 'deposito_parcial' then 'Depósito parcial'
    when 'deposito_integral' then 'Depósito integral'
    when 'aguardando_levantamento' then 'Aguardando levantamento'
    when 'recebimento_parcial' then 'Recebimento parcial'
    when 'recebido' then 'Recebido integralmente'
    when 'pendentes' then 'Honorários pendentes'
    else replace(coalesce(v,''),'_',' ') end
$$;

-- Movimentações automáticas do sistema
create or replace function public.fr_mov_processo()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.movimentacoes(escritorio_id, processo_id, data, tipo, descricao, origem)
    values (new.escritorio_id, new.id, coalesce(new.data_nomeacao::timestamptz, now()), 'nomeacao', 'Processo cadastrado no sistema', 'sistema');
  elsif new.situacao is distinct from old.situacao then
    insert into public.movimentacoes(escritorio_id, processo_id, tipo, descricao, origem)
    values (new.escritorio_id, new.id, 'situacao', 'Situação alterada: ' || public.fr_rotulo(old.situacao) || ' → ' || public.fr_rotulo(new.situacao), 'sistema');
  end if;
  return new;
end $$;
drop trigger if exists fr_mov on public.processos;
create trigger fr_mov after insert or update on public.processos for each row execute function public.fr_mov_processo();

create or replace function public.fr_mov_providencia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.situacao = 'concluida' and old.situacao <> 'concluida' then
    insert into public.movimentacoes(escritorio_id, processo_id, tipo, descricao, origem)
    values (new.escritorio_id, new.processo_id, 'providencia', 'Providência concluída: ' || new.descricao, 'sistema');
  end if;
  return new;
end $$;
drop trigger if exists fr_mov on public.providencias;
create trigger fr_mov after update on public.providencias for each row execute function public.fr_mov_providencia();

create or replace function public.fr_mov_honorario()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.situacao is distinct from old.situacao then
    insert into public.movimentacoes(escritorio_id, processo_id, tipo, descricao, origem)
    values (new.escritorio_id, new.processo_id, 'honorarios', 'Honorários: ' || public.fr_rotulo(new.situacao), 'sistema');
  end if;
  return new;
end $$;
drop trigger if exists fr_mov on public.honorarios;
create trigger fr_mov after insert or update on public.honorarios for each row execute function public.fr_mov_honorario();

-- =====================================================================
-- RLS
-- =====================================================================
alter table public.escritorios enable row level security;
alter table public.membros enable row level security;
alter table public.convites enable row level security;
alter table public.tribunais enable row level security;
alter table public.processos enable row level security;
alter table public.providencias enable row level security;
alter table public.honorarios enable row level security;
alter table public.documentos enable row level security;
alter table public.movimentacoes enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists escritorios_sel on public.escritorios;
create policy escritorios_sel on public.escritorios for select using (public.is_membro(id));
drop policy if exists membros_sel on public.membros;
create policy membros_sel on public.membros for select using (public.is_membro(escritorio_id));
drop policy if exists tribunais_sel on public.tribunais;
create policy tribunais_sel on public.tribunais for select to authenticated using (true);
drop policy if exists audit_sel on public.audit_log;
create policy audit_sel on public.audit_log for select using (public.is_membro(escritorio_id));

do $$
declare t text;
begin
  foreach t in array array['processos','providencias','honorarios','documentos'] loop
    execute format('drop policy if exists sel on public.%I', t);
    execute format('create policy sel on public.%I for select using (public.is_membro(escritorio_id))', t);
    execute format('drop policy if exists ins on public.%I', t);
    execute format('create policy ins on public.%I for insert with check (public.pode_editar(escritorio_id))', t);
    execute format('drop policy if exists upd on public.%I', t);
    execute format('create policy upd on public.%I for update using (public.pode_editar(escritorio_id)) with check (public.pode_editar(escritorio_id))', t);
    execute format('drop policy if exists del on public.%I', t);
    execute format('create policy del on public.%I for delete using (public.pode_editar(escritorio_id))', t);
  end loop;
end $$;

-- Movimentações: leitura, inclusão e edição; sem exclusão pela aplicação
drop policy if exists sel on public.movimentacoes;
create policy sel on public.movimentacoes for select using (public.is_membro(escritorio_id));
drop policy if exists ins on public.movimentacoes;
create policy ins on public.movimentacoes for insert with check (public.pode_editar(escritorio_id));
drop policy if exists upd on public.movimentacoes;
create policy upd on public.movimentacoes for update using (public.pode_editar(escritorio_id) and origem = 'manual');

-- =====================================================================
-- Storage: bucket privado "documentos" – caminho começa pelo id do escritório
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('documentos', 'documentos', false, 52428800)
on conflict (id) do nothing;

drop policy if exists fr_docs_sel on storage.objects;
create policy fr_docs_sel on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.is_membro(((storage.foldername(name))[1])::uuid));
drop policy if exists fr_docs_ins on storage.objects;
create policy fr_docs_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.pode_editar(((storage.foldername(name))[1])::uuid));
drop policy if exists fr_docs_del on storage.objects;
create policy fr_docs_del on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and public.pode_editar(((storage.foldername(name))[1])::uuid));
