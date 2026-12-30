-- Financeiro: tabelas fin_ com RLS. Rodar inteiro no SQL Editor do Supabase.
-- Pode rodar de novo sem perder dados. Não altera nada que já existe fora de fin_.
-- Valores sempre em centavos (inteiro). "pessoa" é 'matheus' ou 'bruna'.

begin;

create table if not exists public.fin_membros (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pessoa  text not null unique check (pessoa in ('matheus', 'bruna')),
  nome    text not null
);

create table if not exists public.fin_contas (
  id            uuid primary key default gen_random_uuid(),
  pessoa        text not null check (pessoa in ('matheus', 'bruna')),
  nome          text not null,
  saldo_inicial bigint not null default 0,  -- saldo em 01/01/2027
  arquivada     boolean not null default false,
  criado_em     timestamptz not null default now()
);

create table if not exists public.fin_cartoes (
  id             uuid primary key default gen_random_uuid(),
  pessoa         text not null check (pessoa in ('matheus', 'bruna')),
  nome           text not null,
  dia_fechamento smallint not null check (dia_fechamento between 1 and 31),
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  arquivado      boolean not null default false,
  criado_em      timestamptz not null default now()
);

create table if not exists public.fin_categorias (
  id        uuid primary key default gen_random_uuid(),
  tipo      text not null check (tipo in ('gasto', 'entrada')),
  nome      text not null,
  ordem     smallint not null default 0,
  arquivada boolean not null default false,
  unique (tipo, nome)
);

create table if not exists public.fin_investimentos (
  id            uuid primary key default gen_random_uuid(),
  pessoa        text not null check (pessoa in ('matheus', 'bruna')),
  nome          text not null,
  valor         bigint not null default 0 check (valor >= 0),
  atualizado_em date not null default current_date
);

create table if not exists public.fin_contas_fixas (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  valor          bigint not null check (valor > 0),
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  conta_id       uuid not null references public.fin_contas (id),
  categoria_id   uuid references public.fin_categorias (id),
  ativa          boolean not null default true,
  criado_em      timestamptz not null default now()
);

create table if not exists public.fin_lancamentos (
  id               uuid primary key default gen_random_uuid(),
  tipo             text not null check (tipo in ('gasto', 'entrada', 'transferencia', 'pagamento_fatura')),
  valor            bigint not null check (valor > 0),
  data             date not null,          -- data da compra ou do movimento
  descricao        text not null default '',
  categoria_id     uuid references public.fin_categorias (id),
  conta_id         uuid references public.fin_contas (id),
  conta_destino_id uuid references public.fin_contas (id),
  cartao_id        uuid references public.fin_cartoes (id),
  fatura           date check (extract(day from fatura) = 1),  -- mês do vencimento da fatura
  compra_id        uuid,                   -- une as parcelas de uma mesma compra
  parcela_num      smallint,
  parcela_total    smallint,
  fixa_id          uuid references public.fin_contas_fixas (id) on delete set null,
  fixa_mes         date check (extract(day from fixa_mes) = 1),
  criado_por       uuid default auth.uid(),
  criado_em        timestamptz not null default now(),

  constraint fin_lancamentos_origem check (
    case tipo
      when 'gasto' then
        num_nonnulls(conta_id, cartao_id) = 1 and conta_destino_id is null
        and (cartao_id is null) = (fatura is null)
      when 'entrada' then
        conta_id is not null and num_nonnulls(conta_destino_id, cartao_id, fatura) = 0
      when 'transferencia' then
        conta_id is not null and conta_destino_id is not null and conta_id <> conta_destino_id
        and num_nonnulls(cartao_id, fatura) = 0
      when 'pagamento_fatura' then
        num_nonnulls(conta_id, cartao_id, fatura) = 3 and conta_destino_id is null
    end
  ),
  constraint fin_lancamentos_parcela check (
    num_nonnulls(compra_id, parcela_num, parcela_total) = 0
    or (num_nonnulls(compra_id, parcela_num, parcela_total) = 3 and parcela_num between 1 and parcela_total)
  )
);

create index if not exists fin_lancamentos_data   on public.fin_lancamentos (data);
create index if not exists fin_lancamentos_fatura on public.fin_lancamentos (cartao_id, fatura);
create index if not exists fin_lancamentos_compra on public.fin_lancamentos (compra_id);
-- cada conta fixa só pode ser paga uma vez por mês
create unique index if not exists fin_lancamentos_fixa on public.fin_lancamentos (fixa_id, fixa_mes);

-- ---------- Acesso: só quem está em fin_membros ----------

-- security definer: a política consulta fin_membros sem recursão de RLS
create or replace function public.fin_eh_membro() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.fin_membros where user_id = (select auth.uid())) $$;

revoke all on function public.fin_eh_membro() from public, anon;
grant execute on function public.fin_eh_membro() to authenticated;

alter table public.fin_membros enable row level security;
revoke all on public.fin_membros from anon, authenticated;
grant select on public.fin_membros to authenticated;
drop policy if exists fin_membros_ler on public.fin_membros;
create policy fin_membros_ler on public.fin_membros for select to authenticated
  using ((select public.fin_eh_membro()));

do $$
declare t text;
begin
  foreach t in array array['fin_contas', 'fin_cartoes', 'fin_categorias', 'fin_investimentos', 'fin_contas_fixas', 'fin_lancamentos']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_membros', t);
    execute format('create policy %I on public.%I for all to authenticated using ((select public.fin_eh_membro())) with check ((select public.fin_eh_membro()))', t || '_membros', t);
  end loop;
end $$;

-- ---------- Categorias iniciais ----------

insert into public.fin_categorias (tipo, nome, ordem)
select 'gasto', nome, ordem from unnest(array['Mercado', 'Alimentação fora', 'Moradia', 'Transporte', 'Saúde', 'Pets', 'Lazer', 'Assinaturas', 'Compras', 'Outros']) with ordinality as c (nome, ordem)
union all
select 'entrada', nome, ordem from unnest(array['Salário', 'Outros']) with ordinality as c (nome, ordem)
on conflict (tipo, nome) do nothing;

commit;

-- ---------- Membros (rodar separado, trocando os e-mails; não salvar os e-mails neste arquivo) ----------
-- insert into public.fin_membros (user_id, pessoa, nome)
-- select id, 'matheus', 'Matheus' from auth.users where email = 'EMAIL_DO_MATHEUS'
-- union all
-- select id, 'bruna', 'Bruna' from auth.users where email = 'EMAIL_DA_BRUNA';
