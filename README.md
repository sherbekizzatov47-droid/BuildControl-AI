# BuildControl AI

Construction management for Uzbekistan. The interface defaults to Uzbek and supports Russian and English. Project finance uses UZS and calculators use metric units.

## Setup

Install Node.js 24 and npm. The same commands work on Windows and Linux.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. The guest dashboard shows a clearly labeled sample project with illustrative values. Register to create and persist your own projects. The guest dataset lives in the frontend and is never written to SQLite.

```sh
npm test
npm run build
npm start
```

The production command serves the compiled frontend and Express API on one port. The optional `.env.example` lists settings. Set `NODE_ENV=production` when serving over HTTPS. Set `TRUST_PROXY=1` only when the app is behind one trusted proxy. Verify `GET /api/health` returns `{"ok":true}`.

## Workflows

- Save calculator and measurement results to a project for later review. Create a project and set its budget. Add expenses and income to the ledger, then track outflows, remaining budget and categories. Cost forecast divides current recorded expenses by average task completion and is unavailable until both inputs exist.
- Enter contractor bids in Smeta or import CSV with the header `name,contractor,quantity,unit,price`. Quote values containing commas. Image OCR runs in the browser with locally served Uzbek, Russian, or English language models. Review recognized text and suggested CSV rows before importing. Use consistent item names and units when comparing bids or supplier rates. Prices and savings are estimates based on project records.
- Track materials by unit, including consumed quantities and waste. Record workers, salaries, advances, subsequent payments, debts, deliveries, suppliers and progress photos. Record each actual cash transaction in the ledger once. Operational records and the cash ledger serve different accounting purposes.
- Assign tasks to stages, set due dates and record completion. Review project alerts and use the rule-based Build AI to query supported topics. Reports export to CSV or use the browser print dialog to save a PDF.
- Owners may share a project with existing accounts by email. Viewers have read access, editors can change module records, and owners manage membership and project settings.
- Material quantities and the conceptual 3D view support early planning. Have a qualified engineer verify structural decisions.

## Deploy on Render

Push the project directory contents to a GitHub repository. In Render, create a Blueprint from the repository and apply `render.yaml`. It provisions a paid web service with a persistent disk. Deploy one instance because SQLite writes to the local disk. The build runs tests and TypeScript checks. Verify the health endpoint, register and reload a project on the deployed service.

SQLite migrations run at startup. Back up the database using SQLite’s backup facilities and store backups outside the service disk. The local database defaults to `data/buildcontrol.sqlite`.

## Platform administration

Register a dedicated operator account. Run `npm run admin:grant -- operator@example.com` from an authorized shell with the same database configuration as the app. The account can access the Admin view after reloading. Administrators can view the project directory, suspend or restore regular accounts, and correct project price records. Never expose the database file or the operator shell publicly.

## V2 TITAN

Open TITAN modules from the sidebar or use Ctrl+K / Cmd+K. The landing page links to the sample workspace and account setup. TITAN records remain subject to existing owner, editor and viewer permissions.

- OCR runs locally in the browser for receipts and image blueprints. Verify extracted text and all quantities before saving. Blueprint dimensions require visible meter units to be suggested. PDF and CAD blueprint analysis, handwriting extraction guarantees and engineering takeoff are outside this release.
- Create inventory and worker records before linking purchase and salary drafts. Posting a purchase adds stock and an expense. Posting a salary updates the worker's paid balance and creates an expense. Posting a receipt creates an expense. References are checked per project, with matching supplier references shared across receipts and purchases. Posting is idempotent and posted sources and their linked expenses are locked. Use an explicit accounting adjustment for corrections. Tender comparisons and inspection flags use saved project records.
- Contracts and project passport entries have a printer layout for the browser's Save as PDF feature. They do not apply digital signatures. SmartHouse uses editable project dimensions for conceptual 3D viewing. SmartMap opens a saved coordinate in OpenStreetMap. Forecasts and review flags are derived estimates and require human review.
- Set `ENABLE_OPEN_METEO=1` to allow site coordinates to be sent to Open-Meteo for forecasts. Check applicable Open-Meteo usage terms for your deployment. SmartTelegram requires a real `TELEGRAM_BOT_TOKEN` and numeric `TELEGRAM_CHAT_ID`. Owners explicitly confirm a send to the configured chat. Keep bot tokens in runtime secrets.
- SmartBackup exports an owner-only project JSON snapshot. To make a restorable full database snapshot, run `npm run backup -- /secure/location/buildcontrol-backup.sqlite` on the operator shell. Full snapshots include private records and authentication hashes. Keep them off public file routes. To use a verified snapshot, stop the service and point `DB_PATH` at a separate writable copy of that snapshot before restarting. V3 supports restoring a project JSON as a separate project.

Migration 003 adds a posting journal. Existing records, credentials and sessions remain in the original database.

## V3 ULTIMATE

ULTIMATE and Construction marketplace are available in the sidebar and command search.

- Add geometry and room counts in Architect workspace to see conceptual zoning, palettes and interactive 3D. SmartFinish, SmartElectric, SmartWater and SmartEnergy calculate estimates from entered parameters. SmartBIM manages a project object register and JSON export. It does not implement IFC/CAD interoperability or certify safety. SmartVision compares project photos with an adjustable divider. SmartDocument runs browser OCR and records reviewed text. SmartWarranty tracks start/end dates. Business CRM keeps project contacts and deal stages.
- Configure `BUILDCONTROL_OPENAI_API_KEY` as a server secret to enable AI Architect and AI Interior Designer. Only the submitted prompt, mode and language are sent to OpenAI. Conceptual output requires professional review. SmartVoice requires a compatible browser and an installed on-device speech language pack. The transcript/manual expense form remains usable without microphone support.
- Signed-in accounts may browse the market or manage their own listings. Available categories cover tradespeople, materials, equipment, architects and auctions. Sellers quote in UZS, buyers accept, and sellers mark fulfilled orders complete. One equipment listing represents one rentable unit. Rental periods are inclusive. Auctions close at midnight UTC at the start of the configured closing date. The seller may award the highest bid after close. Only a completed order's buyer can submit a review.
- SmartPayment records an external settlement reference. It does not collect or move funds. A buyer who linked an order to an editable project can post the documented expense exactly once. Enterprise finance shows monthly cash flow, linked procurement and activity. Export PDF through browser printing or download a native XLSX workbook. Fast activity and order views show the latest 200 records.
- Restore a V2-format project JSON from SmartBackup as a new project. The importer validates each entry and remaps inventory, payroll and posting references. Upload limit is 16 MiB. Team access, activity history, marketplace orders and reviews are not copied by project JSON. Full database backup and restore retain platform records.
- Migration 004 creates marketplace and activity tables. For a portable production check, run the Render Blueprint build command `npm ci --include=dev && npm test && npm run build` followed by `npm start` with a persistent `DB_PATH`. GitHub Actions runs the same checks on Linux and Windows.

## Final Pro

The project sidebar is collapsible and its state is saved on each device. SmartTour guides users through the project tools. The investor walkthrough uses the selected project's records and existing permissions. The dashboard can filter recorded cash flow by month and switch between cumulative and period totals.

- **Calendar:** Tasks, inspections, quality records, tenders and milestones appear by date. Manage dedicated dates from the Milestones register. Calendar dates use the project's Tashkent day convention.
- **Notifications:** The project inbox signals overdue and upcoming work, out-of-stock materials and budget overruns. Read status is stored per account and project. The badge refreshes while the app is open. There is no push, email or background delivery.
- **QR inventory:** Download a PNG label for an existing material. Scan the label with a camera, upload a photo or type its code. Labels identify inventory records. The server checks project access before returning stock data. Camera availability depends on HTTPS, browser permissions and the device.
- **Installable PWA:** Current Chromium browsers can install from the browser or the Install app control when supported. Mobile Safari uses Add to Home Screen. Only the public offline shell is cached. Project data and writes require a connection.
- **Pricing and SEO:** `/pricing` compares self-hosted and team options. Configure `PUBLIC_TEAM_MONTHLY_UZS` and `PUBLIC_SALES_EMAIL` to publish a real price or enable contact. The app does not sell subscriptions. Set `PUBLIC_SITE_URL` to your public HTTPS origin for canonical links, social card URLs and a sitemap. Render's external URL is used when available.
- **Deploy and export:** Migration 005 adds personal notification read receipts. GitHub CI and the Render Blueprint continue to build the app with Node 24 and a persistent SQLite disk. To serve a previously verified release archive from `/download/BuildControl-AI-FINAL-PRO.zip`, set `FINAL_PRO_ARCHIVE` to its local path. Only enable this route when the archive is intended for that deployment's audience.
