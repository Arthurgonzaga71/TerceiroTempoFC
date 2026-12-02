create table public.finance_settings (
  organization_id uuid primary key references public.organizations, monthly_amount numeric(10,2) check(monthly_amount>=0), pix_details text
);
create table public.monthly_payments (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations,
  player_id uuid not null references public.players, competence date not null check(extract(day from competence)=1),
  amount numeric(10,2) not null check(amount>=0), pix_details text, status text not null default 'PENDING' check(status in ('PENDING','SUBMITTED','PAID','REJECTED')),
  receipt_path text, submitted_at timestamptz, reviewed_at timestamptz, reviewed_by uuid references auth.users,
  payment_method text check(payment_method in ('PIX','CASH')), rejection_reason text, created_at timestamptz not null default now(),
  unique(organization_id,player_id,competence)
);
alter table public.finance_settings enable row level security;
alter table public.monthly_payments enable row level security;
create policy finance_settings_read on public.finance_settings for select to authenticated using(organization_id=public.current_org());
create policy finance_settings_admin on public.finance_settings for all to authenticated using(organization_id=public.current_org() and public.is_admin()) with check(organization_id=public.current_org() and public.is_admin());
create policy monthly_payments_read on public.monthly_payments for select to authenticated using(organization_id=public.current_org() and (public.is_admin() or player_id=(select player_id from public.profiles where id=auth.uid())));
grant select on public.finance_settings,public.monthly_payments to authenticated;
grant insert,update on public.finance_settings to authenticated;
create trigger monthly_payments_audit after insert or update or delete on public.monthly_payments for each row execute function public.audit_change();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('payment-receipts','payment-receipts',false,10485760,array['image/jpeg','image/png','image/webp','application/pdf']) on conflict(id) do nothing;
create policy payment_receipts_upload on storage.objects for insert to authenticated with check(bucket_id='payment-receipts' and (storage.foldername(name))[1]=auth.uid()::text);
create policy payment_receipts_read on storage.objects for select to authenticated using(bucket_id='payment-receipts' and exists(select 1 from public.monthly_payments p where p.receipt_path=name and p.organization_id=public.current_org() and (public.is_admin() or p.player_id=(select player_id from public.profiles where id=auth.uid()))));
create or replace function public.generate_monthly_payments(month_input date) returns integer language plpgsql security definer set search_path=public as $$
declare cfg public.finance_settings%rowtype; inserted integer;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem gerar cobranças'; end if;
  if month_input is null then raise exception 'Informe a competência'; end if;
  select * into cfg from public.finance_settings where organization_id=public.current_org();
  if not found or cfg.monthly_amount is null then raise exception 'Configure o valor mensal antes de gerar cobranças'; end if;
  insert into public.monthly_payments(organization_id,player_id,competence,amount,pix_details)
  select public.current_org(),id,date_trunc('month',month_input)::date,cfg.monthly_amount,cfg.pix_details from public.players where organization_id=public.current_org() and active
  on conflict(organization_id,player_id,competence) do nothing;
  get diagnostics inserted=row_count; return inserted;
end $$;
create or replace function public.submit_payment_receipt(payment_input uuid, path_input text) returns void language plpgsql security definer set search_path=public,storage as $$
begin
  if split_part(path_input,'/',1)<>auth.uid()::text or not exists(select 1 from storage.objects where bucket_id='payment-receipts' and name=path_input) then raise exception 'Comprovante inválido'; end if;
  update public.monthly_payments set receipt_path=path_input,submitted_at=now(),status='SUBMITTED',rejection_reason=null,reviewed_at=null,reviewed_by=null,payment_method=null
    where id=payment_input and organization_id=public.current_org() and player_id=(select player_id from public.profiles where id=auth.uid()) and status in ('PENDING','REJECTED');
  if not found then raise exception 'Cobrança indisponível para envio'; end if;
end $$;
create or replace function public.review_monthly_payment(payment_input uuid, action_input text, reason_input text default null) returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem registrar pagamentos'; end if;
  if action_input not in ('CONFIRM','REJECT','CASH') then raise exception 'Ação inválida'; end if;
  if action_input='REJECT' and length(trim(coalesce(reason_input,'')))=0 then raise exception 'Informe o motivo da rejeição'; end if;
  update public.monthly_payments set status=case when action_input='REJECT' then 'REJECTED' else 'PAID' end,
    reviewed_at=now(),reviewed_by=auth.uid(),payment_method=case when action_input='CASH' then 'CASH' when action_input='CONFIRM' then 'PIX' else null end,
    rejection_reason=case when action_input='REJECT' then trim(reason_input) else null end
  where id=payment_input and organization_id=public.current_org() and ((action_input in ('CONFIRM','REJECT') and status='SUBMITTED') or (action_input='CASH' and status in ('PENDING','SUBMITTED','REJECTED')));
  if not found then raise exception 'Pagamento indisponível para esta ação'; end if;
end $$;
revoke all on function public.generate_monthly_payments(date),public.submit_payment_receipt(uuid,text),public.review_monthly_payment(uuid,text,text) from public;
grant execute on function public.generate_monthly_payments(date),public.submit_payment_receipt(uuid,text),public.review_monthly_payment(uuid,text,text) to authenticated;
