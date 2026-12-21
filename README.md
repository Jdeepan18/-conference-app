# PHOTONICS 2026 conference app

Attendee app, Organiser Studio, volunteer and exhibitor tools for an academic conference. React 19, TypeScript, Vite.

## Run it

```
npm install
npm run dev      # local development
npm test         # unit tests
npm run build    # type-check and production build into dist/
```

## Deploy to GitHub Pages

1. Push to `main`.
2. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` tests, builds and deploys. The site base path is taken from the repository name, so renaming the repo needs no code change.

## How it is organised

- `src/components/AttendeeApp.tsx`: the phone app (Today, Volunteer, Transport, Nearby, Wallet, Exhibition).
- `src/components/DesktopPortals.tsx`: Organiser Studio (programme, posters, ID cards, team and access, exhibition, accommodation, travel).
- `src/data/conferenceData.ts`: types, demo data and access rules (`volunteerAccess`, `stayPhase`).
- `src/utils/`: spreadsheet import (exhibitors, stays), QR matching, safe links and CSV export.
- `src/styles/tokens.css` and `tokens.json`: design tokens. Keep them in step. `refine.css` is the visual polish layer.

## Data today

Everything is demo data, saved in each browser (`localStorage`, keys starting `ph26_`). Nothing is shared between devices yet. The planned storage is the organiser's own Google Sheet for shared conference data, and each person's own phone for their profile and scanned contacts.

Never put real attendee data in a public sheet or in this repository.
