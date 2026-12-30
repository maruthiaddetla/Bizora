-- Bizora: record owner consent on private listing contacts.
-- Additive. Does not expose contacts on public reads.
-- Enquiry email routing uses the existing listing_seller_contacts.email field.

alter table public.listing_seller_contacts
  add column if not exists owner_consent_at timestamptz,
  add column if not exists owner_consent_by uuid references auth.users (id) on delete set null;

comment on column public.listing_seller_contacts.owner_consent_at is
  'When the listing creator confirmed the private contact may receive enquiries and be shared after qualification.';
comment on column public.listing_seller_contacts.owner_consent_by is
  'Authenticated user who recorded owner consent for this listing contact.';

-- Keep revision approval copying the new consent columns with the private contact.
create or replace function public.approve_listing_edit_revision(p_revision_id uuid)
returns public.businesses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_revision public.businesses;
  v_published public.businesses;
  v_uid uuid := auth.uid();
  v_contact public.listing_seller_contacts%rowtype;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'admin authentication required';
  end if;

  select * into v_revision
  from public.businesses
  where id = p_revision_id
  for update;

  if not found then
    raise exception 'revision not found';
  end if;

  if v_revision.status is distinct from 'pending' then
    raise exception 'only pending revisions can be approved';
  end if;

  if v_revision.supersedes_id is null then
    raise exception 'listing is not an edit revision';
  end if;

  select * into v_published
  from public.businesses
  where id = v_revision.supersedes_id
  for update;

  if not found then
    raise exception 'published listing not found';
  end if;

  if v_published.status is distinct from 'published' then
    raise exception 'target listing is no longer published';
  end if;

  if v_published.seller_id is distinct from v_revision.seller_id then
    raise exception 'revision seller does not match published listing';
  end if;

  delete from public.business_images
  where business_id = v_published.id;

  update public.business_images
  set business_id = v_published.id
  where business_id = v_revision.id;

  update public.businesses
  set
    title = v_revision.title,
    description = v_revision.description,
    asking_price = v_revision.asking_price,
    annual_revenue = v_revision.annual_revenue,
    annual_profit = v_revision.annual_profit,
    ebitda = v_revision.ebitda,
    established_year = v_revision.established_year,
    employees = v_revision.employees,
    category_id = v_revision.category_id,
    state_id = v_revision.state_id,
    district_id = v_revision.district_id,
    city_id = v_revision.city_id,
    locality_id = v_revision.locality_id,
    locality_name = v_revision.locality_name,
    reason_for_sale = v_revision.reason_for_sale,
    listing_type = v_revision.listing_type,
    space_type = v_revision.space_type,
    listing_purpose = v_revision.listing_purpose,
    monthly_rent = v_revision.monthly_rent,
    security_deposit = v_revision.security_deposit,
    area_sqft = v_revision.area_sqft,
    floor = v_revision.floor,
    parking_spaces = v_revision.parking_spaces,
    furnished = v_revision.furnished,
    lease_term_months = v_revision.lease_term_months,
    available_from = v_revision.available_from,
    business_usage = v_revision.business_usage,
    reviewed_at = now(),
    reviewed_by = v_uid,
    rejection_reason = null,
    updated_at = now()
  where id = v_published.id
  returning * into v_published;

  -- Merge private contact from revision onto published (if revision has a row)
  select * into v_contact
  from public.listing_seller_contacts
  where business_id = v_revision.id;

  if found then
    insert into public.listing_seller_contacts as c (
      business_id,
      contact_name,
      mobile_e164,
      email,
      contact_type,
      sharing_authorised,
      owner_consent_at,
      owner_consent_by
    )
    values (
      v_published.id,
      v_contact.contact_name,
      v_contact.mobile_e164,
      v_contact.email,
      v_contact.contact_type,
      v_contact.sharing_authorised,
      v_contact.owner_consent_at,
      v_contact.owner_consent_by
    )
    on conflict (business_id) do update
    set
      contact_name = excluded.contact_name,
      mobile_e164 = excluded.mobile_e164,
      email = excluded.email,
      contact_type = excluded.contact_type,
      sharing_authorised = excluded.sharing_authorised,
      owner_consent_at = excluded.owner_consent_at,
      owner_consent_by = excluded.owner_consent_by,
      updated_at = now();
  end if;

  -- Cascades listing_seller_contacts for the revision row
  delete from public.businesses where id = v_revision.id;

  return v_published;
end;
$$;

revoke all on function public.approve_listing_edit_revision(uuid) from public;
grant execute on function public.approve_listing_edit_revision(uuid) to authenticated;
