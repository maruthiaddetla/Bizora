# Buyer protection — information transparency labels (proposed)

## Goal

Support three listing information labels without misleading buyers:

1. **Owner Provided** — information supplied by the listing owner.
2. **Document Checked** — supporting documentation has been reviewed by Bizora.
3. **Independently Verified** — a specific verification process has been completed and recorded.

## Current schema reality

- `businesses.is_verified` is a legacy **boolean** (column retained; no public buyer meaning).
- Public “Verified” badge removed from listing detail and seller preview.
- Admin listing review may show `Legacy flag: is_verified` for internal visibility only.
- Sellers cannot set `is_verified` (DB trigger / seller guards).
- There is **no** admin workflow that records which documents were checked, by whom, or what “verified” means.
- Uploaded images/files are not evidence of authenticity by themselves.

## Why this phase does not ship live Document Checked / Independently Verified badges

Assigning those labels without an authorised admin recording process would create misleading verification claims. Automatic assignment from uploads is unsafe.

## Proposed future implementation (not applied)

1. Additive migration (only when approved), for example:
   - `information_assurance_level text` with check:
     `owner_provided | document_checked | independently_verified`
   - default `owner_provided`
   - optional `assurance_notes`, `assurance_set_by`, `assurance_set_at`
2. Admin-only UI to set level with required reason/audit log.
3. Public UI shows label copy that matches the recorded level only.
4. Keep the binary `is_verified` column internal-only (public badge already retired).
5. Never set Document Checked or Independently Verified from seller actions or file upload alone.

## Interim behaviour (this change set)

- Due diligence disclaimer page + listing notices + enquiry acknowledgement.
- Public “Verified” badge removed; admin may see a clearly labeled legacy internal flag.
- No new migration.
