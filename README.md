# Artistry Launchpad

Client intake web app for Artistry Pavers. Victor texts a prospective client the link; the client types their name,
address, phone and email; the entry goes to the **Clients** tab of the Artistry Suite Data Google Sheet
(Added By / Last Updated By = `Launchpad`), where Route, AR, Estimates and Templates read it.

Live (v1.7): https://artistry-suite.github.io/artistry-launchpad/

- Same look as Artistry Estimates / Templates: theme copied from Estimates `style.css`, the same `sounds/click.mp3`, and the same icons. The coin sound on Submit was removed in v1.4.
- **Two connection paths (v1.2):**
  - **Clients** (no private key on the phone) send through a keyless, add-only "public door" Apps Script
    (`apps-script/Code.gs`, Victor deploys it with the five steps in `apps-script/SETUP.md`). The `/exec` URL goes in
    `config.js` (`publicDoor`). Until that URL is set, clients see "Not connected". The door can only add a row or
    answer a ping; it never returns sheet data.
  - **Staff** (Victor, Jonatan) use the shared Artistry Suite Data script the other apps use (Estimates v1.4 protocol,
    `artistry-suite-connection` in localStorage). Writes are `action=upsert` with `addedBy`/`updatedBy` = `Launchpad`.
- Form fields, in order, matching the Clients tab: Name, Street, City, State (always prefilled with FL, still editable),
  Zip, Phone, Email. Zip and Phone open the number keypad on phones. Fields stay at 16px so iPhone does not zoom on focus.
- Settings: EN/ES, Dark/Light, connection light (pings the public door on a client's phone, the shared script on a staff
  phone), (staff devices only) Client list connection, version.
- Submit runs a 4-6 s transmission animation; the last bar waits for the script to confirm. Failures keep what was typed.
  With no signal the entry is held on the device and sent when it is back online.
- To ship an update: change files, bump `APP_VERSION` in `app.js` and `CACHE` in `sw.js`, push to `main`.

- **Address suggestions (v1.3):** typing in Street shows Photon (OpenStreetMap) suggestions, biased to Palm Beach Gardens / Florida, same as Artistry Route. Picking one fills Street, City, State and a 5-digit Zip. No API key; only the typed street text is sent, after a 300 ms pause. If the lookup fails, normal typing is unaffected.

- **Hub button (v1.5, preview):** on staff devices only (a saved shared connection, or the `#setup` link), a Hub control sits at the top left of the start screen and opens the Artistry Suite launcher at `https://artistry-suite.github.io/` in the same tab. Client devices that open the texted link never see it.

- **Phone formatting (v1.6, preview):** numbers are formatted as 561-555-0100 on input, change, blur, paste, and again just before send. A leading 1 is stripped only when the value has exactly 11 digits. The service worker reloads the app when a new version is published, so a phone that already has it open or saved picks up the update on the next visit.

- **Name (v1.7):** rows written by this app are labeled Added By / Last Updated By = `Launchpad`.

- **Automatic updates (v1.8, preview):** an installed copy checks for a new version when it opens and when it is brought back to the front. If nothing is being typed, it reloads once on its own. If the form has unsaved input, a bar says "New version ready, tap to refresh" (Spanish: "Nueva versión lista, toque para actualizar") instead, so nothing typed is lost. This is on the local `auto-update` branch and is not published until Victor approves it.

- **v1.9 (preview, local branch `v1.9-preview`, not published until Victor approves):** a staff-only Share button next to the Hub button (native share sheet with the clean link, or copy + "Link copied" toast), email is optional (phone is still required; a typed email must be valid), and the public-door script now also creates a Trello card in "Visitas Pendientes" and emails the script owner on every new submission. All steps to switch the script on are in `apps-script/LAUNCHPAD-SCRIPT-UPDATE.md`.
- **v1.11 (preview, local branch `v1.11-preview`, not published until Victor approves):** optional single project photo ("Add a photo of the area"). The app turns it upright, shrinks it to about 1600 px as a JPEG and sends it in a POST body to the public-door script, which attaches it INSIDE the new Trello card (Trello create-attachment, `setCover=false`, so it is never the card cover). Notes get "Photo attached in Trello" or "Photo upload failed"; a photo problem never blocks the sheet row, card or alert email. Hidden on staff phones (shared-key connection). No new script permissions. Tests: `tests/test-v111.cjs`.
