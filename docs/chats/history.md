# History

What was merged or built, one paragraph each, newest first: pull request, DECISIONS numbers, and how it was checked. `NEXT.md` stays short by moving its finished items here.

**v3.4.5, incomplete lists stop the run (2026-12-30, #13 and #14):** a list that ends early, or an album known to hold photos that returns none, stops the run instead of acting on part of the library. An empty page with a next page goes on. Album counts are read again on each duplicate scan. Checked in `test.js`, and with the owner's Dry run on the whole library (33,906 items). v3.4.5 also has the two changes below.

**A stopped run stays stopped (2026-12-29, in v3.4.5):** after Stop, a new run or an album refresh is refused until the old run has really ended, and the old run sends no more requests, not even a repeat of a failed one. Done by aihub. Checked in `test.js` on a fake page; it fails on the old code. Not tried on the live site.

**Filters skip photos with unknown details (2026-12-29, in v3.4.5):** a run stops before any action when Google's details reply leaves a photo out or holds neither its name nor its size, and says how many are missing. A location filter left set on another source refuses the run. The size, resolution, storage, quality, filename and exclude-dates filters skip unknown values, and the location filter is offered only where location data exists. Started by aihub; its review found that a reply of `[[null, null, null]]` still led to the trash, which is fixed. Checked in `test.js` with fake replies: undoing each change makes a test fail. Not tried on the live site.

**v3.4.4, a confirmed duplicate group without a Keep goes back to review (2026-12-27, #7 and #8):** un-ticking the last Keep of a confirmed group saved an empty Keep list, and the next scan confirmed the group again with the suggested photo kept, so the other copies were ready for the trash. Such a group now comes back under "To review"; every other saved decision is restored as before. Done by aihub. Checked in `test.js`, which fails on the old code. Not tried on the live site.

**v3.4.3, Duplicate Finder locked while it moves photos (2026-12-27, #4 and #5):** Scan, Keep, Undo and the options are locked until the move ends, and the run uses only what was confirmed at the start. A copy that shares Google's key with a photo that stays, or with a copy in another group, is left out and shown as "Stays". Done by aihub. Checked in `test.js`, which runs the whole Duplicate Finder on a fake page: it fails on the old code and on nine deliberate breakages. Not tried on the live site.

**v3.4.2 (2026-12-24, #2):** a failed Duplicate Finder scan no longer leaves old groups that point at other photos; a run stops when names and sizes can't be read, instead of letting photos past "Exclude" and "Less than"; the footer shows the real version. Checked in `test.js` with fake replies, each test failing on the old code. Not tried on the live site.

**Project template added (2026-12-24, #1):** added to an existing project: AGENTS.md, the agents, the docs, TODO.md, `scripts/checks.sh` (it runs `node test.js`) and `checks.yml` (DECISIONS #1 to #9). The GitLab and own-runner files were left out. No change to the userscript. The new `.gitattributes` (LF line endings) also fixes `test.js` on Windows clones checked out with CRLF, where it couldn't find its markers (DECISIONS #15).

**Before the template (2026-11-20):** all in one day, pushed straight to `main`. First the patched toolkit 3.3.0 and the separate duplicate finder. v3.4.0: both merged into one script, with a README, the license and updates from this repo's releases. v3.4.1: fixes for the duplicate finder and Exclude Albums, where the wrong photos could be trashed; the Similarity filter removed; `test.js` added.
