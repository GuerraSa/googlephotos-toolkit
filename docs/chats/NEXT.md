# Start here

Last updated: 2026-12-24. **Where we are:** v3.4.2 is the latest version in the code; browsers get it once it is released (the last release is v3.4.1); every must-have in `docs/PRODUCT.md` is built. The project template was added on 2026-12-24.

**Next:**

1. Release v3.4.2 (below): it stops two ways the wrong photos could be trashed.
2. Phase 1 in `docs/ROADMAP.md`.

How we got here, newest first: `docs/chats/history.md`, and each chat's report in `docs/chats/`.

## Waiting on the owner

- Releasing v3.4.2: a tag and a GitHub release with the script attached. Until the browser has it: if a Duplicate Finder scan says "Scan failed", reload the page before pressing "Move N to trash", and look through a Dry run before trashing with "Exclude" or "Less than" filters.
- Trying each new version on the real library, with Dry run first: no check can reach Google Photos.

## Due

Nothing.

## Known problems

- v3.4.1 and older have the two trash problems v3.4.2 fixes. Trashed photos can be restored from Google Photos' Trash for 60 days.
- The script relies on requests Google doesn't document. A change at Google can break it, and `scripts/checks.sh` can't see that.
