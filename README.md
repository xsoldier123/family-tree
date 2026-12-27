# FamilyBook

A zero-cost, modern family & friends information management web application built with **Vite + React**, **Tailwind CSS v3**, **React Router v6**, **lucide-react**, **pedigree-tree**, and **Supabase (Free Tier)**.

Store profiles, birthdays, photos, notes, and relationships—and visualize your family tree with zero paid services.

## Features

- **Dashboard (`/`)**: Summary stats (Total People, Family, Friends, Others), the 5 most recently added people, and quick actions.
- **People Directory (`/persons`)**: Client-side search by name, category filter (`All`, `Family`, `Friend`, `Other`), responsive card grid with photos or initials avatars.
- **Add / Edit Person (`/persons/new`, `/persons/:id/edit`)**: Full CRUD with Supabase Storage photo upload (`photos` bucket), live preview, validation, and error handling.
- **Person Detail (`/persons/:id`)**: Profile details, calculated age, notes, linked relationships (parent, child, spouse, sibling, friend), Edit/Delete with confirmation dialog, and an "Add Relationship" modal.
- **Family Tree (`/tree`)**: Visualizes `family`-category members and `parent` relationships using `pedigree-tree` (with a built-in nested-div tree fallback if needed).
- **Relationships (`/relationships`)**: Link any two people with `parent`, `spouse`, `sibling`, or `friend` relationships, view them in a table, and delete entries with confirmation.

## Tech Stack (100% Free Tier)

- **Frontend**: Vite + React 18 (JavaScript)
- **Styling**: Tailwind CSS v3 (via PostCSS)
- **Routing**: React Router v6
- **Icons**: `lucide-react`
- **Family Tree**: `pedigree-tree`
- **Database & Storage**: Supabase (Free Tier)
- **Version Control**: GitHub
- **Hosting**: Vercel (Hobby / Free Tier)

## Project Structure

```text
familybook/
├── .env.example
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vercel.json
├── vite.config.js
├── supabase/
│   └── schema.sql
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── index.css
    ├── lib/
    │   ├── supabase.js
    │   └── formatters.js
    ├── hooks/
    │   ├── usePersons.js
    │   └── useRelationships.js
    ├── components/
    │   ├── Avatar.jsx
    │   ├── Layout.jsx
    │   ├── PersonCard.jsx
    │   ├── RelationshipModal.jsx
    │   └── ConfirmDialog.jsx
    └── pages/
        ├── Dashboard.jsx
        ├── PersonsList.jsx
        ├── PersonForm.jsx
        ├── PersonDetail.jsx
        ├── FamilyTree.jsx
        └── Relationships.jsx
```

---

## 1. Supabase Project Setup

1. Go to [https://supabase.com](https://supabase.com) and create a free account (or sign in).
2. Click **New Project**.
3. Choose an organization, enter a project name (e.g., `familybook`), set a strong database password, and pick the region closest to you.
4. Wait ~1–2 minutes for the project to finish provisioning.
5. Navigate to **Project Settings → API** and copy:
   - **Project URL** (must end with `.supabase.co`, e.g., `https://abcdefghijklmno.supabase.co` — **never** append `/rest/v1/` or any path)
   - **anon / public key**

---

## 2. Run the SQL Schema

1. In your Supabase dashboard, open **SQL Editor → New query**.
2. Open [`supabase/schema.sql`](./supabase/schema.sql), copy its entire contents, paste it into the editor, and click **Run**.

This creates:
- `persons` table
- `relationships` table
- Helpful indexes + duplicate-edge guard
- Row Level Security (RLS) enabled on both tables with permissive `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies for the `anon` role
- The public `photos` storage bucket and permissive `anon` storage policies

> **Note:** Since this is a personal/family app with no auth required, anyone who has your URL and anon key can read and modify records. Do not store sensitive secrets or passwords in the `notes` field.

---

## 3. Storage Bucket Verification / Manual Creation

`supabase/schema.sql` already creates the `photos` bucket automatically. To verify it (or create it manually if you prefer the UI):

1. Open **Storage** in the Supabase sidebar.
2. Confirm a bucket named **`photos`** exists and is marked **Public**.
3. If it does not exist, click **New bucket**:
   - **Name**: `photos`
   - **Public bucket**: ON
   - Click **Create bucket**
4. Then re-run section `4.` of `supabase/schema.sql` so the `anon` upload/read/update/delete policies apply to `storage.objects`.

---

## 4. Local Development

1. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and fill in your real values:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-real-anon-key
   ```
   > **Common bug:** `VITE_SUPABASE_URL` must end with `.supabase.co` — do **not** include `/rest/v1/` or a trailing path.

2. Install dependencies:
   ```bash
   npm install
   ```
   *(If you use `pnpm`, `pnpm install` works identically.)*

3. Start the dev server:
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite (typically `http://localhost:5173`).

4. Build for production and preview locally:
   ```bash
   npm run build
   npm run preview
   ```

---

## 5. Push to GitHub

1. Create a new empty repository on [https://github.com/new](https://github.com/new) named `familybook`.
2. Double-check that `.env` is ignored (it is already listed in `.gitignore`).
3. Push your code:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: FamilyBook app"
   git branch -M main
   git remote add origin https://github.com/<your-username>/familybook.git
   git push -u origin main
   ```

---

## 6. Deploy to Vercel + Environment Variables

1. Go to [https://vercel.com](https://vercel.com) and sign in with GitHub.
2. Click **Add New… → Project** and import your `familybook` repository.
3. Keep the detected settings:
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Under **Environment Variables**, add both keys:
   - `VITE_SUPABASE_URL` = `https://your-project-ref.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `your-real-anon-key`
5. Click **Deploy**.

`vercel.json` is already included with an SPA rewrite so refreshing routes like `/persons`, `/tree`, or `/relationships` works cleanly without 404 errors.

---

## 7. Keep Supabase Free Tier from Pausing

Supabase free-tier projects automatically pause after **7 days of inactivity**. You have two free ways to keep your project active:

### Option A: Automated Daily Ping with GitHub Actions (Recommended)

1. In your GitHub repo, go to **Settings → Secrets and variables → Actions** and add:
   - `SUPABASE_URL` (e.g., `https://your-project-ref.supabase.co`)
   - `SUPABASE_ANON_KEY` (your anon key)
2. Create `.github/workflows/keep-supabase-alive.yml`:
   ```yaml
   name: Keep Supabase Alive

   on:
     schedule:
       # Runs once daily at 06:00 UTC
       - cron: "0 6 * * *"
     workflow_dispatch:

   jobs:
     ping:
       runs-on: ubuntu-latest
       steps:
         - name: Query persons table
           run: |
             curl -sf "${{ secrets.SUPABASE_URL }}/rest/v1/persons?select=id&limit=1" \
               -H "apikey: ${{ secrets.SUPABASE_ANON_KEY }}" \
               -H "Authorization: Bearer ${{ secrets.SUPABASE_ANON_KEY }}" > /dev/null
   ```
3. Commit and push the file. You can trigger it once manually from the **Actions** tab to verify it succeeds.

### Option B: Manual Ping

Once every few days, simply open your deployed FamilyBook app (loading the Dashboard queries Supabase) or run:

```bash
curl -s "https://your-project-ref.supabase.co/rest/v1/persons?select=id&limit=1" \
  -H "apikey: your-real-anon-key" \
  -H "Authorization: Bearer your-real-anon-key"
```

---

## Relationship Semantics

- **`parent`**: Stored as `person_id = child`, `related_id = parent`. On a person's detail page, parents appear as **Parent** and children appear as **Child**.
- **`spouse`, `sibling`, `friend`**: Treated symmetrically. One row links both people, duplicate reverse rows are prevented, and both profiles show the relationship.
- **Family Tree (`/tree`)**: Displays only persons with `category = 'family'` connected via `relation_type = 'parent'` edges. People with no parent edge in the family category appear as roots.
