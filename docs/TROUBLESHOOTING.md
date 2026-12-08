# Troubleshooting

## The welcome dialog appears instead of my data

The page could not load `LIBRARY.json` automatically. This is expected when you open `index.html` straight from disk, because browsers block `fetch` on `file://`. Either serve the folder (`npm run serve`) or choose **Load an existing JSON file** and pick the file.

## "Link LIBRARY.json" is missing or only imports

Linking needs the File System Access API, which Chromium browsers (Chrome, Edge, Opera, Brave) provide. In Firefox and Safari, use **Import** to open a file and **Save changes** to download an updated copy.

## Changes are not written to my file

- Confirm the status note next to the link button shows a recent save time.
- If the browser lost permission, use **Reconnect to the last file** or link the file again.
- If the file was edited elsewhere, the app asks whether to keep your version or load the file. Choose carefully.

## I was asked to restore an autosave

The browser kept edits that were never written to the file, for example after a crash or when the file was not linked. Choose **Restore autosave** to keep them, then link or save to write them into the file.

## Photos are missing on the published site

Photos stored as relative paths need the `images/` folder to be committed and deployed alongside `LIBRARY.json`. Check that the paths in the JSON match the folder names, which are case sensitive on GitHub Pages.

## Remote images do not load

The site that hosts the image may block use on other pages, or the link may have expired. Download the image and upload it into the item instead.

## The page looks stale after I redeploy

Browsers cache static files. Reload with `Ctrl` + `Shift` + `R` (`Cmd` + `Shift` + `R` on macOS).

## I want to start over

Create a new library from the welcome dialog, or replace `LIBRARY.json` with an empty file. To clear this browser's copy, clear site data for the page in your browser settings.

## Still stuck

Open an issue with your browser and version, what you did, what you expected and what happened. Remove private data from anything you attach.
