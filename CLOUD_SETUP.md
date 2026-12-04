# Automatic online saving (one-time setup, about 10 minutes)

After this, Gary signs in once with his email (no password: he clicks a link in an email). From then on every change he makes saves online automatically, privately, and comes back on any computer or phone, even if the browser is cleared. Until this is set up, the site saves in the browser only.

## 1. Create the free database
1. Go to **supabase.com** and sign up (free).
2. **New project**: name `ilc-planner`, choose a strong database password (store it safely), region **West EU (London)**. Wait about 2 minutes.

## 2. Create the table and its privacy rules
In the project, open **SQL Editor → New query**, paste everything below, and click **Run**:

```sql
create table if not exists public.planner_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.planner_state enable row level security;
-- each person can only ever see and change their own saved plan
create policy "read own plan"   on public.planner_state for select using (auth.uid() = user_id);
create policy "insert own plan" on public.planner_state for insert with check (auth.uid() = user_id);
create policy "update own plan" on public.planner_state for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own plan" on public.planner_state for delete using (auth.uid() = user_id);
```

## 3. Tell the database where the website lives
**Authentication → URL Configuration**:
- **Site URL**: the website address, for example `https://ilovecoffeeuk.github.io/`
- **Redirect URLs**: add the same address.

(Email sign-in is switched on by default under **Authentication → Providers → Email**.)

## 4. Connect the website
**Project Settings → API** (or **Data API**): copy the **Project URL** and the **publishable** key (`sb_publishable_…`; older projects show an **anon public** key starting `eyJ…`, which also works). This key is designed to be public: the privacy rules in step 2 protect the data.

On GitHub, open **`index.html`** → the pencil (Edit) → press Ctrl+F (Cmd+F on a Mac) and search for `CLOUD_CONFIG`. Replace

```
const CLOUD_CONFIG = {"url": "", "anonKey": ""};
```

with your two values, for example

```
const CLOUD_CONFIG = {"url": "https://abcdefgh.supabase.co", "anonKey": "eyJhbGciOi..."};
```

and click **Commit changes**. Do the same in `src/cloud-config.json`, so future rebuilds keep it.

**Never use or share the secret key** (`sb_secret_…` or `service_role`): the website does not need it.

## 5. Check it (2 minutes)
1. Open the website. The menu shows **Keep your plan safe**. Type your email and click **Email me a sign-in link**.
2. Click the link in the email. The site opens and the menu shows **✓ Saving automatically**.
3. Change something (for example bookings on Plan the year), then open the website in another browser or on your phone, sign in the same way: the change is there, with "Welcome back: your saved plan is restored."

## 6. Optional: only your team can create accounts
Once Gary and the team have signed in once, go to **Authentication → Sign In / Providers** and switch off **Allow new users to sign up**. Existing people keep signing in normally.

## Good to know
- **Free projects pause after 7 days without activity.** The workflow `.github/workflows/keep-database-awake.yml` sends a tiny request every day so this never happens. GitHub may switch scheduled workflows off after 60 days without any change to the repository: it emails the owner, and one click in the Actions tab turns it back on.
- **The data is stored in London.** Only the signed-in person can read their own plan, as set by the rules in step 2. Supabase is GDPR-compliant; mention in ILC's privacy notice that the planner stores plan data with Supabase.
- If the sign-in session expires (for example Safari clears it), the plan is **not** lost: Gary signs in again with the email link and everything returns.
