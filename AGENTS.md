# Notes for agents

Gallery Wall is a plugin for EmDash CMS. README.md says what it does. `npm test` runs the unit tests.

## Refresh the README's screenshots

```sh
npm run screenshots
```

This builds a demo site in the system's temporary folder, installs this copy of the plugin in it, adds galleries, an album and posts, takes the screenshots, and saves them in `docs/`. Then it stops the site. The first run takes a few minutes and downloads packages from npm. Later runs reuse the site; add `-- --fresh` to get the newest EmDash.

It uses the Chrome, Edge or Playwright Chromium that's already on the computer. It doesn't download a browser.

**Always look at the result.** The last line names one picture with every screenshot in it. Open it and check that:

- every picture has loaded, with no empty boxes
- the viewer is open, and the post ends with "See all 18 pictures"
- the two admin screenshots show the galleries, not a sign-in or welcome message

`docs/` isn't part of the npm package, so new screenshots don't need a new version.

### If no browser works

On some company computers, the browser starts but can't open the site. The script then stops with "No browser could open the demo site" and leaves the site running. Use a browser tool you have instead:

1. Run `npm run --silent screenshots -- plan`. It prints the window size, a folder (`saveTo`), and a `url` and a line to `run` for each screenshot.
2. Set the browser to that window size and to light mode.
3. For each one, open the `url`, wait for the page to load, run the line in the page, and take a screenshot when it answers `"ready"`. For the admin ones, wait until the address ends in `/gallery-wall/` before running the line.
4. Save each as `<saveTo>/<name>.png` or `.jpg`. Any scale is fine, but don't crop them.
5. Run `npm run screenshots -- finish`, look at the result, then run `npm run screenshots -- stop`.

### Change what they show

| File | What's in it |
| --- | --- |
| `demo/content.mjs` | The galleries, captions, album and posts |
| `demo/pictures.mjs` | Draws the pictures. They're made by code, so there are no photo licenses. Don't replace them with photos you found. |
| `demo/shots.mjs` | Each screenshot's page, crop and preparation |
| `demo/run.mjs` | The steps, and the options at the top |

After adding a screenshot, link it in README.md with alt text. If you change the content, update the alt text and the checks above.

The demo site signs in through a shortcut that only EmDash's development server has. Never put the demo site online.
