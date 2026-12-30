# Start here

Last updated: 2026-12-30. **Where we are:** v3.4.5 is the latest version, released 2026-12-30; every must-have in `docs/PRODUCT.md` is built. The project template was added on 2026-12-24.

**Next:**

1. The open items in `TODO.md`, in order: the photo-safety fixes come before the rest of Phase 1.

How we got here, newest first: `docs/chats/history.md`, and each chat's report in `docs/chats/`.

## Waiting on the owner

- After updating from v3.4.3 or older: check the Duplicates tab once (the "v3.4.3 and older" item under Known problems says why).
- Trying each new version on the real library, with Dry run first: no check can reach Google Photos. For v3.4.5 the owner did Dry runs on 2026-12-30: all of Library (33,906 items) and two other runs finished. Real actions were not part of that.

## Due

Nothing.

## Known problems

- v3.4.4 and older: filters can match photos whose details are unknown. "Size: Less than", "Max Width" and "Max Height" count an unknown value as 0, "Non-Consuming" and "Storage Saver" can match a photo whose storage or quality is unknown, "Filename: Exclude" keeps a photo with no name, an excluded date range keeps a photo with no date, and a details reply that leaves photos out is not noticed. Don't use "No Location" on albums, shared links or the Locked Folder: it matches everything there. v3.4.5 fixes this.
- v3.4.4 and older: after **Stop**, the old run can carry on, even if it was trashing, when you start a new run or refresh the albums before it has ended. Reload the page after Stop. v3.4.5 fixes this.
- v3.4.3 and older: if you un-tick the last Keep of a confirmed duplicate group, the next scan confirms it again with the suggested photo as its Keep, so "Move to trash" would trash the other copies. v3.4.4 fixes this. In older versions, press **Undo** on the group instead of un-ticking its last Keep; if it is already un-ticked, tick it again and then press Undo. After updating to v3.4.4, check the Duplicates tab once: a group this already happened to can be saved as confirmed, and the script cannot tell it apart.
- v3.4.2 and older: scanning again, or changing a Keep, Undo or an option, while the Duplicate Finder is moving photos can trash the wrong ones. Leave its window alone until the final message. v3.4.3 fixes this.
- v3.4.1 and older have the two trash problems v3.4.2 fixes. Trashed photos can be restored from Google Photos' Trash for 60 days.
- The script relies on requests Google doesn't document. A change at Google can break it, and `scripts/checks.sh` can't see that.
