# Artistry Launchpad (Artistry Pavers Intake)

Client intake web app for Artistry Pavers. Victor texts a prospective client the link; the client types their name,
address, phone and email; the entry goes to the **Clients** tab of the Artistry Suite Data Google Sheet
(Added By / Last Updated By = `Intake`), where Route, AR, Estimates and Templates read it.

Live (v1.0, unchanged until Victor approves v1.1): https://artistry-suite.github.io/artistry-launchpad/

- Same look as Artistry Estimates / Templates: theme copied from Estimates `style.css`, the same `sounds/coin.mp3`
  (played on Submit) and `sounds/click.mp3`, and the same icons.
- **v1.1 connects the way the other Artistry apps do** (Estimates v1.4 protocol,
  `/workspace/artistry-suite-data/CLIENT-SYNC-INSTRUCTIONS.md`). The shared Apps Script URL and private key live only in the
  device's localStorage under `artistry-suite-connection` (shared with the other apps on `artistry-suite.github.io`).
  Nothing secret is in the code or repo. Writes are `action=upsert` with `addedBy`/`updatedBy` = `Intake`, only changed
  non-empty fields are sent, a name + street match updates that client instead of adding a duplicate, and the connection
  light uses `action=ping`.
- A phone without the connection (a client's) shows no setup fields, no client picker and no client data, and Submit fails with
  "Transmission failed" (typed data kept). Open the link ending in `#setup` once on Victor's or Jonatan's phone to enter the URL and key.
- Form fields, in order: Name, Street, City, State (blank, FL placeholder), Zip, Phone, Email.
- Settings: EN/ES, Dark/Light, connection light, (staff devices only) Client list connection, version.
- Submit runs a 4-6 s transmission animation; the last bar waits for the script to confirm. Failures keep what was typed.
  With no signal the entry is held on the device and sent when it is back online.
- `apps-script/` is the earlier, unused key-less Launchpad script (see `apps-script/UNUSED.md`).
- To ship an update: change files, bump `APP_VERSION` in `app.js` and `CACHE` in `sw.js`, push to `main`.
