-- 0006 — Adresse des fournisseurs : code postal et commune (le pays est déjà dans supplier.country).
alter table supplier add column if not exists postal_code text;
alter table supplier add column if not exists city text;
create index if not exists supplier_postal_code_idx on supplier (country, postal_code);
