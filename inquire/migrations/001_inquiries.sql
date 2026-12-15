create table inquiries (
  id integer generated always as identity primary key,
  name text not null,
  email text not null,
  message text not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'won', 'lost')),
  created_at timestamptz not null default now()
);

create index inquiries_status_created on inquiries (status, created_at desc);

create table rate_hits (
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index rate_hits_ip_created on rate_hits (ip_hash, created_at);
