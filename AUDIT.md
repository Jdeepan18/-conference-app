# Audit report

Scope: the whole front end (React + TypeScript + Vite). There is no back end yet. All data is demo data saved in the browser.

Checks run: type-check (`tsc`, strict), production build, 25 automated tests (unit and click-through journeys in jsdom), `npm audit`, an AST scan of every component for dead buttons, unlabeled fields, icon-only buttons, missing alt text and link targets, and a pattern scan for `eval`, `innerHTML`, `dangerouslySetInnerHTML`, debug logging and TODOs.

## Issues found and fixed

| # | Severity | Issue | Where | Fix |
|---|---|---|---|---|
| 1 | High | The **Exhibition** tab was missing from the desktop Organiser sidebar, so exhibitor upload and booth allotment could not be reached on desktop. The mobile tab bar was missing **Travel**. Found by a click-through test. | `DesktopPortals.tsx` | Added to both. Test `adds exhibitors from an uploaded sheet` now covers it. |
| 2 | High | Organiser-typed map links were opened as-is, so a `javascript:` link would run. An empty link reloaded the page. | `AttendeeApp.tsx` | `safeUrl()` allows `http(s)` only. |
| 3 | Medium | Exported CSVs could carry spreadsheet formulas (`=`, `+`, `-`, `@`). | exports in both portals | `csvCell()` neutralises them. |
| 4 | Medium | A render error left a blank page. | `main.tsx` | `ErrorBoundary` with Reload and Reset saved data. |
| 5 | Medium | Uploads had no size limit (sheets, map, PDF). | importers, map upload, PDF upload | 5 MB sheets, 15 MB PDF and image. |
| 6 | Medium | A map too large for browser storage failed silently and vanished on reload. | `ExhibitionManager.tsx` | Storage probe and a clear message. |
| 7 | Medium | Stay end-date check depended on browser-specific date parsing (Safari). | `AttendeeApp.tsx`, `stayImport.ts` | Explicit parser. |
| 8 | Low | 10 form controls had no accessible name. | both portals | `aria-label` added. Scan reports 0. |
| 9 | Low | Dialogs could not be closed from the keyboard. | `App.tsx` | Escape closes the top dialog. |
| 10 | Low | Hardcoded red colours did not adapt to dark mode. | both portals | Use theme tokens. |
| 11 | Low | Design tokens file out of step with the stylesheet. | `tokens.json` | Synced. |

## Verified clean
- `npm audit`: 0 known vulnerabilities.
- No `eval`, `new Function`, `innerHTML` or `dangerouslySetInnerHTML`. Imported text is rendered by React, which escapes it.
- No debug logging (the one `console.error` is in the error screen), no TODO or placeholder code, no `any` casts.
- No dead buttons (the one flag is a shared Button wrapper that passes its props through).

## Open issues

| Severity | Issue | Recommendation |
|---|---|---|
| **Critical for a real launch** | **No real authentication.** Roles and permissions are enforced only in the browser. Anyone can use the Testing Launcher's account switcher or edit browser storage. | Sign-in (Google) and server-side role checks before real attendee data is stored. The Google Sheet plus Apps Script plan does this if the script verifies the signed-in email on every request. |
| High | Data is not shared between devices. | Planned Google Sheet sync. |
| High | The wallet QR holds only the pass ID, which is guessable and not signed, so check-in could be faked. | Signed tokens once there is a back end. |
| Medium | No Content-Security-Policy or other security headers. GitHub Pages cannot set headers, and a meta CSP could not be tested here (the PDF reader may need exceptions). | Add a meta CSP after testing in real browsers. |
| Medium | Dialogs have no focus trap and not all have a dialog role. | Share one modal component. |
| Medium | `AttendeeApp.tsx` is about 3,800 lines and `DesktopPortals.tsx` about 2,100, with roughly 850 inline styles. | Split by screen. Move repeated inline styles into classes. |
| Low | Dev dependencies are a major version behind (Vite 6 to 8, TypeScript 5 to 7, lucide 0.x to 1.x). No known vulnerabilities. | Upgrade one at a time with tests. |
| Low | No ESLint. | Add it when new dependencies are acceptable. |
| Low | Demo data and the Testing Launcher ship in the production build. | Switch off in production. |

## Not tested
Real browsers, visual layout at each screen size, phone camera scanning, touch gestures and swipe feel, Safari and Android behaviour, slow or offline networks, screen readers, and real Excel files from Excel itself. These need a person with devices.
