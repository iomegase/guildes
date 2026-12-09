-- Schéma initial — App guildes permacoles
create extension if not exists postgis;
create extension if not exists pgcrypto;

-- ===================== Référentiel plantes (lecture publique) =====================
create type stratum as enum ('CANOPY','SUBCANOPY','SHRUB','HERBACEOUS','GROUNDCOVER','RHIZOSPHERE','CLIMBER');
create type lifecycle as enum ('ANNUAL','BIENNIAL','PERENNIAL');
create type relation_type as enum ('COMPANION','ANTAGONIST');
create type confidence as enum ('SCIENTIFIC','OBSERVED','TRADITIONAL');

create table plant (
  id text primary key,
  latin text not null unique,
  common text not null,
  family text not null,
  strata stratum[] not null,
  categories text[] not null default '{}',
  functions text[] not null default '{}',
  lifecycle lifecycle not null,
  ph_min numeric(3,1) not null,
  ph_max numeric(3,1) not null,
  water smallint not null check (water between 1 and 5),
  usda_min numeric(3,1) not null,
  alt_max integer,
  light text[] not null,
  height_m numeric(5,2) not null,
  width_m numeric(5,2) not null,
  growth text not null,
  years_to_maturity smallint not null,
  hydromorphy_tolerance smallint not null default 0,
  invasive boolean not null default false,
  updated_at timestamptz not null default now()
);
create index plant_strata_idx on plant using gin (strata);
create index plant_categories_idx on plant using gin (categories);

-- Variétés / cultivars
create table cultivar (
  id uuid primary key default gen_random_uuid(),
  plant_id text not null references plant(id) on delete cascade,
  name text not null,
  rootstock text,
  usda_min numeric(3,1),
  height_m numeric(5,2),
  width_m numeric(5,2),
  notes text,
  unique (plant_id, name)
);

-- Provenance champ par champ (pour filtrer / purger une source avant commercialisation)
create table plant_trait_source (
  plant_id text not null references plant(id) on delete cascade,
  field text not null,          -- nom de colonne, ou '*' pour toute la fiche
  source text not null,         -- ex. 'usda-plants', 'baseflor', 'pfaf', 'curation-v0.1'
  licence text,
  value jsonb,                  -- valeur brute de la source (traçabilité)
  imported_at timestamptz not null default now(),
  primary key (plant_id, field, source)
);

create table plant_relation (
  plant_a text not null references plant(id) on delete cascade,
  plant_b text not null references plant(id) on delete cascade,
  type relation_type not null,
  strength smallint not null check (strength between 1 and 3),
  mechanism text not null,
  confidence confidence not null,
  source text not null,
  primary key (plant_a, plant_b, source),
  check (plant_a <> plant_b)
);

create table relation_rule (
  id bigint generated always as identity primary key,
  selector_from jsonb not null,
  selector_to jsonb not null,
  type relation_type not null,
  strength smallint not null,
  mechanism text not null,
  confidence confidence not null
);

-- ===================== Climat (import Météo-France) =====================
create table climate_station (
  id text primary key,          -- numéro de poste Météo-France
  name text not null,
  geom geometry(Point, 4326) not null,
  altitude integer not null,
  normals jsonb not null,       -- pluie mensuelle, tmin/tmax mensuels, jours de gel, tmin extrême moyenne
  period text not null default '1991-2020',
  source text not null default 'meteo-france'
);
create index climate_station_geom_idx on climate_station using gist (geom);

-- ===================== Données utilisateur =====================
create table farm (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  address text,
  insee_code text,
  point geometry(Point, 4326),
  created_at timestamptz not null default now()
);

create table farm_member (
  farm_id uuid not null references farm(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','editor','viewer')),
  primary key (farm_id, user_id)
);

create table parcel (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farm(id) on delete cascade,
  name text,
  cadastre_section text,
  cadastre_numero text,
  geom geometry(MultiPolygon, 4326),
  area_m2 numeric generated always as (case when geom is null then null else st_area(geom::geography) end) stored,
  created_at timestamptz not null default now()
);
create index parcel_geom_idx on parcel using gist (geom);

create table site_profile (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid references parcel(id) on delete cascade,
  point geometry(Point, 4326) not null,
  altitude numeric,
  altitude_source text check (altitude_source in ('ign','manual')),
  slope_deg numeric,
  aspect_deg numeric,
  annual_rain numeric,
  summer_rain numeric,
  monthly_rain numeric[],
  monthly_tmin numeric[],
  monthly_tmax numeric[],
  frost_days numeric,
  extreme_min_mean numeric,
  usda_zone numeric(3,1),
  humidity_modifier smallint default 0,
  sources jsonb not null default '{}',
  computed_at timestamptz not null default now()
);

create table soil_sample (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid references parcel(id) on delete cascade,
  point geometry(Point, 4326),
  ph numeric(3,1) not null,
  texture text,
  organic_matter_pct numeric,
  n numeric, p numeric, k numeric,
  cec numeric,
  limestone_pct numeric,
  hydromorphy smallint check (hydromorphy between 0 and 2),
  origin text not null check (origin in ('lab','field_kit','estimated')),
  sampled_at date,
  created_at timestamptz not null default now()
);

create table guild (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid references parcel(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  profile text,
  pivot_plant_id text references plant(id),
  center geometry(Point, 4326),
  area_m2 numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table guild_plant (
  id uuid primary key default gen_random_uuid(),
  guild_id uuid not null references guild(id) on delete cascade,
  plant_id text not null references plant(id),
  cultivar_id uuid references cultivar(id),
  x_m numeric not null default 0,  -- position locale (m) par rapport au centre de la guilde
  y_m numeric not null default 0,
  planned_at date
);

-- V2 : environnement (mares, puits, zones humides, végétation existante…)
create table env_feature (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references farm(id) on delete cascade,
  kind text not null check (kind in ('wetland','well','spring','stream','pond','swale','tank','existing_tree','existing_plant')),
  geom geometry(Geometry, 4326) not null,
  props jsonb not null default '{}'   -- volume, dimensions, espèce, taille, état…
);

-- Options payantes futures
create table entitlement (
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null,
  source text not null default 'manual',
  expires_at timestamptz,
  primary key (user_id, feature)
);

-- ===================== Sécurité (RLS) =====================
alter table plant enable row level security;
alter table cultivar enable row level security;
alter table plant_relation enable row level security;
alter table relation_rule enable row level security;
alter table plant_trait_source enable row level security;
alter table climate_station enable row level security;
create policy read_all on plant for select using (true);
create policy read_all on cultivar for select using (true);
create policy read_all on plant_relation for select using (true);
create policy read_all on relation_rule for select using (true);
create policy read_all on plant_trait_source for select using (true);
create policy read_all on climate_station for select using (true);

create or replace function is_farm_member(f uuid, min_role text default 'viewer') returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from farm where id = f and owner_id = auth.uid()
  ) or exists (
    select 1 from farm_member m where m.farm_id = f and m.user_id = auth.uid()
      and (min_role = 'viewer' or m.role in ('owner','editor'))
  );
$$;

alter table farm enable row level security;
create policy farm_read on farm for select using (is_farm_member(id));
create policy farm_insert on farm for insert with check (owner_id = auth.uid());
create policy farm_write on farm for update using (owner_id = auth.uid());
create policy farm_delete on farm for delete using (owner_id = auth.uid());

alter table farm_member enable row level security;
create policy member_read on farm_member for select using (is_farm_member(farm_id));
create policy member_write on farm_member for all using (exists (select 1 from farm where id = farm_id and owner_id = auth.uid()));

alter table parcel enable row level security;
create policy parcel_read on parcel for select using (is_farm_member(farm_id));
create policy parcel_write on parcel for all using (is_farm_member(farm_id, 'editor'));

alter table env_feature enable row level security;
create policy env_read on env_feature for select using (is_farm_member(farm_id));
create policy env_write on env_feature for all using (is_farm_member(farm_id, 'editor'));

alter table site_profile enable row level security;
create policy site_rw on site_profile for all using (
  parcel_id is null or exists (select 1 from parcel p where p.id = parcel_id and is_farm_member(p.farm_id, 'editor'))
);

alter table soil_sample enable row level security;
create policy soil_rw on soil_sample for all using (
  parcel_id is null or exists (select 1 from parcel p where p.id = parcel_id and is_farm_member(p.farm_id, 'editor'))
);

alter table guild enable row level security;
create policy guild_rw on guild for all using (
  owner_id = auth.uid() or exists (select 1 from parcel p where p.id = parcel_id and is_farm_member(p.farm_id, 'editor'))
);

alter table guild_plant enable row level security;
create policy guild_plant_rw on guild_plant for all using (
  exists (select 1 from guild g where g.id = guild_id and (g.owner_id = auth.uid()
    or exists (select 1 from parcel p where p.id = g.parcel_id and is_farm_member(p.farm_id, 'editor'))))
);

alter table entitlement enable row level security;
create policy entitlement_read on entitlement for select using (user_id = auth.uid());

-- Station climatique la plus proche (avec correction d'altitude côté client)
create or replace function nearest_stations(lon double precision, lat double precision, n int default 3)
returns table (id text, name text, altitude integer, normals jsonb, distance_m double precision)
language sql stable as $$
  select id, name, altitude, normals,
         st_distance(geom::geography, st_setsrid(st_makepoint(lon, lat), 4326)::geography) as distance_m
  from climate_station
  order by geom <-> st_setsrid(st_makepoint(lon, lat), 4326)
  limit n;
$$;
