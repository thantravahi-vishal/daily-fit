# Daily Fit

An outfit app for the phone: three looks a day from your own clothes. It works offline and has no server, account, tracking or AI service.

This repository holds only the app code. Photos and clothes live in a separate `my-wardrobe.json` file that is loaded once on the phone and stays there. Never commit that file.

When you change an app file, raise the version in `sw.js` so phones pick up the update.
