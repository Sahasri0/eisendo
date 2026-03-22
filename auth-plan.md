# EisenDo — Auth & Account Management Plan
> Google/Email OAuth onboarding + username setup + account settings — Play Store security standard

---

## What We're Building

| Feature | Description |
|---|---|
| Google Sign-In | One-tap OAuth via Supabase |
| Email Sign-In | Magic link (passwordless) — no password to leak |
| Username setup | Onboarding step after first sign-in |
| Account settings | Change username, sign out, delete account |
| Security hardening | PKCE, RLS audit, JWT RS256, MFA-ready |

---

## Phase A — Google & Email OAuth

### Task A.1 — Enable Google OAuth in Supabase
1. Go to Supabase Dashboard → Authentication → Providers → Google → Enable
2. In Google Cloud Console:
   - Create OAuth 2.0 Client ID (type: Web application)
   - Authorized JavaScript origins: `https://yourdomain.com` + `http://localhost:3000`
   - Authorized redirect URI: copy exact URL from Supabase Google provider page
3. Paste Client ID + Secret back into Supabase
4. **Important:** Create SEPARATE OAuth clients for dev and production — never share credentials across environments

### Task A.2 — Enable Magic Link (email, passwordless)
- Supabase Dashboard → Authentication → Providers → Email → enable "Magic Links"
- Disable email+password sign-in (reduces attack surface — magic links only)
- Configure email templates in Supabase Dashboard → Authentication → Email Templates

### Task A.3 — Implement PKCE flow (mandatory for mobile/Play Store)
- Use `flowType: 'pkce'` in your Supabase client init:
  ```js
  createClient(url, key, {
    auth: {
      flowType: 'pkce',
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
    }
  })
  ```
- PKCE prevents auth code interception attacks — required for Play Store apps

### Task A.4 — Configure nonce for Google Sign-In
- Generate a random nonce per login attempt
- Hash it with SHA-256, send hashed version to Google, raw version to Supabase
- This prevents replay attacks on Google ID tokens

### Task A.5 — Login screen UI
- "Continue with Google" button (use official Google Sign-In branding — required by Google's policy)
- "Continue with Email" → magic link flow
- No password field
- Link to Privacy Policy and Terms of Service (required for Play Store)

**DONE when:** User can sign in with Google or email magic link and land in the app

---

## Phase B — Username Onboarding Flow

### Task B.1 — Detect first-time users
- After auth callback, check if `profiles.username` is null/empty
- If null → redirect to `/onboarding/username` before letting user into the app
- If set → go straight to `/home`

### Task B.2 — Username setup screen
- Single screen: "What should we call you?"
- Input field for username (display name)
- Validation rules:
  - 3–30 characters
  - Alphanumeric + underscores only
  - No spaces
  - Check uniqueness against `profiles` table in real-time (debounced)
- On submit → write to `profiles.username` → redirect to `/home`

### Task B.3 — Username uniqueness in DB
Run this SQL in Supabase:
```sql
-- Add username column with unique constraint
alter table profiles add column if not exists username text unique;
alter table profiles add column if not exists email text;

-- Index for fast uniqueness checks
create unique index if not exists profiles_username_idx on profiles(lower(username));

-- Function to check username availability (callable from client)
create or replace function is_username_available(uname text)
returns boolean as $$
  select not exists (
    select 1 from profiles where lower(username) = lower(uname)
  );
$$ language sql security definer;
```

**DONE when:** Every new user is forced through username setup exactly once before accessing the app

---

## Phase C — Account Settings Screen

### Task C.1 — Settings screen UI
Build a Settings screen accessible from the Profile page with these sections:

**Account**
- Change username
- Email address (display only, from auth provider)

**Security**
- Sign out of this device
- Sign out of all devices
- Enable Two-Factor Authentication (scaffold for future)

**Danger Zone**
- Delete my account (with confirmation dialog)

### Task C.2 — Change username
- Pre-fill current username
- Same validation as onboarding (uniqueness check, format rules)
- On save → update `profiles.username`
- Show success/error toast

### Task C.3 — Sign out
```js
// Sign out current device
await supabase.auth.signOut({ scope: 'local' })

// Sign out ALL devices (revokes all refresh tokens)
await supabase.auth.signOut({ scope: 'global' })
```
- "Sign out" in settings = local scope
- Add a "Sign out everywhere" option for security-conscious users
- After sign out → redirect to login screen, clear all local state

### Task C.4 — Delete account
This requires a Supabase Edge Function (cannot be done from client with anon key):

```js
// supabase/functions/delete-account/index.ts
// Uses service role key (server-side only — NEVER expose to client)
const { error } = await adminClient.auth.admin.deleteUser(userId)
```

- Client calls Edge Function with user's JWT
- Edge Function verifies JWT, then deletes user with admin client
- Cascade deletes all their data via FK constraints (already set up in Phase 1)
- Show confirmation dialog: "This cannot be undone. All your tasks and data will be deleted."

**DONE when:** User can change username, sign out (single/all devices), and delete their account

---

## Phase D — Security Hardening (Play Store Standard)

### Task D.1 — Upgrade JWT signing to RS256
- Supabase Dashboard → Settings → API → JWT Settings
- Switch from HS256 to RS256 (asymmetric)
- This is required if you ever expose tokens to third parties or implement MCP auth

### Task D.2 — Audit all RLS policies
Run this query to find any tables WITHOUT RLS enabled:
```sql
select schemaname, tablename
from pg_tables
where schemaname = 'public'
  and tablename not in (
    select tablename from pg_policies where schemaname = 'public'
  );
```
Any table returned = exposed. Fix before going live.

### Task D.3 — Restrict policies to authenticated users only
Update all policies to explicitly check `auth.role() = 'authenticated'`:
```sql
-- Example: tighten tasks policy
drop policy if exists "Users can manage own tasks" on tasks;
create policy "Users can manage own tasks"
  on tasks for all
  using (auth.role() = 'authenticated' and auth.uid() = user_id)
  with check (auth.role() = 'authenticated' and auth.uid() = user_id);
```

### Task D.4 — Separate environments
- Create a separate Supabase project for production
- Never use production keys in development
- Store prod keys only in GitHub Secrets / CI environment
- Development: `REACT_APP_SUPABASE_URL_DEV` / Production: `REACT_APP_SUPABASE_URL`

### Task D.5 — Rate limiting & abuse prevention
In Supabase Dashboard → Authentication → Rate Limits:
- Set sign-up rate limit (e.g. 5/hour per IP)
- Set OTP/magic link rate limit (e.g. 3/hour per email)
- Enable email confirmation (users must verify email before accessing app)

### Task D.6 — Audit log table
```sql
create table audit_log (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id),
  action text not null,  -- 'username_changed', 'signed_out_all', 'account_deleted'
  metadata jsonb,
  created_at timestamp with time zone default now()
);

alter table audit_log enable row level security;

-- Users can only read their own audit log
create policy "Users can view own audit log"
  on audit_log for select using (auth.uid() = user_id);

-- Only server (Edge Functions) can insert
-- No insert policy for authenticated role = client cannot write directly
```

### Task D.7 — Never expose service role key
- Service role key = full database access, bypasses all RLS
- Only use it in Supabase Edge Functions (server-side)
- Never in React app, never in `.env` files committed to git
- Rotate it immediately if ever accidentally exposed

**DONE when:** RLS audit passes, environments are separated, rate limits are set

---

## Phase E — Play Store Readiness

### Task E.1 — Wrap in Capacitor (React → Android)
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init EisenDo com.yourname.eisendo
npm run build
npx cap add android
npx cap sync
```

### Task E.2 — Google Sign-In for Android
- Android OAuth requires a separate OAuth Client ID (type: Android) in Google Cloud Console
- SHA-1 fingerprint of your keystore is required
- Add Android client ID to Supabase alongside the web client ID (comma-separated)

### Task E.3 — Secure token storage on device
- Install `@capacitor-community/secure-storage` or use `@ionic/storage` with encryption
- Never store tokens in localStorage on mobile — use the device's secure keychain
- Supabase JS client handles this automatically when `persistSession: true` is set

### Task E.4 — Play Store requirements checklist
- [ ] Privacy Policy URL (required — link in app + Play Console)
- [ ] Terms of Service URL
- [ ] Account deletion option visible in app (required since 2024)
- [ ] Data safety form in Play Console (declare what data you collect)
- [ ] Target SDK 34+ (Android 14)
- [ ] 64-bit APK/AAB

---

## SQL Commands to Run Now

Run these in Supabase SQL Editor to support this plan:

```sql
-- 1. Add username + email to profiles
alter table profiles add column if not exists username text unique;
alter table profiles add column if not exists email text;
create unique index if not exists profiles_username_idx on profiles(lower(username));

-- 2. Username availability check function
create or replace function is_username_available(uname text)
returns boolean as $$
  select not exists (
    select 1 from profiles where lower(username) = lower(uname)
  );
$$ language sql security definer;

-- 3. Audit log table
create table if not exists audit_log (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete set null,
  action text not null,
  metadata jsonb,
  created_at timestamp with time zone default now()
);
alter table audit_log enable row level security;
create policy "Users can view own audit log"
  on audit_log for select using (auth.uid() = user_id);

-- 4. Tighten all existing RLS policies
drop policy if exists "Users can manage own tasks" on tasks;
create policy "Users can manage own tasks"
  on tasks for all
  using (auth.role() = 'authenticated' and auth.uid() = user_id)
  with check (auth.role() = 'authenticated' and auth.uid() = user_id);

drop policy if exists "Users can view own profile" on profiles;
drop policy if exists "Users can update own profile" on profiles;
drop policy if exists "Users can insert own profile" on profiles;
create policy "Users can read own profile"
  on profiles for select using (auth.role() = 'authenticated' and auth.uid() = id);
create policy "Users can update own profile"
  on profiles for update using (auth.role() = 'authenticated' and auth.uid() = id);
create policy "Users can insert own profile"
  on profiles for insert with check (auth.role() = 'authenticated' and auth.uid() = id);
```

---

## Status Tracker

| Phase | Status |
|---|---|
| Phase A — Google & Email OAuth | ⬜ NOT STARTED |
| Phase B — Username Onboarding | ⬜ NOT STARTED |
| Phase C — Account Settings | ⬜ NOT STARTED |
| Phase D — Security Hardening | ⬜ NOT STARTED |
| Phase E — Play Store Readiness | ⬜ NOT STARTED |
