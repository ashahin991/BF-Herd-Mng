# HerdBook — Dairy Herd Manager

HerdBook is a private, offline-first record book for a dairy herd. It runs entirely in the
browser and stores every animal and record in a local database on your own device. No account,
no server and no internet connection are needed after the first load.

## What it does

| Area | What you can record |
| --- | --- |
| **Animals** | Tag, name, breed, sex, category, editable sub-category, pen number, birth date, dam/sire, status, photo and notes |
| **Milk** | Morning, noon, evening or daily-total yield per cow, with daily trend chart |
| **Health** | Vaccinations, treatments, illness, checkups, deworming, surgery, medicine withdrawal dates and costs |
| **Breeding** | Heats, natural service, AI, pregnancy checks, calvings and abortions, with automatic due dates |
| **Weights** | Weigh-ins, body condition score and a growth curve per animal |
| **Feed & costs** | Feed rations and purchases, plus farm expenses by category |
| **Reports** | Milk totals and averages, cost per litre, top cows, herd composition, reproduction and health summaries, CSV exports |
| **Dashboard** | Herd size, milk today, pregnancies, 7-day average, recent activity, withdrawal and calving alerts |

Everything is editable. Records can be corrected or deleted, and deleting an animal also removes
its related records after confirmation. A **sample herd** can be loaded from Settings to explore
the app before entering real data.

## Requirements

- Windows, macOS or Linux with a current Chrome, Edge, Firefox or Safari.
- [Node.js 20 or newer](https://nodejs.org/) for development and building (only needed on the
  computer where you build or edit the app).

## Run it on your computer

Open a terminal in this folder and run:

```bash
npm install     # first time only
npm run dev
```

The terminal prints a local address such as `http://localhost:5173`. Open it in your browser.

> On Windows, if PowerShell blocks `npm` with a script execution error, run the same commands in
> **Command Prompt** (`cmd`) instead, or use `cmd /c "npm run dev"`.

## Build a production copy

```bash
npm run build
npm run preview
```

`npm run build` writes a self-contained app to the `dist` folder. `npm run preview` serves it so
you can test the real production build.

To share the app without a server, host the **contents of `dist`** on any static host (for example
GitHub Pages, Netlify, Cloudflare Pages or an internal web server). Because the app uses hash
routing, it also works when opened from a sub-folder.

## Install it like an app (recommended)

1. Open the app in Chrome or Edge.
2. Choose **Install app** in the address bar or browser menu.
3. On iPhone/iPad, open it in Safari and use **Share → Add to Home Screen**.

The installed app opens full-screen, keeps working without internet and appears in your normal
app list. The first visit must be online so the service worker can cache the app.

## Your data and backups

- Data lives in **IndexedDB** in your browser, on this device only.
- Clearing browser site data, using a different browser profile, or "private/incognito" mode can
  erase or hide the data.
- Export a backup regularly from **Settings → Backup & restore**. A backup is one JSON file with
  every animal and record plus your farm settings.
- Import that file on another device (or after a reinstall) to restore everything. Restoring
  replaces the current data, so export first if you are unsure.

There is no automatic cloud sync. If you want data on two devices, move backups between them.

## Settings

- Farm name (shown in the sidebar and on the dashboard).
- Currency code, used for every money value (for example `USD`, `EUR`, `EGP`, `KES`).
- Milk unit label, used wherever milk quantities are displayed (default `L`).
- Animal sub-categories: add, rename or delete them from **Settings → Animal sub-categories**,
  or from the **Sub-categories** button on the Animals page. Renaming updates every animal that
  uses the name; deleting sets those animals back to “Not set”.
- Backup export/import, sample herd loader and a "clear all data" action that requires typing
  `DELETE`.

## Project structure

```text
src/
  main.tsx              App entry point and router
  App.tsx               Route table
  styles.css            Complete design system and responsive layout
  types.ts              All data types (single source of truth)
  constants.ts          Label lists for dropdowns
  settings.tsx          Farm settings context (localStorage)
  db/
    db.ts               Dexie/IndexedDB schema and cascade helpers
    seed.ts             Demo herd generator
  utils/
    date.ts             ISO date helpers
    format.ts           Number, money and unit formatting
    repro.ts            Pregnancy/calving state calculations
    backup.ts           JSON backup, restore and CSV export
    image.ts            Photo resizing before saving
  components/           Shared UI (layout, modal, fields, cards, badges…)
  pages/                One file per feature area
public/                 Icons and favicon
```

## Data model

Seven IndexedDB tables are defined in `src/db/db.ts`:

`animals`, `health`, `breeding`, `weights`, `milk`, `feed`, `expenses`

Each record has a string `id` and a `createdAt` timestamp. Records that belong to an animal use
`animalId`. Farm settings are stored separately in `localStorage` under `herdbook.settings.v1`.

## Extending the app

- **Add a field:** add it to the matching interface in `src/types.ts`, add an input in the page form,
  then include it in the save payload and CSV export. IndexedDB stores extra fields without a
  migration, so this is safe for existing data.
- **Add a new module:** create a page in `src/pages`, add a route in `src/App.tsx`, add a nav item in
  `src/components/Layout.tsx`, and create a table in `src/db/db.ts` (bump the Dexie version).
- **Change look and feel:** edit the CSS variables at the top of `src/styles.css` (colours, radius,
  font). All components follow those tokens.
- **Add a report:** extend `src/pages/Reports.tsx`; the date range, CSV export helpers and chart
  components are already available.

After changes, run `npm run typecheck` and `npm run build` to confirm everything still compiles.

## Notes

- Dates are stored as `YYYY-MM-DD` strings, so sorting and filtering are timezone-safe.
- Money is formatted with `Intl.NumberFormat`; unsupported currency codes fall back to a plain
  prefix instead of crashing.
- Photos are resized in the browser before being stored, which keeps backups small.
- The app is a Progressive Web App built with Vite and `vite-plugin-pwa`. The service worker is
  generated automatically during `npm run build`.
