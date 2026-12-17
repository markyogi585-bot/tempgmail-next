-- TempGmail Supabase Schema
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard -> SQL Editor)

create table if not exists public.tg_accounts (
  id uuid primary key,
  email text not null unique,
  password text not null,
  status text not null default 'pending',
  paused boolean not null default false,
  last_error text,
  last_seen_at bigint not null default 0,
  last_used_at bigint not null default 0,
  created_at bigint not null
);

create table if not exists public.tg_aliases (
  address text primary key,
  token_hash text not null,
  account_id uuid not null references public.tg_accounts(id) on delete cascade,
  type text not null,
  ip text not null default '',
  created_at bigint not null,
  expires_at bigint not null
);

create index if not exists idx_aliases_expires_at on public.tg_aliases (expires_at);
create index if not exists idx_aliases_account_id on public.tg_aliases (account_id);

create table if not exists public.tg_messages_cache (
  id text primary key,
  account_id uuid not null references public.tg_accounts(id) on delete cascade,
  uid bigint not null default 0,
  message_id text not null,
  from_addr text not null default '',
  from_name text not null default '',
  to_addrs jsonb not null default '[]'::jsonb,
  subject text not null default '',
  date_iso text not null default '',
  html text not null default '',
  text_body text not null default '',
  preview text not null default '',
  code text,
  hidden boolean not null default false,
  created_at bigint not null
);

create index if not exists idx_messages_account_created on public.tg_messages_cache (account_id, created_at desc);

alter table public.tg_accounts enable row level security;
alter table public.tg_aliases enable row level security;
alter table public.tg_messages_cache enable row level security;
