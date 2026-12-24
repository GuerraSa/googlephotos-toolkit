# History

What was merged or built, one paragraph each, newest first: pull request, DECISIONS numbers, and how it was checked. `NEXT.md` stays short by moving its finished items here.

**v3.4.2 (2026-12-24, not released yet):** a failed Duplicate Finder scan no longer leaves old groups that point at other photos; a run stops when names and sizes can't be read, instead of letting photos past "Exclude" and "Less than"; the footer shows the real version. Checked in `test.js` with fake replies, each test failing on the old code. Not tried on the live site.

**Project template added (2026-12-24, #1):** added to an existing project: AGENTS.md, the agents, the docs, TODO.md, `scripts/checks.sh` (it runs `node test.js`) and `checks.yml` (DECISIONS #1 to #9). The GitLab and own-runner files were left out. No change to the userscript. The new `.gitattributes` (LF line endings) also fixes `test.js` on Windows clones checked out with CRLF, where it couldn't find its markers (DECISIONS #15).

**Before the template (2026-11-20):** all in one day, pushed straight to `main`. First the patched toolkit 3.3.0 and the separate duplicate finder. v3.4.0: both merged into one script, with a README, the license and updates from this repo's releases. v3.4.1: fixes for the duplicate finder and Exclude Albums, where the wrong photos could be trashed; the Similarity filter removed; `test.js` added.
