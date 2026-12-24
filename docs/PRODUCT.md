# Google Photos Toolkit

## What it is

A Tampermonkey userscript (one JavaScript file that runs inside the browser on `photos.google.com`) for bulk organizing the owner's media. It is a patched copy of [Google Photos Toolkit](https://github.com/xob0t/Google-Photos-Toolkit#readme) by xob0t (MIT), with a duplicate finder built in.

## Who uses it

- The owner, on a Mac and a Windows 11 PC, in a browser with Tampermonkey.

## In scope

The must-haves; all exist today:

- Finding space-consuming media.
- Finding media that isn't in any album.
- Finding duplicates and similar images.
- Deleting all media in the library (it goes to Google Photos' Trash).
- A proper GitHub README for the script.
- The duplicate finder merged into the toolkit script.

Kept from the original toolkit: bulk album, archive, favorite and locked-folder actions, dates from filenames, and metadata export.

## Technical details

- JavaScript, run by Tampermonkey. No build step and no dependencies.
- It uses the same internal requests the Google Photos website makes; there is no public API for this.
- Example to follow: the original project's README, https://github.com/xob0t/Google-Photos-Toolkit#readme.

## Definition of done

- The script is pushed to GitHub, and the releases tab has the resulting script.

## Out of scope (for now)

Things an agent must not build without asking, even if they seem useful.

- Emptying the Trash or deleting anything for good.
- The old Similarity filter (DECISIONS #13).
- Sending photos or metadata to any service other than Google Photos.
