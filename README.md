# Thrive Business Development

*Updated 12/14/26.*

The BD team's hub, and since 12/14/26 the Client Engagement page, both working from the CEO's **2027 Referral Growth Plan**. BD hub: the 2027 plan, Goals & Priorities, county caseload capacity, the leads pipeline, the Shared Leads inbox, County Boards outreach, the newsletter contact list, Klip referral-source trends, and BD deliverables.

**Live URL:** `https://thrive-businessdevelopment.onrender.com` (linked from the Thrive Hub landing page)

## Files

- `index.html`: landing page (entry point)
- `business-development.html`: the dashboard
- `client-engagement.html` (12/14/26): the Director of Client Engagement's working page (role starts 1/1/2027). Replaces the draft organizer that lived outside the ecosystem.
- `goals-2027.js` (12/14/26): shared by both pages. Holds the 2027 growth plan defaults, the partner reviews, the merge-safe save, and the growth plan and partner table displays. Change goals logic here, not in either page.
- `2027 Goals Seed.sql` (12/14/26): run once in Supabase. Creates `goals_2027` and `partner_reviews` (on conflict do nothing). **Not committed to this repo**: it holds the CEO's figures and partner numbers, and everything here is publicly served. Kept off-repo, like the Klip data.
- `connect.html`: the **public** "Connect with Thrive" lead form (the only page here meant for people outside Thrive). Share it as `connect.html?src=<tag>` so each contact shows where it came from. The board overview deck's QR code points to `?src=adamhs-deck`.
- `bd_contacts.sql`: run once in Supabase before the Contacts tab or the public form will work.
- `Klip Insights Move.sql`: run once in Supabase (11/13/26). It puts the Klip referral snapshot into appdata `bd_klip_insights`, so the Referral Insights tab has data.

## 2027 growth plan (shared)

Both pages read and write the same two appdata keys:

- `goals_2027`: the CEO's plan. Monthly community referral and revenue goals, with monthly actuals by source. The five strategies each have an owner, a monthly On track / At risk / Behind status with a corrective-plan note, and monthly targets and actuals. "Before January" checklist: owners and targets are checked automatically; intake source capture and the provider list are ticked by hand. Leading measures from the role proposal sit under each strategy (for example 90-day conversion and first attempt within 48 hours under Strategy 1).
- `partner_reviews`: partner problem-solving rows (BD owns the relationship, Client Engagement brings the numbers). Each row's "match" words pull its numbers from `bd_klip_insights`.

Who owns what: Client Engagement leads Strategy 1 and joins Strategy 3. BD leads Strategies 3 and 4. Strategies 2 and 5 have no owner named yet. Owners are typed on the plan, and the "Suggested" text is only a placeholder.

Counted automatically from `bd_leads` (no typing): provider meetings (activity logged with "Provider meeting" ticked), providers with a confirmed point of contact (the lead's "Point of contact confirmed" box), and new partners (lead status changed to Active Partner that month).

None of the plan's figures are built into the files: they load from Supabase after sign-in.

Saves re-read the key, apply only the change just made, then write, so BD and Client Engagement editing at once don't overwrite each other. Counts only, with no client names or identifiers.

## To-do lists (12/14/26)

Both pages open on a to-do list: what needs the user now, this week, and when they can, each with a button that jumps to the spot. Nothing is typed into it; it's built from the data:

- **BD (Overview tab):** lead follow-ups due or overdue, leads quiet 60+ days, leads with no follow-up date, active partners with no confirmed contact, shared leads and website contacts waiting, newsletter follow-ups, county board follow-ups due, BD goals past their date, top dormant referral sources with no lead, and Strategy 3 and 4 tasks (owner, targets, monthly numbers and status, catch-up plan).
- **Client Engagement (My Day tab):** the daily checklist and numbers, team check-ins due or overdue, problems open two weeks, Getting Started items, Strategy 1 tasks.
- **Both:** partner meetings coming up, passed without an update, or not scheduled.

Reminders set themselves: logging lead activity defaults to "follow up in 14 days"; "Checked in today" on a team sets the next check-in a week out; marking a problem Resolved stamps the date. Reminders only appear when someone opens the page; there are no emails yet.

Each tab has a short "how this works" box; "Got it, hide this" remembers the choice in that browser.

## Client Engagement page

Tabs: My Day (to-do list, checklist, today's numbers), 2027 Goals, Partner Meetings, Team Check-ins, Problems Raised, Getting Started (first 90 days from the 1/1/2027 start, then quarterly checkpoints including June 30), How We Work. Its own working state is in appdata `engagement_organizer`, created on first edit. "Bring in the draft organizer" (Plan tab) imports the old organizer's "Copy backup". Same `org_wide` sign-in as the BD hub.

## Tabs

- **Overview:** 2027 at a Glance (this month's referrals and revenue against goal, Strategy 3 and 4 status, provider meetings, confirmed contacts), then the Goals & Priorities panel (each goal can be tied to the strategy it moves; untied open goals are flagged) (the BD team enters these, key `bd_goals`) above the county caseload/capacity map and table.
- **2027 Growth Plan** (12/14/26): the shared plan; BD's strategies listed first.
- **Partner Meetings** (12/14/26): the shared partner list. Referral Insights rows have "Add to partner review".
- **Leads:** the pipeline (12/14/26: "Point of contact confirmed" box and a "Provider meeting" tick on activity, both counted for Strategy 3) (add, edit, delete; key `bd_leads`) plus the **Shared Leads inbox**. Staff send leads with "Share a Lead" in any hub, and they land in the `bd_lead_submissions` table. For each one, BD can add it to the pipeline, link it to an existing lead, or dismiss it. The submitter sees the outcome in their own hub.
- **Contacts** (11/9/26): the master contact list for the external newsletter.
  - **Website Inbox:** submissions from `connect.html`. For each: add and link to a matching lead, add and create a lead, add to contacts only, or dismiss (spam/duplicates). An email that's already in the list merges into the existing contact.
  - **Follow-up Queue:** contacts flagged by an engagement import. Route to a BD owner (logs activity on the linked lead and sets a follow-up date), add to the pipeline, or mark done.
  - **Quarterly export:** platform-neutral CSV of newsletter-ready contacts only (opted in, or an existing relationship). "New since last export" for routine quarters, "full list" for the first one, plus a do-not-email list for marketing's suppression list.
  - **Engagement import:** upload the platform's contact or activity report after each issue. Matches by email. Clicks and replies go to the Follow-up Queue (opens optional, off by default), and unsubscribes become opted out.
  - **Sync from Leads & County Boards:** copies every lead/board contact with an email into the list as an existing relationship. Re-runnable; existing emails are skipped.
- **County Boards:** all 49 Ohio ADAMH/MHRS boards with outreach tracking and the intro-letter template (key `bd_boards`).
- **Referral Volume:** hidden since 9/10/26. Bulk CSV import for `bd_referrals` lives in Data Hub.
- **Referral Insights:** a read-only Klip referral-source snapshot (9/1/26). Since 11/13/26 it loads from appdata `bd_klip_insights` (`{snapshotDate, rows}`) after sign-in instead of being built into this publicly served file. If that row is missing, the tab shows "—" and names the source. To refresh it, replace that one row with a newer export.
- **Deliverables:** a read-only rollup over Leads for BD accountability.

## Sign-in

Supabase Auth plus the shared `reviewers` table. Only `role = 'org_wide'` gets in, and every org_wide account can both view and edit. Nothing loads before sign-in. Requests send the user's session token, not the anon key.

Standard sign-in card, and the shared account menu (`thrive-hub/shared/thrive-account-menu.js`) in the top bar. Signing out reloads the page, so nothing is left on screen.

## Data

The page uses one shared Supabase project (`fussjixekyhwuromauff`):

- **Reads from `appdata`:** only these keys: `staff`, `pm_overrides`, `pd`, `bd_leads`, `bd_referrals`, `bd_goals`, `bd_boards`, `bd_klip_insights`, `goals_2027`, `partner_reviews`. They refresh every 60 seconds.
- **Writes to `appdata`:** `bd_leads`, `bd_referrals`, `bd_goals`, `bd_boards`, `goals_2027`, `partner_reviews`, using the upsert-with-`on_conflict=key` pattern.
- **Reads and updates `bd_lead_submissions`:** a real table with RLS. Anyone signed in can insert rows and read their own; org_wide can read and update every row.
- **Reads and updates `bd_contacts`:** a real table with RLS. The public (anon) can only **insert** a pending web-form row and can't read anything; org_wide can read, insert and update. No deletes, so opted-out rows keep those emails off future exports.
- **No client-level data:** leads and contacts are organizations and business contacts. The public form tells people not to include anyone's name or health details.

## Deploy

Render Static Site connected to this repo. Leave the build command empty, set the publish directory to the repo root, and add no environment variables. It auto-deploys on push to `main`.

## Gotchas

- `connect.html` posts with a plain `fetch` and the anon key (not supabase-js), so a staff browser that's signed in still submits as the public. Spam guards are a hidden honeypot field and a 3-second minimum; there's no rate limit, so watch the Website Inbox and use Dismiss.
- Newsletter permission values: `opted_in` (form box checked, or told BD yes), `existing_relationship` (synced business contact; send with an unsubscribe link), `not_asked` (form box unchecked; never exported), `opted_out` (never exported).

- `bd_leads` is saved as a single array. If two people edit leads at the same moment, the last save wins. That's fine for one BD lead. Move it to a real table if the team grows.
- Organization matching (Leads ↔ Klip ↔ inbox) uses `orgNamesMatch()`/`normOrgName()`, which compares normalized names word by word. There's no shared Organization table yet.
- Nothing about staff is built into this file (11/13/26). The old `PROVIDER_MAP_DATA` seed is empty; staff city/county/zip come from the live roster and `pm_overrides` (filled by the 11/11 Roster Backfill). The one-time `LEADS_SEED`/`REFERRALS_SEED` lists are removed too, since `bd_leads` is live.
- Still built in: `MGR` (manager names and programs) and `OHIO_BOARDS` (the public county-board roster).

