# Send every Launchpad client to Trello (one time, about 10 minutes)

After this, every time a client sends their info through Launchpad, a card appears at the **top of "VISITAS PENDIENTES"**
on your **Artistry Pavers** board (https://trello.com/b/0QUZeYGC/artistry-pavers).
The card is named like your others, **Client Name - City**, and the description has their phone, email, address, a Google Maps link,
their Client ID, and the time they sent it.

If Trello ever has a problem, the client's info **still saves to your sheet** and the client still sees "sent". Nothing breaks.
Your Trello key and token live only inside the script's private settings. They never go in the app clients open.

Easiest on a computer. On your Galaxy it works too, in Chrome with "Desktop site" turned on.

## Part 1. Get your Trello key and token

1. Go to **https://trello.com/power-ups/admin** (sign in to Trello if asked).
2. Click **New** (create a Power-Up). Name it **Artistry Launchpad**, pick the **Victor and Heather** workspace, and fill the
   other boxes it asks for (your email and name are fine). You are not publishing anything; Trello just needs this to give you a key.
   If it asks for a "connector URL", you can leave it blank or type any web address.
3. Open your new Power-Up, then click the **API key** tab (called **Authorization** in some versions), then **Generate a new API Key**.
4. Copy the **API key** (the short one, NOT the "secret"). Paste it into a note for now.
5. Make your token. In your browser's address bar, paste this link, but replace `YOUR_KEY` with the API key you just copied, then press Enter:

   `https://trello.com/1/authorize?expiration=never&scope=read,write&response_type=token&name=Artistry%20Launchpad&key=YOUR_KEY`

   (This asks only for read and write, and never expires. Trello's own page also has a "Token" link next to the key; that works too.)
6. Click the green **Allow** button. The next page shows a long **token**. Copy it into your note.
   **Treat the token like a password. Never text it or post it anywhere except the script settings in Part 2.**

## Part 2. Put the three settings in the Launchpad script

1. Go to **https://script.google.com**, signed in as the Google account that owns the sheet, and open the **Artistry Launchpad** project.
   This is the Launchpad one, NOT the Artistry Estimates script.
2. Click the **gear (Project Settings)** on the left, then scroll to **Script properties** and click **Add script property**. Add these three, one at a time:

   | Property | Value |
   | --- | --- |
   | `TRELLO_KEY` | the API key from Part 1 |
   | `TRELLO_TOKEN` | the token from Part 1 |
   | `TRELLO_LIST_ID` | `63d967aee40e6f36a1a56af2` (this is your VISITAS PENDIENTES list) |

3. Click **Save script properties**.

## Part 3. Paste the new script

1. Click **Editor** (the `<>` icon on the left), click **Code.gs**, select everything and delete it.
2. Open the new **Code.gs** Grok Bot sent you, copy all of it, paste it in, and click **Save** (the disk icon).
3. Permission setting file: click the **gear (Project Settings)** and tick **Show "appsscript.json" manifest file in editor**.
   Go back to the editor, click **appsscript.json**, delete everything in it, paste in the new **appsscript.json** Grok Bot sent, and Save.
   (This adds one line that lets the script talk to Trello. If Grok Bot did not send an appsscript.json, skip this step.)

## Part 4. Give permission once

1. In the editor, at the top pick the function **setupCheckTrello** in the drop-down next to **Run**, then click **Run**.
2. A box says **Authorization required**. Click **Review permissions**, choose your Google account.
   If Google says "Google hasn't verified this app", click **Advanced > Go to Artistry Launchpad (unsafe)** (it's your own script), then **Allow**.
   It will now say it can "connect to an external service". That is Trello.
3. When it finishes, look at the log at the bottom. You should see **Trello OK. List found: VISITAS PENDIENTES**.
   This check only reads the list's name. It does not create any card.
   - If it says "Missing one of...", go back to Part 2.
   - If it says "failed (HTTP 401)", the key or token was copied wrong. Redo Part 1 step 4-6 and re-paste.
   - If it says "failed (HTTP 404)", the `TRELLO_LIST_ID` has a typo.

## Part 5. Publish the new version (do NOT make a new deployment)

1. Click **Deploy > Manage deployments**.
2. Click the **pencil (Edit)** icon on your existing deployment.
3. Under **Version**, choose **New version**.
4. Click **Deploy**. (If it asks for permission again, allow it.)

Do **not** click **New deployment**. That would change the web address and the Launchpad app would stop reaching the script.
The address stays the same when you use Edit > New version.

## Part 6. Tell Grok Bot

Message Grok Bot **"Trello is set up"** and I'll run a quick check. Any test I send will be clearly marked TEST so you can archive it.

## Later

- **Turn Trello off:** delete the `TRELLO_LIST_ID` script property (nothing else needed). Launchpad keeps working and saving to the sheet.
- **Token ever leaked:** go to https://trello.com/my/account (or Trello > Settings > Applications), revoke "Artistry Launchpad", and make a new token (Part 1, step 5-6).
- **A client who is already in your sheet** and sends the form again still gets a card, marked "returning client", with their existing Client ID.
