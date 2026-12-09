-- Traits complémentaires (pollinisation, racines, floraison, succession, indigénat, toxicité…)
alter table plant add column if not exists traits jsonb not null default '{}';
create index if not exists plant_traits_idx on plant using gin (traits);
