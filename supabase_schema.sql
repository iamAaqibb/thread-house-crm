-- ============================================
-- THREAD HOUSE DESIGN CRM - SUPABASE SCHEMA
-- Run this entire file in Supabase SQL Editor
-- ============================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================
-- CLIENTS TABLE
-- ============================================
create table if not exists clients (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  company text,
  email text,
  phone text,
  country text default 'US',
  market text default 'US', -- US, UK, AU
  source text default 'cold_email', -- cold_email, referral, etsy, reddit, direct
  status text default 'active', -- active, inactive, lead
  notes text,
  total_spent numeric(10,2) default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- ORDERS TABLE
-- ============================================
create table if not exists orders (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  order_number text unique not null,
  service_type text not null, -- digitizing, vector_art, patches
  title text not null,
  description text,
  status text default 'pending', -- pending, in_progress, in_review, delivered, revision, cancelled
  priority text default 'normal', -- low, normal, high, urgent
  price numeric(10,2) default 0,
  paid boolean default false,
  file_formats text[], -- DST, EMB, PES, AI, EPS, etc
  due_date timestamptz,
  delivered_at timestamptz,
  revision_count int default 0,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- INVOICES TABLE
-- ============================================
create table if not exists invoices (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  order_id uuid references orders(id) on delete set null,
  invoice_number text unique not null,
  status text default 'draft', -- draft, sent, paid, overdue, cancelled
  subtotal numeric(10,2) default 0,
  tax_rate numeric(5,2) default 0,
  tax_amount numeric(10,2) default 0,
  total numeric(10,2) default 0,
  currency text default 'USD',
  due_date timestamptz,
  paid_at timestamptz,
  notes text,
  line_items jsonb default '[]',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- PIPELINE DEALS TABLE
-- ============================================
create table if not exists deals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  title text not null,
  value numeric(10,2) default 0,
  stage text default 'lead', -- lead, contacted, interested, sample_sent, negotiating, won, lost
  probability int default 0, -- 0-100
  service_type text, -- digitizing, vector_art, patches, retainer
  expected_close date,
  notes text,
  lost_reason text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- OUTREACH CONTACTS TABLE
-- ============================================
create table if not exists outreach_contacts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  name text not null,
  email text not null,
  company text,
  website text,
  market text default 'US', -- US, UK, AU
  niche text, -- apparel, uniforms, merch, sports, etc
  sequence_step int default 0,
  status text default 'queued', -- queued, sent, opened, replied, interested, bounced, unsubscribed, converted
  last_contacted_at timestamptz,
  replied_at timestamptz,
  converted_at timestamptz,
  open_count int default 0,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- OUTREACH SEQUENCES TABLE (email log)
-- ============================================
create table if not exists outreach_emails (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  contact_id uuid references outreach_contacts(id) on delete cascade,
  step int not null default 1,
  subject text,
  body text,
  status text default 'sent', -- sent, opened, replied, bounced
  sent_at timestamptz default now(),
  opened_at timestamptz,
  replied_at timestamptz
);

-- ============================================
-- TASKS TABLE
-- ============================================
create table if not exists tasks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  order_id uuid references orders(id) on delete set null,
  title text not null,
  description text,
  status text default 'todo', -- todo, in_progress, done
  priority text default 'normal', -- low, normal, high, urgent
  due_date timestamptz,
  completed_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
alter table clients enable row level security;
alter table orders enable row level security;
alter table invoices enable row level security;
alter table deals enable row level security;
alter table outreach_contacts enable row level security;
alter table outreach_emails enable row level security;
alter table tasks enable row level security;

-- Policies - users can only see their own data
create policy "clients_own" on clients for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "orders_own" on orders for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "invoices_own" on invoices for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "deals_own" on deals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "outreach_contacts_own" on outreach_contacts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "outreach_emails_own" on outreach_emails for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tasks_own" on tasks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================
-- AUTO UPDATE updated_at
-- ============================================
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger clients_updated_at before update on clients for each row execute function update_updated_at();
create trigger orders_updated_at before update on orders for each row execute function update_updated_at();
create trigger invoices_updated_at before update on invoices for each row execute function update_updated_at();
create trigger deals_updated_at before update on deals for each row execute function update_updated_at();
create trigger outreach_contacts_updated_at before update on outreach_contacts for each row execute function update_updated_at();
create trigger tasks_updated_at before update on tasks for each row execute function update_updated_at();

-- ============================================
-- SAMPLE DATA (optional - delete if not needed)
-- ============================================
-- NOTE: Sample data will only work after you log in and get a user_id
-- Use the app to add real data after setup
