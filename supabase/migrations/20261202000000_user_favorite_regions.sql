-- POWDERLINE favourites: one row per account and region, shared by PWA / Android / PC web.
-- A removed favourite stays as is_favorite = false (an offline removal must win over an older addition elsewhere).
create table public.user_favorite_regions (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  region_id text not null references public.powderline_regions(id) on delete cascade,
  is_favorite boolean not null,
  updated_at timestamptz not null,
  primary key (user_id, region_id)
);

alter table public.user_favorite_regions enable row level security;
create policy "user_favorite_regions_select_own" on public.user_favorite_regions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "user_favorite_regions_insert_own" on public.user_favorite_regions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "user_favorite_regions_update_own" on public.user_favorite_regions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "user_favorite_regions_delete_own" on public.user_favorite_regions for delete to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.user_favorite_regions from public, anon, authenticated;
grant select, insert, update, delete on public.user_favorite_regions to authenticated;

-- Stores the device's changes and returns every row of the account. Last write wins per region; a device clock in the
-- future is capped at now(). Unknown regions and incomplete items are ignored. Security invoker: RLS applies.
create function public.merge_user_favorites(p_items jsonb)
returns setof public.user_favorite_regions language plpgsql volatile security invoker set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'sign-in required' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 200 then
    raise exception 'invalid items' using errcode = '22023';
  end if;
  insert into public.user_favorite_regions as f (user_id, region_id, is_favorite, updated_at)
  select distinct on (x.region_id) (select auth.uid()), x.region_id, x.is_favorite, least(x.updated_at, now())
  from jsonb_to_recordset(p_items) as x(region_id text, is_favorite boolean, updated_at timestamptz)
  join public.powderline_regions r on r.id = x.region_id
  where x.is_favorite is not null and x.updated_at is not null
  order by x.region_id, x.updated_at desc
  on conflict (user_id, region_id) do update set is_favorite = excluded.is_favorite, updated_at = excluded.updated_at
  where excluded.updated_at > f.updated_at;
  return query select * from public.user_favorite_regions f where f.user_id = (select auth.uid());
end;
$$;
revoke all on function public.merge_user_favorites(jsonb) from public, anon;
grant execute on function public.merge_user_favorites(jsonb) to authenticated;
