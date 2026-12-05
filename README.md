# Artistry Launchpad

Client intake web app for Artistry Pavers. Victor texts a prospective client the link; the client types
their name, address, phone and email; the entry is added to the **Clients** tab of the Artistry Suite Data
Google Sheet (Added By = `Launchpad`), where Artistry Route, AR and Estimates can pick it up.

Live: https://artistry-suite.github.io/artistry-launchpad/

- Same look as Artistry Estimates / Templates: theme copied from Estimates `style.css`, the same `sounds/coin.mp3`
  (played on Submit) and `sounds/click.mp3`, and the same icons.
- Settings (safe for clients): English / Español, Dark / Light, a connection light (pings the script, shows
  Connected / Not connected), and the version. No sheet link, no client data, nothing to configure.
- Submit runs a 4–6 s "secure transmission" animation. The last bar only finishes after the script confirms the
  row was saved. Failures say "Transmission failed" and keep what was typed. With no signal, the entry is held on
  the device and sent automatically when it is back online.
- The web app URL goes in `config.js` (`endpoint`). It is meant to be public: that script can only add a row.
- To ship an update: change files, bump `APP_VERSION` in `app.js` and `CACHE` in `sw.js`, push to `main`.
