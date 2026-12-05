# Turn on Artistry Launchpad's connection (one time, about 5 minutes, best on a computer)

This is a **new, separate** script. Do not paste it into the sheet's existing Apps Script project
(that one belongs to Artistry Estimates).

1. Signed in as the Google account that owns **Artistry Suite Data**, go to **https://script.google.com** and click **New project**.
2. Click "Untitled project" at the top and rename it **Artistry Launchpad**.
3. Delete everything in `Code.gs`, paste in the whole Launchpad `Code.gs` (the copy with the sheet ID already filled in), and click **Save**.
4. Click the **gear (Project Settings)** on the left and set **Time zone** to **(GMT-05:00) Eastern Time - New York**.
5. Click **Deploy > New deployment**. Click the gear next to "Select type" and choose **Web app**.
   - Description: `Artistry Launchpad`
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**, then **Authorize access**, pick your account. If Google says the app isn't verified, click
     **Advanced > Go to Artistry Launchpad (unsafe)** (it's your own script), then **Allow**. It only asks for access to your spreadsheets.
6. Copy the **Web app URL** (ends in `/exec`) and send it to Grok Bot. It goes into the app's `config.js`, and the
   connection light in Settings turns green.

Later code changes: **Deploy > Manage deployments > pencil > Version: New version > Deploy** (the URL stays the same).
To shut Launchpad off at any time: **Deploy > Manage deployments > Archive**. The sheet itself stays Restricted the whole time.
