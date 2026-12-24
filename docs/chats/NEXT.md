# Start here

Last updated: 2026-12-24. **Where we are:** v3.4.1 is the latest version; every must-have in `docs/PRODUCT.md` is built. The project template was added on branch `adopt-template`; it is not merged yet.

**Next:**

1. The owner reviews and merges the `adopt-template` branch, then runs `scripts/setup-github.sh`.
2. The first two items in `TODO.md`. Both can send the wrong photos to the trash.
3. Phase 1 in `docs/ROADMAP.md`.

How we got here, newest first: `docs/chats/history.md`, and each chat's report in `docs/chats/`.

## Waiting on the owner

- Until the first `TODO.md` item is fixed: if a Duplicate Finder scan says "Scan failed", reload the page before pressing "Move N to trash".
- Trying each new version on the real library, with Dry run first: no check can reach Google Photos.

## Due

Nothing.

## Known problems

- The two trash problems at the top of `TODO.md`. Trashed photos can be restored from Google Photos' Trash for 60 days.
- The script relies on requests Google doesn't document. A change at Google can break it, and `scripts/checks.sh` can't see that.
