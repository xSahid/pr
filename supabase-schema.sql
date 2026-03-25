-- ============================================================
--  FarmaPos — Schema para Supabase
--  Ejecuta esto en Supabase > SQL Editor > New query
-- ============================================================

-- Productos
create table if not exists products (
  id          bigserial primary key,
  name        text not null,
  barcode     text unique,
  category    text default 'General',
  price       numeric(10,2) not null,
  stock       integer,
  expiry_date date,
  description text default '',
  created_at  timestamptz default now()
);

-- Ventas
create table if not exists sales (
  id           bigserial primary key,
  date         timestamptz not null default now(),
  items        jsonb not null,
  subtotal     numeric(10,2) not null,
  discount     jsonb,
  discount_amt numeric(10,2) default 0,
  total        numeric(10,2) not null,
  received     numeric(10,2),
  change       numeric(10,2),
  created_at   timestamptz default now()
);

-- Cortes de caja
create table if not exists cashcuts (
  id          bigserial primary key,
  date        timestamptz not null default now(),
  sales_count integer not null,
  total       numeric(10,2) not null,
  sales_ids   jsonb,
  created_at  timestamptz default now()
);

-- Proveedores
create table if not exists suppliers (
  id            bigserial primary key,
  name          text not null,
  contact       text,
  email         text,
  category      text,
  delivery_days integer,
  notes         text default '',
  created_at    timestamptz default now()
);

-- Habilitar Row Level Security (RLS) — acceso público por ahora
alter table products  enable row level security;
alter table sales     enable row level security;
alter table cashcuts  enable row level security;
alter table suppliers enable row level security;

-- Políticas: acceso total con anon key (ajustar en producción)
create policy "public_all" on products  for all using (true) with check (true);
create policy "public_all" on sales     for all using (true) with check (true);
create policy "public_all" on cashcuts  for all using (true) with check (true);
create policy "public_all" on suppliers for all using (true) with check (true);
