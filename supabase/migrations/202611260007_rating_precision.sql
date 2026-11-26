-- Preserva notas informadas com duas casas decimais sem alterar a view existente.
alter table public.players add column if not exists base_rating_precise numeric(4,2)
  check (base_rating_precise between 0 and 10);

-- Nota informada por Arthur Gonzaga para o seu cadastro.
update public.players
set base_rating_precise = 4.96
where id = 'd16f21c9-7b0c-4839-b89f-a8bb38e199ee'
  and organization_id = 'f7cd12bf-3fce-44bd-b9fd-3c5fb9259be9';
