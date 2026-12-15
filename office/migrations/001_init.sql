create table clients (
  id integer generated always as identity primary key,
  name text not null,
  email text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table jobs (
  id integer generated always as identity primary key,
  client_id integer not null references clients (id),
  title text not null,
  status text not null default 'open' check (status in ('open', 'done')),
  deposit_cleared boolean not null default false,
  balance_cleared boolean not null default false,
  created_at timestamptz not null default now()
);

create table ledger (
  id integer generated always as identity primary key,
  entry_date date not null,
  description text not null,
  amount_cents integer not null,
  cleared boolean not null default false,
  created_at timestamptz not null default now()
);
