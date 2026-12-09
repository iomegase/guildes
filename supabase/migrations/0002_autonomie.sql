-- Données alimentaires et planches maraîchères (autonomie végétarienne)
create table plant_food (
  plant_id text primary key references plant(id) on delete cascade,
  food_group text not null check (food_group in ('FRUIT','LEGUME','PROTEO','NOIX_GRAINES','FECULENT')),
  unit text not null check (unit in ('PLANT','M2')),
  yield_kg numeric not null,
  edible_fraction numeric not null default 1,
  harvest_months smallint[] not null,
  storage_months smallint not null default 0,
  kcal_100g numeric not null,
  protein_100g numeric not null,
  fat_100g numeric not null,
  carbs_100g numeric not null,
  source text not null,
  updated_at timestamptz not null default now()
);
alter table plant_food enable row level security;
create policy read_all on plant_food for select using (true);

-- Planches / clairières cultivées (MSV) d'une parcelle
create table garden_bed (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid references parcel(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  plant_id text not null references plant(id),
  area_m2 numeric not null check (area_m2 > 0),
  season smallint,
  created_at timestamptz not null default now()
);
alter table garden_bed enable row level security;
create policy bed_rw on garden_bed for all using (
  owner_id = auth.uid() or exists (select 1 from parcel p where p.id = parcel_id and is_farm_member(p.farm_id, 'editor'))
);

-- Récoltes réelles saisies : calibrent les rendements au fil du temps
create table harvest_log (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  guild_id uuid references guild(id) on delete set null,
  plant_id text not null references plant(id),
  kg numeric not null check (kg >= 0),
  plant_age_years smallint,
  harvested_on date not null default current_date
);
alter table harvest_log enable row level security;
create policy harvest_rw on harvest_log for all using (owner_id = auth.uid());

-- Objectif du foyer (optionnel)
create table household_goal (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  people smallint check (people > 0),
  level numeric check (level > 0 and level <= 1),
  diet text not null default 'vegetarian'
);
alter table household_goal enable row level security;
create policy goal_rw on household_goal for all using (owner_id = auth.uid());
