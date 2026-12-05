# This folder is used again in v1.2 — as the client "public door"

`Code.gs` is the keyless, add-only Apps Script that client phones talk to (ping + submit only; it never
returns sheet data). Victor deploys it himself with the five steps in SETUP.md. The copy to paste, with the
sheet ID already filled in, is `/workspace/artistry-suite-data/apps-script/launchpad/Code.gs`. The copy in
this folder leaves SHEET_ID blank so the public repo does not show the sheet ID.

Staff phones (Victor, Jonatan) still use the shared Artistry Suite Data script and the private key stored
in `artistry-suite-connection`, the same way Artistry Estimates v1.4 does. Do not paste this Code.gs into
that existing project.
