create table if not exists users(
 id bigserial primary key,name text not null,username text not null unique,mobile text,
 password_hash text not null,role text not null default 'subscriber' check(role in ('super_admin','subscriber')),
 status text not null default 'under_settlement' check(status in ('under_settlement','active','suspended','stopped','rejected','expired')),
 plan text default '50',plan_start timestamptz,plan_end timestamptz,receipt_ref text,created_at timestamptz default now());
create table if not exists activity_log(id bigserial primary key,actor text,action text,target text,created_at timestamptz default now());
