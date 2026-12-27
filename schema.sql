-- PayTrack — Unified Payment, Stocks & Loan Tracker Schema
create extension if not exists "uuid-ossp";

create table if not exists public.transactions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null,
  description text not null,
  date_time timestamptz not null default now(),
  payment_method text not null check (payment_method in ('Cash', 'UPI', 'Bank', 'Card', 'Wallet')),
  source_app text not null default 'Manual',
  source_channel text not null default 'Manual' check (source_channel in ('SMS', 'Email', 'CSV', 'Manual')),
  reference_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.investments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  broker text not null,
  invested_amount numeric(12, 2) not null check (invested_amount > 0),
  current_value numeric(12, 2) not null check (current_value >= 0),
  source_channel text not null default 'Manual',
  created_at timestamptz not null default now()
);

create table if not exists public.loans (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  person_name text not null,
  amount numeric(12, 2) not null check (amount > 0),
  note text,
  taken_date date not null default current_date,
  settled boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.lends (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  borrower_name text not null,
  amount numeric(12, 2) not null check (amount > 0),
  note text,
  given_date date not null default current_date,
  settled boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.transactions enable row level security;
alter table public.investments enable row level security;
alter table public.loans enable row level security;
alter table public.lends enable row level security;

create policy "Users manage own transactions" on public.transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own investments" on public.investments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own loans" on public.loans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage own lends" on public.lends
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
