# Start here

Last updated: 2026-12-24. **Where we are:** v3.4.2 is the latest version, released 2026-12-24; every must-have in `docs/PRODUCT.md` is built. The project template was added on 2026-12-24.

**Next:**

1. Phase 1 in `docs/ROADMAP.md`.

How we got here, newest first: `docs/chats/history.md`, and each chat's report in `docs/chats/`.

## Waiting on the owner

- Trying each new version on the real library, with Dry run first: no check can reach Google Photos. v3.4.2 has not been tried there yet.

## Due

Nothing.

## Known problems

- v3.4.1 and older have the two trash problems v3.4.2 fixes. Trashed photos can be restored from Google Photos' Trash for 60 days.
- The script relies on requests Google doesn't document. A change at Google can break it, and `scripts/checks.sh` can't see that.
