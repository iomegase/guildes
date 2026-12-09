-- Annuaire des pépinières et semenciers
create table supplier (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('SEED','NURSERY','BOTH')),
  country text not null,
  place text,
  geom geometry(Point, 4326),
  bio text not null check (bio in ('CERTIFIE','PARTIEL','PRATIQUES','A_VERIFIER')),
  open_pollinated boolean,
  specialties text[] not null default '{}',
  online boolean not null default false,
  url text,
  note text not null,
  verified_at date not null default current_date,
  active boolean not null default true
);
create index supplier_geom_idx on supplier using gist (geom);
alter table supplier enable row level security;
create policy read_all on supplier for select using (true);

-- Disponibilité d'une plante chez un fournisseur (à alimenter : partenariats, catalogues)
create table supplier_offer (
  supplier_id text not null references supplier(id) on delete cascade,
  plant_id text not null references plant(id) on delete cascade,
  form text not null check (form in ('SEED','PLANT','BAREROOT','POT')),
  varieties text[],
  url text,
  affiliate boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (supplier_id, plant_id, form)
);
alter table supplier_offer enable row level security;
create policy read_all on supplier_offer for select using (true);
