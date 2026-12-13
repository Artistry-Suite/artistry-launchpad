# Launchpad script update for v1.11: the project photo (about 5 minutes)

**What this does.** Clients can add ONE photo of the area. It lands **inside the Trello card, under Attachments**. It is **not** the card cover, so the
front of the card in your list looks exactly like it does today. You open the card and see the photo next to the address.
The sheet only gets a short note in **Notes**: "Photo attached in Trello". The alert email gets a line "Photo: attached in Trello card".
If the photo ever fails, the client's info, the sheet row, the Trello card and the email **still happen** and the Notes say "Photo upload failed".

**What you do NOT need.** No new Trello key, no new token, no new permission, no "Review permissions" box, and you do **not** touch
`appsscript.json` (it stays exactly as it is). You only paste one file and make a new version.

**Do this part first, and tell Grok Bot "done". Grok Bot publishes the app after that**, so no client can send a photo before the script is ready to receive it.

Take your time. Do one step, then do the next. A computer is easiest. On your Galaxy it works in Chrome with "Desktop site" turned on.

## Step 1. Open the Launchpad script

1. Go to **https://script.google.com** and make sure you are signed in as the same Google account as before (the one that owns the sheet).
2. Click the project called **Artistry Launchpad**. (Not the Artistry Estimates one.)
3. On the left, click the **Editor** icon (it looks like `<>`). You should see a file called **Code.gs**.

## Step 2. Paste the new code

1. Click **Code.gs** on the left so it opens in the middle.
2. Click once anywhere in the code. Press **Ctrl + A** (on a Mac, **Cmd + A**). All the code turns blue.
3. Press **Delete** (or Backspace). The page is now empty.
4. Open the new **Code.gs** file Grok Bot sent you, press **Ctrl + A** in it, then **Ctrl + C** to copy.
5. Go back to the script editor, click inside the empty page, and press **Ctrl + V** to paste.
6. Click the **Save** icon at the top (it looks like a floppy disk), or press **Ctrl + S**.
7. Quick check: near the top of the code, find the line that starts with **var SHEET_ID =** and make sure the long code between the quote marks is there (not empty).
   The Code.gs Grok Bot sent has it filled in already.

## Step 3. Make the new version live (do NOT make a new deployment)

1. At the top right, click the blue **Deploy** button.
2. Click **Manage deployments**.
3. You will see your existing deployment. Click the **pencil icon (Edit)** on it.
4. Find the box called **Version**. Click it and choose **New version**.
5. Click the blue **Deploy** button at the bottom.
6. If Google asks for permission, it should not this time. If it does, click Allow, and tell Grok Bot.
7. Click **Done**.

**Very important:** never click **New deployment**. That would change the web address and the app would stop reaching the script.
Your web app address ends in **...ZDUXXCb5FL/exec**; the deployment ID stays `AKfycbymFCvYqXY3wV3HMVk9uLBgNRm9cGEXzF3xi3LLWLagTU-7Kv43t0dfE3ZDUXXCb5FL`.
After step 5 it should show the same ID as before.

## Step 4. Tell Grok Bot

Reply **"done"**. Grok Bot will then publish the app update and send ONE clearly marked **TEST** photo submission to check it.
You will see a card named like "TEST ... - ..." at the top of VISITAS PENDIENTES. **Open it and look under Attachments**: the photo should be inside, and the
front of the card should show no big picture. When you are done looking, archive the TEST card.

## If something looks off

- **The photo shows big on the front of the card:** tell Grok Bot. (Quick fix on the card: open it, click the photo's three dots, choose **Remove cover**.)
- **Notes say "Photo upload failed":** the client's info still arrived. Tell Grok Bot; it's usually a Trello hiccup and the client can text you the picture.
- **You want the previous version back:** in the editor, **Deploy > Manage deployments > pencil > Version**, choose the previous version number, **Deploy**.

---

# The earlier setup (v1.9 / v1.10). Already done, kept for reference

# Launchpad script update (one paste, one redeploy, about 10 minutes)

This one update turns on three things in the Launchpad script:

1. **Email optional.** A client (or you) can send the form with just a phone number. If an email is typed it still has to be a real email.
2. **A Trello card for every client.** It lands at the **top of "VISITAS PENDIENTES"** on your **Artistry Pavers** board
   (https://trello.com/b/0QUZeYGC/artistry-pavers), named like your others: **Client Name - City**. The description has the phone, email,
   address, a Google Maps link, their Client ID, and the time they sent it.
3. **An email alert to you** the moment a client submits: "New Launchpad client: Name - City". It has a tap-to-call phone number, the email,
   the address with a map link, the Client ID (new or returning), the time, and a link to the Trello card. It goes to the Google account that
   owns the script (that's you). Gmail on your phone will buzz like any other email. (There is no text-message version; free reliable texting
   doesn't exist without a paid service.)

If Trello or the email ever has a problem, the client's info **still saves to your sheet** and the client still sees "sent". Nothing breaks.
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

## Part 2. Put the settings in the Launchpad script

1. Go to **https://script.google.com**, signed in as the Google account that owns the sheet, and open the **Artistry Launchpad** project.
   This is the Launchpad one, NOT the Artistry Estimates script.
2. Click the **gear (Project Settings)** on the left, then scroll to **Script properties** and click **Add script property**. Add these three, one at a time:

   | Property | Value |
   | --- | --- |
   | `TRELLO_KEY` | the API key from Part 1 |
   | `TRELLO_TOKEN` | the token from Part 1 |
   | `TRELLO_LIST_ID` | `63d967aee40e6f36a1a56af2` (this is your VISITAS PENDIENTES list) |

3. Optional settings for the email alert (skip these and it just goes to you):

   | Property | Value |
   | --- | --- |
   | `NOTIFY_EMAIL` | send the alert to a different address instead (for example Heather's) |
   | `NOTIFY_OFF` | `true` to turn the email alert off |

4. Click **Save script properties**.

## Part 3. Paste the new script and the permissions file

1. Click **Editor** (the `<>` icon on the left), click **Code.gs**, select everything and delete it.
2. Open the new **Code.gs** Grok Bot sent you, copy all of it, paste it in, and click **Save** (the disk icon).
3. Click the **gear (Project Settings)** and tick **Show "appsscript.json" manifest file in editor**.
   Go back to the editor, click **appsscript.json**, delete everything in it, paste in the new **appsscript.json** Grok Bot sent, and **Save**.
   (This adds two permissions: talk to Trello, and send you email.)

## Part 4. Give permission once

1. In the editor, at the top pick the function **setupCheckTrello** in the drop-down next to **Run**, then click **Run**.
2. A box says **Authorization required**. Click **Review permissions**, choose your Google account.
   If Google says "Google hasn't verified this app", click **Advanced > Go to Artistry Launchpad (unsafe)** (it's your own script), then **Allow**.
   It will ask to see your spreadsheets, connect to an external service (that's Trello), and send email as you (that's the alert to yourself).
3. When it finishes, look at the log at the bottom. You should see:
   - **Test email sent. Check your inbox.** (and an email called "Launchpad alerts are working" arrives, so you know the alert works), and
   - **Trello OK. List found: VISITAS PENDIENTES.**

   This check does not create any Trello card. If something looks wrong:
   - "Missing one of..." means a Script property from Part 2 isn't saved.
   - "HTTP 401" means the key or token was copied wrong. Redo Part 1 steps 4 to 6 and re-paste.
   - "HTTP 404" means the `TRELLO_LIST_ID` has a typo.

## Part 5. Publish the new version (do NOT make a new deployment)

1. Click **Deploy > Manage deployments**.
2. Click the **pencil (Edit)** icon on your existing deployment.
3. Under **Version**, choose **New version**.
4. Click **Deploy**. (If it asks for permission again, allow it.)

Do **not** click **New deployment**. That would change the web address and the Launchpad app would stop reaching the script.
The address stays the same when you use Edit > New version.

## Part 6. Make your phone buzz

- **Email:** the alert arrives in the Gmail app like any email. In Gmail on your phone: menu > Settings > your account > Notifications, and choose **All** (or **High priority only** and star the sender). Search "Launchpad" in Gmail and, if you want, make a filter that stars these emails.
- **Trello push (optional, also free):** in the Trello app, open the Artistry Pavers board, open the **VISITAS PENDIENTES** list menu (the three dots at the top of the list) and tap **Watch**. Trello then pushes a notification when a new card lands there.

## Part 7. Tell Grok Bot

Message Grok Bot **"Script is updated"** and I'll run a quick check. Any test I send will be clearly marked TEST so you can archive its card.

## Later

- **Turn Trello off:** delete the `TRELLO_LIST_ID` script property. **Turn the email alert off:** add `NOTIFY_OFF` = `true`. Either way Launchpad keeps saving to the sheet.
- **Token ever leaked:** go to https://trello.com/my/account (or Trello > Settings > Applications), revoke "Artistry Launchpad", and make a new token (Part 1, steps 5 and 6).
- **A client already in your sheet** who sends the form again still gets a card and an alert, marked "returning client", with their existing Client ID.
- **Daily email limit:** Google lets a normal Gmail account send about 100 script emails a day; Launchpad accepts at most 60 clients a day, so you can't hit it.
