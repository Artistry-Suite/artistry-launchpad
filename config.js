/* Artistry Launchpad public door.
 * publicDoor = the Web app URL of the separate "Artistry Launchpad" Apps Script (ends in /exec).
 * This URL is meant to be public: that script can only ADD a client and answer a ping.
 * It never returns anything from the sheet, and the sheet itself stays Restricted.
 * Leave it empty until Victor deploys the script and sends the /exec link. */
window.LAUNCHPAD_CONFIG = {
  publicDoor: ""
};
