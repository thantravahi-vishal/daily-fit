# Daily Fit

An outfit app for the phone: three looks a day from your own clothes. It works offline and has no server, account, tracking or online AI service.

This repository holds only the app code. Photos and clothes live in a separate `my-wardrobe.json` file that is loaded once on the phone and stays there. Never commit that file.

New clothes are added from a photo. `clean.js` cuts the garment out with a small model in `lib/` and softens the wrinkles, all on the phone (licences in `lib/NOTICE.txt`).

The Outfits tab pairs a top, a bottom and footwear, and tries pairs on when the wardrobe file has an on-you version of both items. For garments that stay wrinkled, the app can hand one photo to an image AI the user picks. This happens only when they tap it.

When you change an app file, raise the version in `sw.js` so phones pick up the update.
