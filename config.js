/* Artistry Launchpad connection.
 * endpoint = the Web app URL of the "Artistry Launchpad" Apps Script deployment (ends in /exec).
 * This URL is meant to be public: that script can only ADD a client and answer a ping.
 * It never returns anything from the sheet, and the sheet itself stays Restricted. */
window.LAUNCHPAD_CONFIG = {
  endpoint: ""
};
