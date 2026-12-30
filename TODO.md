# TODO

Small open items: bugs and requests that aren't in a phase of `docs/ROADMAP.md` yet, most important first. `aihub workflow --auto` does the first unchecked one, so each is a task an agent can finish alone: a short line, with where in the code and "Done when:" indented below it. What waits on the owner goes in `docs/chats/NEXT.md` instead.

- [x] Clear the old groups when a Duplicate Finder scan fails
  Where: googlephotos-toolkit.user.js:3302 and 3333. A scan replaces `S.items` first and `S.groups` last. If it fails in between (an album page can't be read, say), the groups from the earlier scan point at other photos, and "Move N to trash" stays clickable and trashes those. Reproduced in Node with fake replies: a photo that was in no group was sent to the trash.
  Done when: a test runs a good scan, marks a group as duplicates, then runs a scan that fails while reading albums, and `toTrash()` returns nothing or only the photos the owner marked.
- [x] Stop the run when photo details can't be read
  Where: googlephotos-toolkit.user.js:2377 (`extendMediaItemsWithMediaInfo`), through line 1902. A failed request for names and sizes is logged and skipped, so those items have no name or size. "Filename: Exclude", "Description: Exclude" and "Size: Less than" then keep them, and the action (Move to trash included) runs on photos the filter should have skipped. Reproduced in Node with fake replies. DECISIONS #12 already does this for page reads.
  Done when: a test where one details request fails shows that the run stops before any action, and Dry run and metadata export still work when it fails for them.
- [x] Show the real version in the window's footer
  Where: googlephotos-toolkit.user.js:63 (`GPTK_VERSION`), shown at line 408. The footer says 3.3.0-patch.3 while `@version` is 3.4.1.
  Done when: the footer shows the script's own version, and `test.js` fails if it differs from `@version`.
- [x] Don't restore a confirmed duplicate group that has no Keep
  Where: googlephotos-toolkit.user.js:3381 (`group()`), plus test.js. Un-ticking the last Keep of a confirmed group saves an empty keep list. The next scan ignores that list and keeps the suggested photo instead, so the other copies are ready for the trash again. From the 2026-12-25 audit, found by reading the code: reproduce it first.
  Done when: a test confirms a group, un-ticks its last Keep, saves and rescans. The group is back under "To review" and `toTrash()` is empty. A saved group with a Keep is still restored as before.
- [x] Make a stopped run stay stopped
  Where: googlephotos-toolkit.user.js:2483-2539 (`actionWithFilter`), 2564 (`updateUI`), 2898 (`runAction`), 3018-3040 (`refreshAlbums`) and 3049 (Stop), plus test.js. Stop only clears `isProcessRunning`. A new run or an album refresh sets it again, and an old run still waiting on a request then carries on, even if it was trashing. From the audit, found by reading: reproduce it first.
  Done when: a test stops a trash run during a request, then tries a new run and an album refresh. Both are refused until the old run has ended, the old run sends no more trash requests, and a new run works afterwards.
- [x] Never let a filter match a photo whose details are unknown
  Where: googlephotos-toolkit.user.js:2385 (`extendMediaItemsWithMediaInfo`), 2067, 2080, 2082, 2151 and 2656, plus test.js. A missing size, width or height counts as 0, so "Less than" and the maximums match it. "No location" matches every album, shared-link and Locked Folder item, because those never get location data. From the audit, found by reading: reproduce it first.
  Done when: tests show that an empty details reply, or one that omits a requested photo, stops the run and says how many are missing. Less Than, Max Width and Max Height skip items with no value. A photo that simply has no description still passes "Description: Exclude". The location filter is hidden for albums, shared links and the Locked Folder. Dry-run previews and metadata export still work when details fail.
- [ ] Keep the old album list when an album refresh is stopped
  Where: googlephotos-toolkit.user.js:3027 (`refreshAlbums`), through 1710 (`getAllItems`), plus test.js. Pressing Stop during a refresh returns the albums read so far, and that partial list is saved and shown. "All" under Exclude Albums then misses albums, so an action could run on their photos. Found by reading: reproduce it first.
  Done when: a test stops a two-page refresh, and the saved album list and the dropdowns are unchanged.
- [x] Stop on every incomplete read
  Where: googlephotos-toolkit.user.js:1704 (`getAllItems`), 1730 (`getAllMediaInAlbumWithContext`), 2399 and 2434 (the library readers), 3265 (`loadAlbumList`) and 3282 (`scan()`), plus test.js. The Albums source logs a failed page and continues, and an empty reply in the middle of a list ends it quietly, against DECISIONS #12. From the audit, found by reading: reproduce it first.
  Done when: tests show that each reader stops on a failed page and on an empty reply to a request that carried a page token. An empty first reply also stops the read for an album listed as having items, but still counts as an empty list elsewhere. The library reader still ends normally when it runs out of photos by date. A duplicate scan stops if names and sizes are still missing after three tries, and creates no new groups.
- [ ] Never overwrite or lose a duplicate decision without a message
  Where: googlephotos-toolkit.user.js:3164 (`save()`) and 3395 (`persist()`), plus test.js. `persist()` writes every group from its own tab's memory, so with the finder open in two tabs a click in one brings back a Keep un-ticked in the other, and the next scan has the copies ready for the trash again (reproduced with two finders sharing one store). `save()` also hides a full or blocked storage, with the same result (found by reading).
  Done when: a click saves only the group it changed, a test with two finders on one store shows that the other's decision stays, and a failed save tells the owner that decisions are not being saved.
- [ ] Let Undo work on a confirmed group with nothing kept, and review restored copies again
  Where: googlephotos-toolkit.user.js:3449 (the Undo button) and 3386 (`group()`), plus test.js. Undo asks for a Keep first, though only confirming needs one. A group whose trashed copies were restored in Google Photos comes back as "Removed", which has no buttons. Both found by reading: reproduce them first.
  Done when: tests show that Undo works with no Keep, and that a "done" group found whole in a new scan is back under "To review".
- [ ] Restore only the Keep the owner chose when two photos in a group share Google's key
  Where: googlephotos-toolkit.user.js:3383 (`group()`) and 3395 (`persist()`), plus test.js. Keeps are saved by `dedupKey`, so after a scan both photos show as Keep, and un-ticking one no longer empties the list. Found by reading: reproduce it first.
  Done when: a test with two photos sharing a key restores only the chosen one, and decisions saved by older versions are still read.
- [ ] Protect the Duplicate Finder's log against spreadsheet formulas
  Where: googlephotos-toolkit.user.js:3509 (`downloadLog`). It only doubles quotes, so a photo whose file name starts with `=`, `+`, `-` or `@` puts a cell in the log that a spreadsheet can read as a formula. The metadata export already prevents this in `toCsvValue` (line 1643). Reproduced in Node with a made-up name.
  Done when: a test downloads a log with such names and those cells start with a single quote, while ordinary names are unchanged.
- [ ] Finish Phase 1's tests and check the whole script
  Where: test.js, scripts/checks.sh:67 and Phase 1 in docs/ROADMAP.md. Do it after the photo-safety fixes above, so the tests don't lock in those bugs.
  Done when: tests cover each remaining filter and every source with every action (`isActionAllowed`), and each test fails when its code is broken on purpose. `scripts/checks.sh` also runs `node --check googlephotos-toolkit.user.js`. The Phase 1 items are ticked.
- [ ] Close Phase 0 and correct the documents
  Where: Phase 0 in docs/ROADMAP.md, docs/chats/NEXT.md, README.md:73 and AGENTS.md:72
  Done when: Phase 0's CI item is ticked with a link to a merged pull request that passed CI and both reviews, or NEXT.md says what is missing. The test lists match `test.js`, and AGENTS.md:72 says this public repo never uses the owner's machine as a runner.
- [ ] Publish releases from a version tag (Phase 2)
  Where: new .github/workflows/release.yml, README.md:71-73 and Phase 2 in docs/ROADMAP.md
  Done when: the workflow runs only on `vX.Y.Z` tags, fails if the tag differs from `@version`, runs `scripts/checks.sh`, and attaches the script under its current file name. The README gives the steps. The phase is ticked only after the owner has pushed a tag and Tampermonkey offers the update. No agent pushes a tag without the owner's OK.
