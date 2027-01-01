# Picture at the top of the README

`docs/hero.jpg` (2560 × 1280) is made from the playground's pretend dashboard with `hero.html`,
so it shows the real effects script and settings card.

1. Copy `custom_components/seasonal_effects/frontend/seasonal-effects.js` and
   `custom_components/seasonal_effects/brand/icon@2x.png` (as `icon.png`) into `docs/demo/`,
   as the *Playground* workflow does.
2. Serve the repository root (`python3 -m http.server`) and take a 1280 × 640 screenshot at
   device scale 2 of `docs/mockup/hero.html`, for example:

   ```bash
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
     --window-size=1280,640 --force-device-scale-factor=2 --virtual-time-budget=6000 \
     --screenshot=hero.png http://127.0.0.1:8000/docs/mockup/hero.html
   ```

`pass_pos` in `hero.html` holds the waste truck at a set point of its drive, so the picture does
not depend on timing.

`docs/release-0.4.0.jpg`, for the release notes of 0.4.0, is made the same way from `release-0.4.0.html`.
