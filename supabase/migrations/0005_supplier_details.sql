-- Annuaire v0.2 : statuts bio détaillés, accès depuis la France, preuves bio, règles d'expédition, audit des offres
alter table supplier drop constraint if exists supplier_bio_check;
alter table supplier add constraint supplier_bio_check check (bio in ('CERTIFIE','ANNONCE','PARTIEL','CONVERSION','PRATIQUES','A_VERIFIER'));
alter table supplier drop constraint if exists supplier_kind_check;
alter table supplier add constraint supplier_kind_check check (kind in ('SEED','NURSERY','BOTH','MARKETPLACE'));
alter table supplier add column if not exists section text;
alter table supplier add column if not exists access text check (access in ('FR_CONFIRMED','FR_SHOP','FR_RESELLER','EU_CONFIRMED','CONTACT','TO_CHECK','NOT_FOR_FR'));
alter table supplier add column if not exists vegetal_local boolean not null default false;
alter table supplier add column if not exists source_url text;

-- Preuve bio : ne jamais déduire le bio du discours d'un vendeur
create table organic_evidence (
  id uuid primary key default gen_random_uuid(),
  supplier_id text not null references supplier(id) on delete cascade,
  status text not null,
  certifier text,
  certificate_number text,
  certificate_url text,
  scope text,
  valid_until date,
  checked_at date not null default current_date
);

-- Règles d'expédition
create table shipping_rule (
  id uuid primary key default gen_random_uuid(),
  supplier_id text not null references supplier(id) on delete cascade,
  destination_country text not null default 'FR',
  ship_from_country text,
  allowed_product_types text[],
  min_order numeric,
  shipping_cost numeric,
  phytosanitary_status text
);

-- Offres détaillées (format, conditionnement, prix, disponibilité) + audit
alter table supplier_offer add column if not exists cultivar_id uuid references cultivar(id);
alter table supplier_offer add column if not exists pack_size text;
alter table supplier_offer add column if not exists price numeric;
alter table supplier_offer add column if not exists currency text default 'EUR';
alter table supplier_offer add column if not exists availability text;
create table offer_audit (
  id uuid primary key default gen_random_uuid(),
  supplier_id text not null,
  plant_id text not null,
  checked_at timestamptz not null default now(),
  source_url text,
  status text,
  confidence numeric,
  notes text
);
alter table organic_evidence enable row level security;
alter table shipping_rule enable row level security;
alter table offer_audit enable row level security;
create policy read_all on organic_evidence for select using (true);
create policy read_all on shipping_rule for select using (true);

-- Photos des plantes (licence libre + attribution obligatoire)
alter table plant add column if not exists photo jsonb;
