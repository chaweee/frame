-- Run once in the Supabase SQL Editor. Create the user in Authentication separately.
create table if not exists public.workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  projects jsonb not null default '[]'::jsonb,
  tasks jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;
grant select, insert, update on public.workspaces to authenticated;

drop policy if exists "Owner can read workspace" on public.workspaces;
create policy "Owner can read workspace" on public.workspaces for select to authenticated
  using (auth.uid() = user_id and lower(auth.jwt() ->> 'email') = 'chaw@gmail.com');

drop policy if exists "Owner can create workspace" on public.workspaces;
create policy "Owner can create workspace" on public.workspaces for insert to authenticated
  with check (auth.uid() = user_id and lower(auth.jwt() ->> 'email') = 'chaw@gmail.com');

drop policy if exists "Owner can update workspace" on public.workspaces;
create policy "Owner can update workspace" on public.workspaces for update to authenticated
  using (auth.uid() = user_id and lower(auth.jwt() ->> 'email') = 'chaw@gmail.com')
  with check (auth.uid() = user_id and lower(auth.jwt() ->> 'email') = 'chaw@gmail.com');
