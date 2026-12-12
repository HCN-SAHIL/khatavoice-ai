-- KhataVoice AI: Supabase PostgreSQL Schema & Row-Level Security Policies
-- Run this in your Supabase SQL Editor to enable cloud persistence.

create extension if not exists "pgcrypto";

-- 1. Products (Inventory)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  aliases text[] not null default '{}',
  category text not null default 'Groceries',
  stock numeric(12, 2) not null default 0,
  unit text not null default 'pcs' check (unit in ('kg', 'pcs', 'L', 'pkt')),
  price numeric(12, 2) not null default 0,
  low_stock_threshold numeric(12, 2) not null default 5,
  updated_at timestamptz not null default now()
);

create index if not exists products_user_id_idx on public.products(user_id);

-- 2. Customers (Udhaar Ledger)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  phone text not null default '',
  upi_id text not null default '',
  balance numeric(12, 2) not null default 0,
  last_transaction_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists customers_user_id_idx on public.customers(user_id);

-- 3. Transactions (Sales, Udhaar, Payments, Stock Updates)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text,
  type text not null check (type in ('UDHAAR', 'CASH_SALE', 'PAYMENT', 'STOCK_IN')),
  total_amount numeric(12, 2) not null default 0,
  transcript text,
  intent text,
  confidence numeric(4, 3),
  source text not null default 'manual' check (source in ('voice', 'manual')),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_id_idx on public.transactions(user_id);
create index if not exists transactions_customer_id_idx on public.transactions(customer_id);
create index if not exists transactions_created_at_idx on public.transactions(created_at desc);

-- 4. Transaction Items (Line Items)
create table if not exists public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity numeric(12, 2) not null default 1,
  unit text not null default 'pcs',
  unit_price numeric(12, 2) not null default 0,
  line_total numeric(12, 2) not null default 0
);

create index if not exists transaction_items_tx_idx on public.transaction_items(transaction_id);

-- Enable Row-Level Security (RLS)
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_items enable row level security;

-- RLS Policies: Products
drop policy if exists "Users can manage own products" on public.products;
create policy "Users can manage own products"
  on public.products
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS Policies: Customers
drop policy if exists "Users can manage own customers" on public.customers;
create policy "Users can manage own customers"
  on public.customers
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS Policies: Transactions
drop policy if exists "Users can manage own transactions" on public.transactions;
create policy "Users can manage own transactions"
  on public.transactions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RLS Policies: Transaction Items (owned via parent transaction)
drop policy if exists "Users can manage own transaction items" on public.transaction_items;
create policy "Users can manage own transaction items"
  on public.transaction_items
  for all
  using (
    exists (
      select 1 from public.transactions t
      where t.id = transaction_items.transaction_id
        and t.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.transactions t
      where t.id = transaction_items.transaction_id
        and t.user_id = auth.uid()
    )
  );
