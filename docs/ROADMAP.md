# Roadmap

Phases in order. Build only what the current phase needs. Tick an item when it's merged, with a sub-bullet saying when and where (pull request, DECISIONS numbers).

## Before the template (done)
- [x] Google Photos Toolkit 3.3.0 with patches, and the separate duplicate finder
  - 2026-11-20
- [x] Duplicate finder merged into the one script; README and license; updates from this repo's releases (v3.4.0)
  - 2026-11-20
- [x] Fixes for cases where the wrong photos could be trashed; Similarity filter removed (v3.4.1)
  - 2026-11-20
- [x] `test.js`: dates from filenames, the trash list, a failed page read
  - 2026-11-20

## Phase 0 — Set up (2026-12-24)
- [x] `scripts/checks.sh` runs the project's checks (`node test.js`)
- [x] The branch `adopt-template` is merged into `main`
- [x] The ruleset is on (`scripts/setup-github.sh`, DECISIONS #2): `main` takes pull requests only
- [x] CI passes on a pull request (`docs/CI.md`)
  - 2026-12-27, [#4](https://github.com/GuerraSa/googlephotos-toolkit/pull/4): CI and both reviews passed

**Done when:** a pull request goes through both reviews and CI and is merged.

## Phase 1 — Tests for the code that changes the library
Today `test.js` covers dates from filenames, incomplete page reads, failed duplicate scans, every filter, every source with every action, filters on photos with missing or unknown details (size, width, height, storage, quality, date, name, description, location), where the location filter is offered and how a hidden selection blocks a run, Dry run and metadata export when details can't be read, the version in the footer, stopped runs and album refreshes, and the Duplicate Finder's trash list, move to trash and saved decisions.
- [x] The filters: each one keeps and drops the right items, including items with missing details
  - 2026-12-30
- [x] The Duplicate Finder's "Move to trash": album carry-over, oldest date, and a failure halfway
- [x] Which actions are allowed for which source (`isActionAllowed`)
  - 2026-12-30

**Done when:** `test.js` covers each with fake replies instead of Google's, and each test fails when its code is broken on purpose.

## Phase 2 — Releases from a version tag
The AliExpress and Facebook toolkits have a `release.yml`; this repo has none.
- [ ] A pushed tag `vX.Y.Z` checks `@version`, runs `test.js` and publishes the release with the script attached
- [ ] The README's Development section says how to release

**Done when:** the owner has pushed a tag and Tampermonkey offers the update.
