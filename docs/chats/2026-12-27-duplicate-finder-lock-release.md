# 2026-12-27: Duplicate Finder lock merged, v3.4.3 released

## What we did

- Reviewed and merged the only open aihub branch (#4). Scan, Keep, Undo and the options are locked while the Duplicate Finder moves photos to the trash, and a copy that shares Google's key with a photo that stays is left out.
- Added the seven remaining tasks of aihub's 2026-12-25 audit to `TODO.md`, with current line numbers, and pointed `NEXT.md` to them.
- Released v3.4.3 (#5).

## How it was checked

- The new tests fail on the old code and on nine deliberate breakages.
- `/code-review high` on both pull requests: no bugs in the changes. GitHub's and GitLab's checks passed on both before merging.
- The released file was downloaded and is identical to the one in `main`.
- Not tried on the live site.

## What went wrong

- Nothing broke. The review found an older problem: the Duplicate Finder's log doesn't protect against spreadsheet formulas in file names. It is in `TODO.md`, not fixed.

## What's next

- The owner tries v3.4.3 on one small group of duplicates.
- The open items in `TODO.md`, in order. The first four are photo-safety problems that v3.4.3 still has. The audit found them by reading the code, so reproduce each one first.
