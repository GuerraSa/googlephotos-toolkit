# Start here

Last updated: 2026-12-27. **Where we are:** v3.4.2 is the latest version, released 2026-12-24; every must-have in `docs/PRODUCT.md` is built. The project template was added on 2026-12-24.

**Next:**

1. The open items in `TODO.md`, in order: the photo-safety fixes come before the rest of Phase 1.

How we got here, newest first: `docs/chats/history.md`, and each chat's report in `docs/chats/`.

## Waiting on the owner

- Trying each new version on the real library, with Dry run first: no check can reach Google Photos. v3.4.2 has not been tried there yet.

## Due

Nothing.

## Known problems

- v3.4.2 and older: scanning again, or changing a Keep, Undo or an option, while the Duplicate Finder is moving photos can trash the wrong ones. Leave its window alone until the final message. Fixed in the code, not released yet.
- v3.4.1 and older have the two trash problems v3.4.2 fixes. Trashed photos can be restored from Google Photos' Trash for 60 days.
- The script relies on requests Google doesn't document. A change at Google can break it, and `scripts/checks.sh` can't see that.
