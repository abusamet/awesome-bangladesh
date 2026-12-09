-- ─────────────────────────────────────────────────────────────────────────────
-- 0007 · Charity campaigns (NGOAB-verified), donations, Zakat nisab rates
--
-- A campaign is only publicly listed once staff have checked its NGO Affairs
-- Bureau (NGOAB) registration and set ngoab_verified. Donations are created as
-- 'initiated' by the donor; only the payment webhook (service role) can mark
-- them succeeded/failed/refunded, and a trigger keeps raised_bdt in step.
-- ─────────────────────────────────────────────────────────────────────────────

create type public.campaign_status  as enum ('draft', 'pending_review', 'active', 'paused', 'completed', 'rejected');
create type public.campaign_category as enum (
  'disaster_relief', 'health', 'education', 'food_security', 'shelter',
  'winter_relief', 'zakat_fund', 'environment', 'heritage', 'other'
);
create type public.payment_method   as enum ('bkash', 'nagad', 'sslcommerz', 'stripe');
create type public.donation_status  as enum ('initiated', 'succeeded', 'failed', 'refunded');

create table public.charity_campaigns (
  id                     uuid primary key default gen_random_uuid(),
  slug                   text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  organizer_id           uuid not null default auth.uid() references auth.users (id),
  organization_name      text not null,
  ngoab_registration_no  text,
  ngoab_verified         boolean not null default false,
  ngoab_verified_at      timestamptz,
  ngoab_verified_by      uuid references auth.users (id),
  title_en               text not null check (char_length(title_en) between 5 and 140),
  title_bn               text not null check (char_length(title_bn) between 3 and 140),
  summary_en             text not null check (char_length(summary_en) <= 400),
  summary_bn             text not null check (char_length(summary_bn) <= 400),
  story_en               text,
  story_bn               text,
  category               public.campaign_category not null,
  is_zakat_eligible      boolean not null default false,
  goal_bdt               numeric(14, 2) not null check (goal_bdt between 1000 and 1000000000),
  raised_bdt             numeric(14, 2) not null default 0 check (raised_bdt >= 0),
  donor_count            int not null default 0,
  district_id            smallint references public.districts (id),
  starts_on              date not null default current_date,
  ends_on                date,
  payment_methods        public.payment_method[] not null default array['bkash', 'nagad', 'sslcommerz']::public.payment_method[],
  cover_media_id         uuid references public.media_assets (id) on delete set null,
  status                 public.campaign_status not null default 'draft',
  search_text            text generated always as (public.search_norm(title_en || ' ' || title_bn || ' ' || organization_name)) stored,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on),
  check (cardinality(payment_methods) >= 1),
  check (status not in ('active', 'completed') or (ngoab_verified and ngoab_registration_no is not null)),
  check (ngoab_verified = (ngoab_verified_at is not null)),
  check (category <> 'zakat_fund' or is_zakat_eligible)
);
create index campaigns_active_idx on public.charity_campaigns (status, ends_on) where status = 'active';
create index campaigns_search     on public.charity_campaigns using gin (search_text extensions.gin_trgm_ops);
create trigger campaigns_updated_at before update on public.charity_campaigns
  for each row execute function public.set_updated_at();

-- Organisers can draft and submit; only admins verify, activate or touch money.
create or replace function public.campaigns_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_privileged() then
    if new.ngoab_verified and new.ngoab_verified_at is null then
      new.ngoab_verified_at := now();
      new.ngoab_verified_by := auth.uid();
    elsif not new.ngoab_verified then
      new.ngoab_verified_at := null;
      new.ngoab_verified_by := null;
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.ngoab_verified := false; new.ngoab_verified_at := null; new.ngoab_verified_by := null;
    new.raised_bdt := 0; new.donor_count := 0;
    if new.status not in ('draft', 'pending_review') then new.status := 'draft'; end if;
  else
    new.ngoab_verified    := old.ngoab_verified;
    new.ngoab_verified_at := old.ngoab_verified_at;
    new.ngoab_verified_by := old.ngoab_verified_by;
    new.raised_bdt        := old.raised_bdt;
    new.donor_count       := old.donor_count;
    new.organizer_id      := old.organizer_id;
    if new.status is distinct from old.status
       and not (old.status in ('draft', 'rejected') and new.status = 'pending_review')
       and not (old.status = 'pending_review' and new.status = 'draft') then
      raise exception 'campaign status % → % needs an admin', old.status, new.status using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger campaigns_guard before insert or update on public.charity_campaigns
  for each row execute function public.campaigns_guard();

create table public.donations (
  id                  uuid primary key default gen_random_uuid(),
  campaign_id         uuid not null references public.charity_campaigns (id) on delete restrict,
  donor_id            uuid default auth.uid() references auth.users (id) on delete set null,
  donor_display_name  text check (donor_display_name is null or char_length(donor_display_name) <= 60),
  is_anonymous        boolean not null default false,
  is_zakat            boolean not null default false,
  amount_bdt          numeric(14, 2) not null check (amount_bdt >= 10),
  original_currency   char(3) not null default 'BDT' check (original_currency ~ '^[A-Z]{3}$'),
  original_amount     numeric(14, 2),
  fx_rate_to_bdt      numeric(12, 6),
  method              public.payment_method not null,
  gateway_ref         text unique,                -- bKash paymentID / Nagad orderId / SSLCommerz tran_id / Stripe PI id
  status              public.donation_status not null default 'initiated',
  created_at          timestamptz not null default now(),
  settled_at          timestamptz,
  check (original_currency = 'BDT' or (original_amount is not null and fx_rate_to_bdt is not null)),
  check ((status in ('succeeded', 'refunded')) = (settled_at is not null))
);
create index donations_campaign_idx on public.donations (campaign_id, created_at desc) where status = 'succeeded';
create index donations_donor_idx    on public.donations (donor_id, created_at desc);

create or replace function public.donations_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  c record;
begin
  if tg_op = 'INSERT' then
    select status, is_zakat_eligible, payment_methods into c from public.charity_campaigns where id = new.campaign_id;
    if c.status is distinct from 'active' then
      raise exception 'campaign is not accepting donations' using errcode = '22023';
    end if;
    if not (new.method = any (c.payment_methods)) then
      raise exception 'payment method % not enabled for this campaign', new.method using errcode = '22023';
    end if;
    if new.is_zakat and not c.is_zakat_eligible then
      raise exception 'campaign is not Zakat-eligible' using errcode = '22023';
    end if;
    if not public.is_privileged() then
      new.status := 'initiated'; new.settled_at := null; new.gateway_ref := null;
    end if;
  elsif not public.is_privileged() then
    raise exception 'donations are updated by the payment gateway only' using errcode = '42501';
  end if;
  if new.status in ('succeeded', 'refunded') and new.settled_at is null then
    new.settled_at := now();
  end if;
  return new;
end $$;
create trigger donations_guard before insert or update on public.donations
  for each row execute function public.donations_guard();

-- Keep campaign totals in step with settled donations.
create or replace function public.donations_rollup()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.charity_campaigns c set
    raised_bdt  = coalesce((select sum(amount_bdt) from public.donations d where d.campaign_id = c.id and d.status = 'succeeded'), 0),
    donor_count = (select count(*) from public.donations d where d.campaign_id = c.id and d.status = 'succeeded')
  where c.id = new.campaign_id;
  return null;
end $$;
create trigger donations_rollup after insert or update of status on public.donations
  for each row execute function public.donations_rollup();

-- Gold/silver prices for the nisab threshold. Staff enter them from the
-- Bangladesh Jewellers Association (BAJUS) daily rate; the calculator uses the
-- latest row. Nisab = 87.48 g gold (7.5 tola) or 612.36 g silver (52.5 tola).
create table public.zakat_nisab_rates (
  id                         uuid primary key default gen_random_uuid(),
  effective_date             date not null unique,
  gold_22k_bdt_per_gram      numeric(12, 2) not null check (gold_22k_bdt_per_gram > 0),
  silver_22k_bdt_per_gram    numeric(12, 2) not null check (silver_22k_bdt_per_gram > 0),
  source_name                text not null default 'BAJUS',
  source_url                 text,
  created_at                 timestamptz not null default now()
);

-- Server-side mirror of the client calculator, so receipts and the UI agree.
create or replace function public.calculate_zakat(
  p_cash_bdt          numeric default 0,
  p_gold_grams        numeric default 0,
  p_silver_grams      numeric default 0,
  p_investments_bdt   numeric default 0,
  p_receivables_bdt   numeric default 0,
  p_business_bdt      numeric default 0,
  p_liabilities_bdt   numeric default 0,
  p_nisab_basis       text default 'silver'      -- 'silver' (more cautious, common in BD) or 'gold'
)
returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  r public.zakat_nisab_rates;
  gold_value numeric; silver_value numeric; total numeric; nisab numeric;
begin
  select * into r from public.zakat_nisab_rates order by effective_date desc limit 1;
  if r is null then
    raise exception 'no nisab rate has been entered yet' using errcode = 'P0002';
  end if;
  if p_nisab_basis not in ('silver', 'gold') then
    raise exception 'nisab basis must be silver or gold' using errcode = '22023';
  end if;
  gold_value   := greatest(p_gold_grams, 0)   * r.gold_22k_bdt_per_gram;
  silver_value := greatest(p_silver_grams, 0) * r.silver_22k_bdt_per_gram;
  total := greatest(p_cash_bdt, 0) + gold_value + silver_value + greatest(p_investments_bdt, 0)
         + greatest(p_receivables_bdt, 0) + greatest(p_business_bdt, 0) - greatest(p_liabilities_bdt, 0);
  nisab := case p_nisab_basis when 'gold' then 87.48 * r.gold_22k_bdt_per_gram else 612.36 * r.silver_22k_bdt_per_gram end;
  return jsonb_build_object(
    'rate_date', r.effective_date,
    'nisab_basis', p_nisab_basis,
    'nisab_bdt', round(nisab, 2),
    'net_zakatable_bdt', round(total, 2),
    'is_due', total >= nisab,
    'zakat_bdt', case when total >= nisab then round(total * 0.025, 2) else 0 end
  );
end $$;
grant execute on function public.calculate_zakat(numeric, numeric, numeric, numeric, numeric, numeric, numeric, text) to anon, authenticated;

-- Public supporters list (respects anonymity).
create or replace function public.get_campaign_supporters(p_slug text, p_limit int default 20)
returns table (name text, amount_bdt numeric, is_zakat boolean, donated_at timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select case when d.is_anonymous or d.donor_display_name is null then 'Anonymous' else d.donor_display_name end,
         d.amount_bdt, d.is_zakat, d.settled_at
  from public.donations d
  join public.charity_campaigns c on c.id = d.campaign_id
  where c.slug = p_slug and c.status in ('active', 'completed') and d.status = 'succeeded'
  order by d.settled_at desc
  limit least(greatest(p_limit, 1), 100)
$$;
grant execute on function public.get_campaign_supporters(text, int) to anon, authenticated;

-- ── RLS ──────────────────────────────────────────────────────────────────────
alter table public.charity_campaigns enable row level security;
alter table public.donations         enable row level security;
alter table public.zakat_nisab_rates enable row level security;

create policy "campaigns: public read live" on public.charity_campaigns
  for select to anon, authenticated
  using (status in ('active', 'completed') or organizer_id = auth.uid() or public.is_staff());
create policy "campaigns: organizer create" on public.charity_campaigns
  for insert to authenticated with check (organizer_id = auth.uid());
create policy "campaigns: organizer edit" on public.charity_campaigns
  for update to authenticated
  using (organizer_id = auth.uid() and status in ('draft', 'pending_review', 'rejected'))
  with check (organizer_id = auth.uid());
create policy "campaigns: admin manage" on public.charity_campaigns
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "donations: donor reads own" on public.donations
  for select to authenticated using (donor_id = auth.uid() or public.is_admin());
create policy "donations: donor initiates" on public.donations
  for insert to authenticated with check (donor_id = auth.uid());

create policy "nisab: public read" on public.zakat_nisab_rates for select to anon, authenticated using (true);
create policy "nisab: admin write" on public.zakat_nisab_rates for all to authenticated using (public.is_admin()) with check (public.is_admin());
