set local lock_timeout = '5s';
set local statement_timeout = '30s';
alter table public.price_audit_log drop constraint price_audit_log_changed_by_fkey;
alter table public.price_audit_log add constraint price_audit_log_changed_by_fkey foreign key (changed_by) references auth.users(id) on delete set null;
