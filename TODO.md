# TODO

Small open items: bugs and requests that aren't in a phase of `docs/ROADMAP.md` yet, most important first. `aihub workflow --auto` does the first unchecked one, so each is a task an agent can finish alone: a short line, with where in the code and "Done when:" indented below it. What waits on the owner goes in `docs/chats/NEXT.md` instead.

- [ ] Clear the old groups when a Duplicate Finder scan fails
  Where: googlephotos-toolkit.user.js:3302 and 3333. A scan replaces `S.items` first and `S.groups` last. If it fails in between (an album page can't be read, say), the groups from the earlier scan point at other photos, and "Move N to trash" stays clickable and trashes those. Reproduced in Node with fake replies: a photo that was in no group was sent to the trash.
  Done when: a test runs a good scan, marks a group as duplicates, then runs a scan that fails while reading albums, and `toTrash()` returns nothing or only the photos the owner marked.
- [ ] Stop the run when photo details can't be read
  Where: googlephotos-toolkit.user.js:2377 (`extendMediaItemsWithMediaInfo`), through line 1902. A failed request for names and sizes is logged and skipped, so those items have no name or size. "Filename: Exclude", "Description: Exclude" and "Size: Less than" then keep them, and the action (Move to trash included) runs on photos the filter should have skipped. Reproduced in Node with fake replies. DECISIONS #12 already does this for page reads.
  Done when: a test where one details request fails shows that the run stops before any action, and Dry run and metadata export still work when it fails for them.
- [ ] Show the real version in the window's footer
  Where: googlephotos-toolkit.user.js:63 (`GPTK_VERSION`), shown at line 408. The footer says 3.3.0-patch.3 while `@version` is 3.4.1.
  Done when: the footer shows the script's own version, and `test.js` fails if it differs from `@version`.
