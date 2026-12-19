# Brévan OS frontend handoff

Use the branch `codex/four-roles`. The app and pitch are in the same checkout. Keep voice work on its existing branch.

## Windows PowerShell

From the repository root with Node 24 and Python 3 installed, run the following for a local development session.

```powershell
npm ci
py -3 scripts/terrain.py
py -3 scripts/desk.py
$env:TERRAIN_DEMO = "1"
npm run dev
```

Open the address printed by Next.js. The Python scripts generate local data files. Do not commit generated state or expose this development instance publicly. Run `npm run lint`, `npm test` and `npm run build` before integration.

## Where to edit

- Start in `src/app/page.tsx` for role switching, routing and shared jobs. See `src/app/shared.ts` for navigation.
- Edit `Home.tsx`, `Dispatch.tsx`, `Geo.tsx`, `Terrain.tsx`, `Mobile.tsx`, `Desk.tsx` and their CSS modules in `src/app`.
- Check a repair from customer request through dispatch, technician report, office quote and customer acceptance. Reload after acceptance.
- Open `pitch/Brevan.html` directly for the self-contained English pitch. Edit `pitch/index.html` and run `python pack.py` from the pitch folder to rebuild it. The English demo stills in `pitch/rush/ui*.png` use translated snapshots of the French frontend. Changes to the app do not update the film automatically.
- See `pitch/conducteur.md` and `pitch/case.py` for the latest scenario. The opening ad is supplied separately.
