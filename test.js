// Self-check for the riskiest pure logic in the userscript. Run: node test.js
// The script is one browser-only file, so this cuts the needed functions out of it by their markers.
const fs = require('fs');
const assert = require('assert');
const src = fs.readFileSync(__dirname + '/googlephotos-toolkit.user.js', 'utf8');
const between = (start, end) => {
  const a = src.indexOf(start), b = src.indexOf(end, a + start.length);
  assert(a >= 0 && b > a, `marker not found: ${start}`);
  return src.slice(a, b);
};

// 1. Date-from-filename parser: it rewrites "date taken" on many photos at once.
const parser = between('/*\n   * Finds the first plausible date', '//  High-level API operations');
const { parseDateFromFilename, formatParsedDate } = new Function(`${parser}; return { parseDateFromFilename, formatParsedDate };`)();
const cases = {
  'IMG_20230515_143022.jpg': '2023-05-15 14:30:22',
  'PXL_20230105_000512345.jpg': '2023-01-05 00:05:12', // Pixel: hour 00 + milliseconds
  'Screenshot_2023-05-15-14-30-22.png': '2023-05-15 14:30:22',
  '2023-05-15 143022.jpg': '2023-05-15 14:30:22',
  '2023-05-15 00-30-00.jpg': '2023-05-15 00:30:00', // 3.3.0 dropped the minutes
  '20230515143022.jpg': '2023-05-15 14:30:22',
  'IMG-20230515-WA0001.jpg': '2023-05-15 00:00:00',
  '2023_05_15_photo.jpg': '2023-05-15 00:00:00',
  'IMG_20230312_023000.jpg': '2023-03-12 02:30:00', // inside a US DST gap: must not be rejected
  'folder/sub/IMG_20200229_120000.jpg': '2020-02-29 12:00:00', // leap day, path stripped
};
for (const [name, want] of Object.entries(cases)) {
  const got = parseDateFromFilename(name);
  assert.strictEqual(got && formatParsedDate(got), want, name);
}
for (const name of ['holiday.jpg', 'IMG_20231345_120000.jpg', 'IMG_20230230.jpg']) {
  assert.strictEqual(parseDateFromFilename(name), null, `${name} should not parse`);
}

// 2. Duplicate Finder trash list: a confirmed group with nothing kept must never trash every copy.
const toTrashSrc = between('function toTrash()', 'function renderAll()');
const toTrash = (S) => new Function('S', `${toTrashSrc}; return toTrash();`)(S);
const items = [{ k: 'a', d: 'A' }, { k: 'b', d: 'B' }, { k: 'c', d: 'C' }];
const g = (status, keep) => ({ ids: [0, 1, 2], status, keep: new Set(keep) });
assert.deepStrictEqual(toTrash({ items, groups: [g('dup', [0])] }).map((x) => x.it.k), ['b', 'c']);
assert.deepStrictEqual(toTrash({ items, groups: [g('dup', [])] }), [], 'empty keep must trash nothing');
assert.deepStrictEqual(toTrash({ items, groups: [g('open', [0]), g('notdup', [0])] }), []);
// Google trashes by dedupKey, so a copy that shares its key with a photo that stays must stay too.
assert.deepStrictEqual(toTrash({ items: [...items, { k: 'a2', d: 'A' }], groups: [{ ...g('dup', [0]), ids: [0, 1, 3] }] }).map((x) => x.it.k), ['b'], 'same key as the kept photo');
assert.deepStrictEqual(toTrash({ items: [...items, { k: 'loose', d: 'B' }], groups: [g('dup', [0])] }).map((x) => x.it.k), ['c'], 'same key as a photo in no group');
// Two groups that would trash the same key: if one fails, the other must not trash its copy.
assert.deepStrictEqual(toTrash({ items: [...items, { k: 'e', d: 'E' }, { k: 'b2', d: 'B' }], groups: [g('dup', [0]), { ...g('dup', [3]), ids: [3, 4] }] }).map((x) => x.it.k), ['c'], 'same key as a copy in another group');

// 3. Paged reads: a failed page must stop the run, not return a partial list
//    (a partial "Exclude Albums" list would let Move to Trash hit photos that are in albums).
const pageHelper = between('function checkedPage(', '(function () {');
const getAllItemsSrc = between('async getAllItems(', 'async getAllTrashItems()') +
  between('async getLibraryItemsByTakenDate(', '/** Logs a short preview');
const Utils = new Function('log', `${pageHelper} ${between('function dateBounds(', 'function filterByDate(')} return class { constructor() { this.core = { isProcessRunning: true }; this.isProcessRunning = true; this.api = {}; } ${getAllItemsSrc} }`)(() => {});
const pages = async (...args) => {
  const pageId = args[args.length - 1];
  if (!pageId) return { items: [{ dedupKey: 'a' }], nextPageId: 'p2' };
  throw new Error('HTTP 429');
};

(async () => {
  await assert.rejects(new Utils().getAllItems(pages), /HTTP 429/, 'a failed page must throw, not return page 1 alone');

  // 4. A scan that fails halfway has already replaced the photo list: the old groups would point at other photos.
  const scanSrc = between('  async function scan() {', '  function rank(a, b) {');
  const finder = (api, state = S) => new Function('S', 'api', `
    ${pageHelper} ${between('async function loadAlbumList()', '/* ------------------------------------------------------------------ scan */')}
    const setTimeout = f => f(), h = (_, attrs) => attrs;
    let scanning = false, applying = false;
    const setStatus = t => S.message = t, renderAll = () => {}, renderBar = () => {}, load = () => ({}), console = { error() {} };
    const lower = (s) => s.toLowerCase(), stemOf = lower, rank = () => 0;
    ${between('const chunks = (a, n)', 'const thumb =')}
    ${scanSrc} ${toTrashSrc}
    return { scan, toTrash, loadAlbumList };`)(state, api);
  const menu = () => ({
    options: [{ value: 'library' }],
    append(option) { this.options.push(option); },
  });
  const S = { srcSelect: menu(), items: [], groups: [], albums: [{ mediaKey: 'album', title: 'Album' }], status: {}, opts: { source: 'library', type: 'both', same: true } };
  let library = ['copy1', 'copy2'], albumFails = false;
  const f = finder(() => ({
    getAlbums: async () => ({ items: S.albums }),
    getItemsByTakenDate: async () => ({ items: library.map((k) => ({ mediaKey: k, dedupKey: k })) }),
    getBatchMediaInfo: async (keys) => keys.map((k) => ({ mediaKey: k, fileName: k.replace(/\d/, ''), size: 1 })),
    getAlbumPage: async () => { if (albumFails) throw new Error('HTTP 429'); return { items: [] }; },
  }));
  await f.scan();
  S.groups[0].status = 'dup';
  assert.deepStrictEqual(f.toTrash().map((x) => x.it.k), ['copy2'], 'a good scan offers the extra copy');
  library = ['other1', 'keep2', 'copy1', 'copy2'];
  albumFails = true;
  await f.scan();
  assert.deepStrictEqual(f.toTrash().map((x) => x.it.k), [], 'a failed scan must not offer photos from the old groups');

  // Check the source rules independently of the buttons that use them.
  {
    const allowed = new Function(`${between('const SOURCE_ONLY_ACTIONS', '//  Response parsers')} return isActionAllowed;`)();
    const actions = new Function(`${between('const actions = [', 'const actionWarnings')} return actions;`)();
    const ordinary = ['toExistingAlbum', 'toNewAlbum', 'toTrash', 'toArchive', 'unArchive', 'toFavorite',
      'unFavorite', 'lock', 'copyDescFromOther', 'setDateFromFilename', 'exportMetadata'];
    const expected = {
      library: ordinary, search: ordinary, favorites: ordinary, sharedLinks: ordinary,
      albums: [...ordinary, 'removeFromAlbum'],
      trash: ['restoreTrash', 'exportMetadata'], lockedFolder: ['unLock', 'exportMetadata'],
    };
    assert.deepStrictEqual(actions.map((a) => a.elementId).sort(), [...new Set(Object.values(expected).flat())].sort());
    for (const [source, permitted] of Object.entries(expected)) {
      for (const { elementId } of actions) {
        assert.strictEqual(allowed(elementId, source), permitted.includes(elementId), `${source}: ${elementId}`);
      }
    }
  }

  const photos = ['a', 'b'].map(mediaKey => ({ mediaKey, dedupKey: mediaKey, timestamp: 5, creationTimestamp: 5 }));
  const album = { mediaKey: 'album', title: 'Album', itemCount: 2 };
  const badPages = [pages, ...[null, { items: [] }].map(empty => async (...args) =>
    args.at(-1) ? empty : { items: [photos[0]], nextPageId: 'p2' })];
  const u = new Utils();
  for (const read of [
    () => u.getAllItems(u.api.getAlbums),
    () => u.getAllMediaInAlbum('album'),
    async () => (await u.getAllMediaInAlbumWithContext('album')).items,
    () => u.getLibraryItemsByTakenDate({}),
    () => u.getLibraryItemsByUploadDate({}),
  ]) {
    for (const reply of [...badPages, async () => null]) {
      u.api = { getAlbums: reply, getAlbumPage: reply, getItemsByTakenDate: reply, getItemsByUploadedDate: reply };
      if (badPages.includes(reply)) await assert.rejects(read(), /HTTP 429|incomplete/i, String(read));
      else assert.deepStrictEqual(await read(), []);
    }
  }
  await assert.rejects(u.getAllMediaInAlbum('album', 2), /incomplete/i);
  await assert.rejects(u.getAllMediaInAlbumWithContext('album', 2), /incomplete/i);
  await assert.rejects(u.getAllMediaInSharedLink('link', 2), /incomplete/i);
  {
    const saved = { ...album, isShared: false };
    const core = new Function('getFromStorage', 'log', 'apiUtils', `return {
      apiUtils, isProcessRunning: true,
      ${between('async fetchMediaItems(', 'async applyFilters(')},
      ${between('async excludeAlbumItems(', 'async excludeSharedItems(')}
    };`)(() => [saved], () => {}, u);
    u.api.getAlbumPage = async () => ({ items: [] });
    const include = () => core.fetchMediaItems('albums', { albumsInclude: ['album'] });
    const exclude = () => core.excludeAlbumItems(photos, { albumsExclude: ['album'] });
    await assert.rejects(include(), /Refresh albums/i);
    await assert.rejects(exclude(), /Refresh albums/i);
    saved.itemCount = 0;
    assert.deepStrictEqual(await include(), []);
    assert.deepStrictEqual(await exclude(), photos);
  }
  u.api.getAlbumPage = async () => ({ itemCount: 0, items: [] });
  assert.deepStrictEqual(await u.getAllMediaInAlbum('album', 2), [], 'emptied since the last album refresh');
  u.api.getAlbumPage = async () => ({ itemCount: 2, items: [] });
  await assert.rejects(u.getAllMediaInAlbum('album'), /incomplete/i);
  const dates = [];
  u.api.getItemsByTakenDate = async ts => {
    dates.push(ts);
    return ts === null ? { items: photos, lastItemTimestamp: 5 } : null;
  };
  assert.deepStrictEqual(await u.getLibraryItemsByTakenDate({ lowerBoundaryDate: 0 }), photos);
  assert.deepStrictEqual(dates, [null, 4]);

  const details = keys => keys.map(mediaKey => ({ mediaKey, fileName: 'copy.jpg', size: 1 }));
  async function tryScan(source, overrides) {
    const state = { opts: { ...S.opts, source, moment: true }, status: {}, groups: [], albums: [], srcSelect: menu() };
    const reader = finder(() => ({
      getAlbums: async () => ({ items: [album] }),
      getAlbumPage: async () => ({ items: photos }),
      getItemsByTakenDate: async () => ({ items: photos }),
      getBatchMediaInfo: details, ...overrides,
    }), state);
    state.albumsReady = reader.loadAlbumList();
    await reader.scan();
    return state;
  }
  for (const [source, method] of [
    ['library', 'getAlbums'], ['library', 'getItemsByTakenDate'], ['library', 'getAlbumPage'],
    ['album', 'getAlbumPage'], ['album', 'getItemsByTakenDate'],
  ]) {
    for (const reply of badPages) {
      const state = await tryScan(source, { [method]: reply });
      assert.match(state.message, /^Scan failed: .*?(HTTP 429|incomplete|album list)/i, source + method);
      assert.deepStrictEqual(state.groups, []);
    }
  }
  for (const source of ['album', 'library']) {
    assert.match((await tryScan(source, { getAlbumPage: async () => null })).message, /^Scan failed: .*incomplete/i);
  }
  assert.strictEqual((await tryScan('library', { getAlbums: async () => null })).groups.length, 1);
  assert.match((await tryScan('library', { getItemsByTakenDate: async () => null })).message, /No photos/);
  const emptyAlbum = { getAlbums: async () => ({ items: [{ ...album, itemCount: 0 }] }), getAlbumPage: async () => null };
  assert.match((await tryScan('album', emptyAlbum)).message, /No photos/);
  assert.strictEqual((await tryScan('library', emptyAlbum)).groups.length, 1);
  // Google has no name or no size for some photos: the scan goes on without them in "Same name + size".
  assert.strictEqual((await tryScan('library', { getBatchMediaInfo: async keys => keys.map(mediaKey => ({ mediaKey, fileName: null, size: 1 })) })).groups.length, 1);
  // An empty page that names a next page is not the end.
  {
    const pages = async (ts, source, pid) => pid ? { items: photos } : { items: [], nextPageId: 'more' };
    assert.strictEqual((await tryScan('library', { getItemsByTakenDate: pages })).groups.length, 1);
    u.api.getItemsByTakenDate = pages;
    assert.deepStrictEqual(await u.getLibraryItemsByTakenDate({}), photos);
  }
  // An album list that comes back empty on a rescan keeps the old list and stops.
  {
    let albums = [album];
    const state = { opts: { ...S.opts, source: 'library', moment: true }, status: {}, groups: [], srcSelect: menu() };
    const reader = finder(() => ({
      getAlbums: async () => albums && { items: albums }, getAlbumPage: async () => ({ items: photos }),
      getItemsByTakenDate: async () => ({ items: photos }), getBatchMediaInfo: details,
    }), state);
    state.albumsReady = reader.loadAlbumList();
    await reader.scan();
    albums = null;
    await reader.scan();
    assert.match(state.message, /^Scan failed: .*album list/i);
    assert.strictEqual(state.albums.length, 1);
  }
  for (const recover of [true, false]) {
    let attempts = 0;
    const state = await tryScan('library', { getBatchMediaInfo: async keys => {
      if (++attempts === 1) throw new Error('HTTP 429');
      if (recover && attempts === 3) return details(keys);
      return keys.map(mediaKey => ({ mediaKey }));
    } });
    assert.strictEqual(attempts, 3);
    assert.strictEqual(state.groups.length, recover ? 1 : 0);
    if (recover) assert(state.groups[0].reasons.includes('same'));
    else assert.match(state.message, /^Scan failed:/);
  }

  {
    const many = Array.from({ length: 3001 }, (_, i) => ({ mediaKey: String(i) }));
    const requests = [];
    let completed = 0;
    const tick = () => new Promise(resolve => setTimeout(resolve, 0));
    const state = await tryScan('library', {
      getItemsByTakenDate: async () => ({ items: many }),
      getBatchMediaInfo: async keys => {
        requests.push(keys[0]);
        if (keys[0] === '0') return keys.map(mediaKey => ({ mediaKey }));
        await tick();
        completed++;
        return details(keys);
      },
    });
    assert.strictEqual(completed, 2, 'scan waits for both outstanding reads');
    await tick();
    assert.match(state.message, /^Scan failed:/);
    assert.deepStrictEqual(requests, ['0', '1000', '2000', '0', '0']);
    assert.deepStrictEqual(state.groups, []);
  }

  for (const source of ['album', 'library']) {
    let count = 2, contents = photos;
    const state = { opts: { ...S.opts, source }, status: {}, groups: [], srcSelect: menu() };
    const reader = finder(() => ({
      getAlbums: async () => {
        if (count === null) throw new Error('HTTP 429');
        return { items: [{ ...album, itemCount: count }] };
      },
      getAlbumPage: async () => ({ items: contents }),
      getItemsByTakenDate: async () => ({ items: photos }),
      getBatchMediaInfo: details,
    }), state);
    state.albumsReady = reader.loadAlbumList();
    await reader.scan();
    assert.strictEqual(state.groups.length, 1);
    count = 0;
    contents = [];
    await reader.scan();
    assert.match(state.message, source === 'album' ? /No photos/ : /Grouping/);
    assert.strictEqual(state.srcSelect.value, source);
    assert.deepStrictEqual(state.srcSelect.options.map(o => o.value), ['library', 'album']);
    count = null;
    await reader.scan();
    assert.match(state.message, /^Scan failed: .*album list/i);
    count = 2;
    await reader.scan();
    assert.match(state.message, /^Scan failed: .*incomplete/i);
  }

  // 5. Run the real filters and parsers on fake replies.
  {
    let lines = [], trashed = [], library = [], reply;
    const record = (line) => lines.push(line);
    const app = new Function('document', 'console', `${pageHelper + between('const sleep = (ms)', 'const core = new Core();')}
      return { Core, Api, ApiUtils, filterByLocation, libraryItemParse, albumItemParse, lockedFolderItemParse };`)({ querySelector: () => null }, { log: record, error: record });
    app.Api.prototype.makeApiRequest = async (rpcid, data) => {
      if (rpcid === 'lcxiM' || rpcid === 'EzkLib') return [library, null, null];
      if (rpcid === 'EWgK9e') return [[null, reply(data[0][0][0].map(([k]) => k))]];
      if (rpcid === 'XwAOJf') { trashed.push(...data[2]); return [[]]; }
      throw new Error(`unexpected request ${rpcid}`);
    };
    const raw = (k, px = 10) => [k, ['thumb', px, px], 1e12, `d-${k}`, 0, 1e12];
    const entry = (k, { name = `${k}.jpg`, description = null, size = 10 } = {}) => [k, [null, null, description, name, null, null, 1e12, 0, 1e12, size]];
    const full = (details = {}) => (keys) => keys.map((k) => entry(k, details[k]));
    const fail = () => { throw new Error('HTTP 500'); };
    const run = async (filter, answer, { action = 'toTrash', settings, dryRun = false, onCore, source = 'library' } = {}) => {
      lines = []; trashed = [];
      const core = new app.Core();
      reply = (keys) => { onCore?.(core); return answer(keys); };
      await core.actionWithFilter(action, filter, source, null, null, settings, { dryRun });
      return trashed;
    };
    const logged = (pattern) => lines.some((line) => pattern.test(line));
    const byName = { fileNameRegex: 'keep', fileNameMatchType: 'exclude' };

    const core = new app.Core();
    core.isProcessRunning = true;
    const check = async (items, filter, want) => {
      const result = await core.applyFilters(items, filter, 'search');
      assert.deepStrictEqual(result, want, JSON.stringify(filter));
    };
    const a = { mediaKey: 'a', dedupKey: 'A', duration: 1000, isFavorite: true, isOwned: false, isPartialUpload: true, isArchived: false };
    const b = { mediaKey: 'b', dedupKey: 'B', isLivePhoto: true, isFavorite: false, isOwned: true, isPartialUpload: false, isArchived: true };
    const unknown = {};
    const items = [a, b, unknown];
    for (const [filter, want] of [
      [{ mediaKeyRegex: '^a$' }, [a]], [{ mediaKeyRegex: '^a$', mediaKeyMatchType: 'exclude' }, [b, unknown]],
      [{ type: 'video' }, [a]], [{ type: 'image' }, [b, unknown]], [{ type: 'live' }, [b]],
      [{ favorite: 'true' }, [a]], [{ favorite: 'false' }, [b, unknown]], [{ excludeFavorites: 'true' }, [b, unknown]],
      [{ owned: 'true' }, [b, unknown]], [{ owned: 'false' }, [a]],
      [{ uploadStatus: 'full' }, [b]], [{ uploadStatus: 'partial' }, [a]],
      [{ archived: 'true' }, [b]], [{ archived: 'false' }, [a, unknown]],
    ]) await check(items, filter, want);

    const short = { duration: 999 }, long = { duration: 1001 };
    await check([short, a, long, unknown], { minDuration: '1' }, [a, long]);
    await check([short, a, long, unknown], { maxDuration: '1' }, [short, a]);
    const wide = { resWidth: 101, resHeight: 99 }, tall = { resWidth: 99, resHeight: 101 };
    const square = { resWidth: 100, resHeight: 100 };
    for (const [limit, other] of [['minWidth', wide], ['maxWidth', tall], ['minHeight', tall], ['maxHeight', wide]]) {
      await check([square, wide, tall, unknown], { [limit]: '100' }, [square, other]);
    }
    const dates = { lowerBoundaryDate: '2020-01-01', higherBoundaryDate: '2021-01-01' };
    const first = { timestamp: Date.UTC(2020, 0), creationTimestamp: Date.UTC(2019, 0) };
    const last = { timestamp: Date.UTC(2021, 0), creationTimestamp: Date.UTC(2020, 0) };
    const later = { timestamp: Date.UTC(2022, 0), creationTimestamp: Date.UTC(2021, 0) };
    await check([first, last, later, unknown], { ...dates, dateType: 'taken' }, [first, last]);
    await check([first, last, later, unknown], { ...dates, dateType: 'uploaded' }, [last, later]);

    const point = (...coordinates) => ({ geoLocation: { coordinates } });
    const sw = point(-10, -20), ne = point(10e7, 20e7), center = point(0, 0), empty = point();
    const box = { boundSouth: '-10', boundWest: '-20', boundNorth: '10', boundEast: '20' };
    await check([center, empty, unknown], { hasLocation: 'true' }, [center]);
    await check([center, empty, unknown], { hasLocation: 'false' }, [empty]);
    const outside = [point(-11, 0), point(11, 0), point(0, -21), point(0, 21)];
    await check([sw, ne, center, ...outside, point(0), point('bad', 0), empty, unknown], box, [sw, ne, center]);
    await check([sw, ne, center], { ...box, boundWest: '20', boundEast: '-20' }, [sw, ne]);

    // Exclusions use the deduplication key even when another source gives a different media key.
    const c = { mediaKey: 'c', dedupKey: 'C' };
    const copies = async (id) => [{ mediaKey: 'copy-' + id, dedupKey: id.toUpperCase() }];
    core.apiUtils.getAllMediaInAlbum = copies;
    core.apiUtils.getAllSharedLinks = async () => [{ linkId: 'b' }, { linkId: 'c' }];
    core.apiUtils.getAllMediaInSharedLink = copies;
    await check([a, b, c], { albumsExclude: 'a' }, [b, c]);
    await check([a, b, c], { albumsExclude: ['a', 'b'] }, [c]);
    await check([a, b, c], { excludeShared: 'true' }, [a]);

    library = ['a', 'b', 'c'].map((k) => raw(k));
    const sizes = full({ a: { size: 99 }, b: { size: 100 }, c: { size: 101 } });
    assert.deepStrictEqual(await run({ lowerBoundarySize: '100' }, sizes), ['d-c'], 'strict lower size');
    assert.deepStrictEqual(await run({ lowerBoundarySize: '5' }, full({ b: { size: null } })), ['d-a', 'd-c'], 'missing size');
    assert.deepStrictEqual(await run({ higherBoundarySize: '100' }, sizes), ['d-a'], 'strict upper size');
    assert.deepStrictEqual(await run({ sortBySize: 'true' }, sizes), ['d-c', 'd-b', 'd-a'], 'largest first');
    const names = full({ a: { name: 'keep.jpg' }, b: { description: 'keep' }, c: { name: null } });
    assert.deepStrictEqual(await run({ fileNameRegex: '^keep' }, names), ['d-a'], 'include filename');
    assert.deepStrictEqual(await run({ descriptionRegex: '^keep' }, names), ['d-b'], 'include description');
    for (const [when, answer, missing, settings] of [
      ['empty reply', () => [], 3],
      ['one photo left out', (keys) => full()(keys.slice(1)), 1],
      ['an entry without details', (keys) => keys.map((k, i) => (i ? entry(k) : [k])), 1],
      ['an entry with empty details', (keys) => keys.map((k, i) => (i ? entry(k) : [k, []])), 1],
      ['failed request', fail, 3],
      ['one failed request of several', (keys) => (keys[0] === 'b' ? fail() : full()(keys)), 1, { infoSize: 1 }],
    ]) {
      assert.deepStrictEqual(await run(byName, answer, { settings }), [], `${when}: nothing is trashed`);
      assert(logged(new RegExp(`Could not read the details of ${missing} photo\\(s\\)`)), `${when}: says ${missing} are missing`);
    }
    // "Exclude" matches a missing description, so details that hold nothing must not pass as a photo without one.
    const onlyDates = [null, null, null, null, null, null, 1e12, 0, 1e12, null, null];
    for (const details of [[null], [null, null, null, null], [[]], [[null, null, null]], onlyDates]) {
      const when = `details ${JSON.stringify(details)}`;
      assert.deepStrictEqual(await run({ descriptionRegex: 'private', descriptionMatchType: 'exclude' }, (keys) => keys.map((k) => [k, details])), [], `${when}: nothing is trashed`);
      assert(logged(/Could not read the details of 3 photo\(s\)/), `${when}: says 3 are missing`);
    }
    assert.deepStrictEqual(await run(byName, full({ a: { name: 'keep.jpg' } })), ['d-b', 'd-c'], 'complete reply');
    assert.deepStrictEqual(await run(byName, () => [], { onCore: (core) => { core.isProcessRunning = false; } }), [], 'stopped during the read');
    assert(logged(/\] Stopped$/) && !logged(/Could not read/), 'Stop is not reported as missing details');

    // Storage and quality of `b` are given, those of `c` are not: neither side of either filter may match `c`.
    const withStorage = (keys) => keys.map((k) => { const [key, d] = entry(k); return [key, [...d, { a: [1, 5, 2], b: [2, 0, 1], c: [null, null, null] }[k]]]; });
    for (const [filter, want] of [
      [{ space: 'consuming' }, ['d-a']], [{ space: 'non-consuming' }, ['d-b']],
      [{ quality: 'original' }, ['d-a']], [{ quality: 'storage-saver' }, ['d-b']],
    ]) assert.deepStrictEqual(await run(filter, withStorage), want, `${JSON.stringify(filter)} skips unknown values`);

    assert.deepStrictEqual(await run({ higherBoundarySize: '100' }, full({ b: { size: 1000 }, c: { size: null } })), ['d-a'], 'Less Than');
    library = [raw('a'), raw('b', 1000), raw('c', null)];
    for (const limit of ['maxWidth', 'maxHeight']) assert.deepStrictEqual(await run({ [limit]: '100' }, full()), ['d-a'], limit);

    // The library filters dates during the read, before applyFilters.
    library = [first, last, later, unknown].map(({ timestamp, creationTimestamp }, i) => {
      const row = raw(String(i));
      row[2] = timestamp;
      row[5] = creationTimestamp;
      return row;
    });
    assert.deepStrictEqual(await run({ ...dates, dateType: 'taken' }, full()), ['d-0', 'd-1'], 'library taken dates');
    assert.deepStrictEqual(await run({ ...dates, dateType: 'uploaded' }, full()), ['d-1', 'd-2'], 'library upload dates');

    // Excluding a date range must not match a photo without a date.
    library = [raw('a'), raw('b'), raw('c')];
    library[1][2] = library[1][5] = Date.UTC(2020, 5, 1);
    library[2][2] = library[2][5] = null;
    for (const source of ['library', 'search']) {
      for (const dateType of ['taken', 'uploaded']) {
        const filter = { dateType, intervalType: 'exclude', lowerBoundaryDate: '2020-01-01', higherBoundaryDate: '2021-01-01' };
        assert.deepStrictEqual(await run(filter, full(), { source }), ['d-a'], `${source}, ${dateType}: Exclude dates`);
      }
    }

    library = ['a', 'b'].map((k) => raw(k));
    assert.deepStrictEqual(await run(byName, full({ b: { name: null } })), ['d-a'], 'Filename: Exclude skips a photo with no name');
    assert.deepStrictEqual(await run({ descriptionRegex: 'private', descriptionMatchType: 'exclude' }, full({ b: { description: 'private' } })), ['d-a'], 'no description still passes Exclude');

    const unlocated = [app.libraryItemParse(raw('lib')), app.albumItemParse(raw('album')), app.lockedFolderItemParse(raw('locked'))];
    assert.deepStrictEqual(app.filterByLocation(unlocated, { hasLocation: 'false' }).map((x) => x.mediaKey), ['lib'], 'No Location');

    const visibilitySrc = between('function toggleVisibility(element, show)', 'function filterPreviewUpdate()') + between('function updateFilterVisibility()', 'lockedFolderTabState();');
    for (const [source, offered] of Object.entries({ library: true, search: true, favorites: true, albums: false, sharedLinks: false, lockedFolder: false, trash: false })) {
      const input = { disabled: false }, location = { style: {}, querySelectorAll: () => [input] };
      new Function('document', 'isActiveTab', `${visibilitySrc}; updateFilterVisibility();`)({ querySelector: (s) => (s === '.location' ? location : null) }, (tab) => tab === source);
      assert.strictEqual(!input.disabled, offered, `location filter for ${source}`);
      assert.strictEqual(location.style.display, offered ? '' : 'none', `location filter visibility for ${source}`);
    }

    // A location filter that is hidden but still set would be dropped silently, and the whole album would match.
    const runSrc = between('function hasChangedFromDefault(container)', 'function highlightActiveFilters()') + between('async function runAction(', 'function showContainer(');
    for (const [hidden, set, runs] of [[true, true, 0], [true, false, 1], [false, true, 1]]) {
      let started = 0;
      const radio = { checked: set, defaultChecked: false }, el = { classList: { add() {}, remove() {} } };
      const location = { style: { display: hidden ? 'none' : '' }, querySelectorAll: (s) => (s.includes('radio') ? [radio] : []) };
      await new Function('document', 'core', 'actions', 'currentSource', 'isActionAllowed', 'getFormData', 'validateFilter', 'disableActionBar', 'updateUI', 'showActionButtons', 'log', `${runSrc}; return runAction('toTrash');`)(
        { querySelector: (s) => (s === '.location' ? location : null), getElementById: () => el }, { actionWithFilter: async () => { started++; } }, [{ elementId: 'toTrash' }], () => 'albums', () => true, () => ({}), () => null, () => {}, () => {}, () => {}, () => {});
      assert.strictEqual(started, runs, `location filter hidden: ${hidden}, set: ${set}`);
    }

    // Without a details filter, failed details must not get in the way: names in a preview and in an export are optional.
    assert.deepStrictEqual(await run({}, fail, { dryRun: true }), []);
    assert(logged(/DRY RUN: 2 item/) && logged(/\] {3}a {2}\(/) && logged(/\] {3}b {2}\(/), 'dry run still lists the items');
    let csv = '';
    app.ApiUtils.prototype.downloadTextFile = (name, content) => { csv = content; };
    await run({}, fail, { action: 'exportMetadata' });
    assert.deepStrictEqual(csv.trim().split('\r\n').slice(1).map((row) => row.split(',')[0]), ['a', 'b'], 'export still has every row');
    await run({}, (keys) => keys.map((k) => entry(k, { name: null, size: null, description: 'kept' })), { action: 'exportMetadata' });
    assert.strictEqual(csv.match(/kept/g)?.length, 2, 'export keeps what a photo without a name and size does have');
  }

  // 6. The window's footer shows GPTK_VERSION: it must be the version the browser installed.
  assert.strictEqual(src.match(/GPTK_VERSION = '([^']+)'/)[1], src.match(/@version\s+(\S+)/)[1], 'GPTK_VERSION differs from @version');

  // 7. While photos are moving to the trash, only what was confirmed at the start counts, whatever is clicked meanwhile.
  //    Runs the whole Duplicate Finder on a fake page, through its real buttons.
  const finderSrc = pageHelper + between('const W = typeof unsafeWindow', '/* ------------------------------------------------------------------ launcher */');
  class El {
    constructor(tag) { Object.assign(this, { tag, nodeType: 1, kids: [], on: {}, style: {}, className: '' }); }
    get options() { return this.kids; }
    append(...kids) { for (const kid of kids) { if (kid instanceof El) kid.parent = this; this.kids.push(kid); } }
    get firstChild() { return this.kids[0]; }
    remove() { this.parent.kids.splice(this.parent.kids.indexOf(this), 1); }
    replaceWith() {}
    setAttribute(k, v) { this[k] = k === 'disabled' || k === 'checked' ? true : v; }
    addEventListener(type, f) { this.on[type] = f; }
    getContext() { return {}; }
  }
  const all = (el) => (el instanceof El ? [el, ...el.kids.flatMap(all)] : []);
  const text = (el) => (el instanceof El ? el.kids.map(text).join('') : el);
  const photo = (mediaKey, dedupKey, px, timestamp) => ({ mediaKey, dedupKey, resWidth: px, resHeight: px, timestamp });
  const heldBackOldest = [photo('z1', 'z1', 200, Date.UTC(2020, 0)), photo('z2', 'z2', 100, Date.UTC(2015, 0)), photo('z3', 'z1', 100, Date.UTC(2010, 0))]; // z3 has z1's key
  const sharedByGroups = ['x1', 'x2', 'x3', 'y1', 'y2', 'y3'].map((k) => photo(k, k[1] === '2' ? 'shared' : k, 100, 1e12)); // x2 and y2 have one key
  const fakeLibrary = [photo('x1', 'x1', 100, 1e12), photo('x2', 'x2', 100, 1e12), photo('x3', 'x1', 100, 1e12), // x3 has x1's key
    photo('y1', 'y1', 200, 2e12), photo('y2', 'y2', 100, 1e12)];
  for (const succeeds of [true, false]) {
    const when = succeeds ? 'paused request succeeds' : 'paused request fails';
    let reads = 0, confirms = 0, release, sent = [], library = fakeLibrary, failAlbum = false;
    const paused = new Promise((resolve, reject) => { release = () => (succeeds ? resolve() : reject(new Error('HTTP 500'))); });
    const gptkApi = {
      getAlbums: async () => ({ items: [{ mediaKey: 'album', title: 'Album' }] }),
      getAlbumPage: async () => ({ items: ['x2', 'y2', 'shared', 'x3', 'y3'].map((dedupKey) => ({ dedupKey })) }),
      getItemsByTakenDate: async () => { reads++; return { items: library }; },
      getBatchMediaInfo: async (keys) => keys.map((k) => ({ mediaKey: k, fileName: `${k[0]}.jpg`, size: 1 })),
      addItemsToAlbum: async (keys, album) => { sent.push(`${album} ${keys}`); if (sent.length === 1 && confirms === 1) await paused; if (failAlbum) { failAlbum = false; throw new Error('HTTP 500'); } },
      setItemsTimestamp: async (list) => { sent.push(`date ${list.map((x) => `${x.dedupKey} ${x.timestampSec}`)}`); },
      moveItemsToTrash: async (keys) => { sent.push(`trash ${keys}`); },
    };
    const store = {}, body = new El('body');
    const { S: state, open } = new Function('window', 'document', 'localStorage', 'alert', 'confirm', 'console', `'use strict'; ${finderSrc}; return { S, open };`)(
      { gptkApi }, { body, createElement: (tag) => new El(tag) }, { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
      () => {}, () => { confirms++; return true; }, { error() {}, warn() {} });
    const button = (label, within = body) => {
      const found = all(within).find((el) => el.tag === 'button' && label.test(text(el)));
      assert(found, `${when}: no button ${label}`);
      return found;
    };
    const options = () => all(body).filter((el) => el.tag === 'label' && /kept photo/.test(text(el))).map((el) => el.kids[0]);
    const groupEls = () => all(body).filter((el) => /^group /.test(el.className));

    Object.assign(state.opts, { looks: false, moment: false });
    open();
    await button(/^Scan$/).on.click();
    assert.deepStrictEqual(state.groups.map((x) => x.ids.map((i) => state.items[i].k)), [['x1', 'x2', 'x3'], ['y1', 'y2']], `${when}: groups found`);
    for (let i = 0; i < 2; i++) button(/^Duplicates: keep selected/).on.click();
    button(/^Duplicates 2$/).on.click();

    // The handlers as they were before the lock: calling them later proves the confirmed copy holds without the lock too.
    const yGroup = groupEls()[1];
    const scan = button(/^Scan$/), move = button(/^Move 2 to trash/), undoY = button(/^Undo$/, yGroup), keepY1 = button(/^Keep ✓/, yGroup), [albumsOption, dateOption] = options();
    const moving = move.on.click();
    assert.deepStrictEqual(sent, ['album x1'], `${when}: paused in the first group`);
    const locked = [button(/^Scan$/), button(/^Moving to trash/), ...options(), ...groupEls().flatMap(all).filter((el) => el.tag === 'button')];
    assert.strictEqual(locked.length, 4 + 5 + 4, `${when}: Scan, Move, 2 options, and the buttons of both groups`);
    assert.deepStrictEqual(locked.filter((el) => !el.disabled).map((el) => text(el) || el.tag), [], `${when}: left unlocked`);

    // Not awaited until the request is released: with a broken guard this would hang, and Node would exit 0.
    const others = [scan.on.click(), move.on.click()];
    undoY.on.click(); // before the un-tick: it refuses a group with nothing kept
    keepY1.on.click();
    albumsOption.on.change({ target: { checked: false } });
    dateOption.on.change({ target: { checked: true } });
    assert.deepStrictEqual([state.groups[1].status, state.groups[1].keep.size, state.keepAlbums, state.oldestDate], ['open', 0, false, true], `${when}: the old handlers did run`);
    release();
    await Promise.all([moving, ...others]);
    assert.deepStrictEqual([reads, confirms], [1, 1], `${when}: no second scan or run`);
    assert.deepStrictEqual(sent, succeeds ? ['album x1', 'trash x2', 'album y1', 'trash y2'] : ['album x1', 'album y1', 'trash y2'], `${when}: only what was confirmed`);

    assert.deepStrictEqual([button(/^Scan$/), ...options()].map((el) => !!el.disabled), [false, false, false], `${when}: unlocked again`);
    if (!succeeds) {
      sent = [];
      assert(groupEls().flatMap(all).every((el) => !el.disabled), 'the failed group can be changed again');
      const retry = button(/^Move 1 to trash/);
      assert(!retry.disabled, 'the failed group can be moved again');
      await retry.on.click();
      assert.deepStrictEqual(sent, ['trash x2'], 'a second run sends only the failed group');
    }
    await button(/^Scan$/).on.click();
    assert.strictEqual(reads, 2, `${when}: scanning works again`);

    // "Oldest date" looks at the whole group, also at a copy that stays because it shares the kept photo's key.
    library = heldBackOldest;
    sent = [];
    await button(/^Scan$/).on.click();
    options()[1].on.change({ target: { checked: true } });
    button(/^Duplicates: keep selected/).on.click();
    await button(/^Move 1 to trash/).on.click();
    assert.deepStrictEqual(sent, [`date z1 ${Date.UTC(2010, 0) / 1000}`, 'trash z2'], `${when}: the held-back copy's date is used, its key is not trashed`);

    // Two groups share a key and the first one's album transfer fails: the second must not trash the first one's copy.
    library = sharedByGroups;
    sent = [];
    await button(/^Scan$/).on.click();
    options()[0].on.change({ target: { checked: true } });
    options()[1].on.change({ target: { checked: false } });
    for (let i = 0; i < 2; i++) button(/^Duplicates: keep selected/).on.click();
    button(/^Duplicates 2$/).on.click();
    const tiles = () => groupEls().map((el) => all(el).filter((x) => /^tile( |$)/.test(x.className)).map((x) => `${x.className.trim()}: ${text(x.kids[x.kids.length - 1])}`));
    const before = ['tile keep: Keep ✓  (suggested)', 'tile: Stays', 'tile drop: Will be trashed'];
    assert.deepStrictEqual(tiles(), [before, before], `${when}: a held-back copy is shown as staying`);
    failAlbum = true;
    await button(/^Move 2 to trash/).on.click();
    assert.deepStrictEqual(sent, ['album x1', 'album y1', 'trash y3'], `${when}: a key shared by two groups is never trashed`);
    assert.deepStrictEqual(tiles(), [before], `${when}: the failed group is still marked as duplicates`);
    button(/^Removed 1$/).on.click();
    const [[, heldBack, removed]] = tiles();
    assert.strictEqual(heldBack, 'tile: Stays', `${when}: a held-back copy is not shown as removed`);
    assert.match(removed, /^tile drop: /, `${when}: the trashed copy is shown as removed`);

    // A confirmed group whose last Keep was un-ticked goes back to review on the next scan; other decisions are restored.
    library = [photo('v1', 'v1', 200, 1e12), photo('v2', 'v2', 100, 1e12)];
    const decisions = () => state.groups.map((x) => [x.status, [...x.keep].map((i) => state.items[i].k)]);
    await button(/^Scan$/).on.click();
    button(/^Duplicates: keep selected/).on.click();
    button(/^Duplicates 1$/).on.click();
    button(/^Keep ✓/).on.click();
    assert.deepStrictEqual(decisions(), [['dup', []]], `${when}: confirmed, then nothing kept`);
    await button(/^Scan$/).on.click();
    assert.deepStrictEqual(decisions(), [['open', ['v1']]], `${when}: nothing kept goes back to review`);
    button(/^To review 1$/);
    assert(button(/^Move 0 to trash/).disabled, `${when}: nothing to trash after the rescan`);

    // The fake page's replaceWith does nothing, so the group's first buttons stay in place after a Keep click.
    button(/^Keep this one/).on.click(); // v2, not the suggested photo
    button(/^Keep ✓/).on.click(); // un-ticks v1
    button(/^Duplicates: keep selected/).on.click();
    await button(/^Scan$/).on.click();
    assert.deepStrictEqual(decisions(), [['dup', ['v2']]], `${when}: a saved Keep is restored`);
    assert(!button(/^Move 1 to trash/).disabled, `${when}: its other copy can be trashed`);

    button(/^Duplicates 1$/).on.click();
    button(/^Keep ✓/).on.click();
    button(/^Not duplicates$/).on.click();
    await button(/^Scan$/).on.click();
    assert.deepStrictEqual(decisions(), [['notdup', ['v1']]], `${when}: "not duplicates" is restored without a Keep`);
  }

  // 8. After Stop, nothing new starts until the old run has ended, and the old run sends no more trash requests.
  //    Runs the real toolkit code, down to the requests, on a fake page.
  const toolkitSrc = [
    pageHelper + between('const sleep = (ms)', 'const core = new Core();'),
    between('function currentSource() {', 'function hasChangedFromDefault'),
    between('const actions = [', 'function showContainer('),
    between('async function refreshAlbums() {', 'function advancedSettingsListenersSetUp() {'),
  ].join('\n');
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  for (const succeeds of [true, false]) {
    const when = succeeds ? 'paused requests succeed' : 'paused requests fail';
    let reads = 0, albumReads = 0, trashRequests = 0, ok = succeeds, gate = null, release, expected = /rpcids=XwAOJf&/;
    const pause = () => { gate = new Promise((resolve) => { release = resolve; }); };
    const trash = Object.assign(new El('button'), { id: 'toTrash', classList: { add() {}, remove() {} } }), stop = new El('button');
    const fakeDocument = { querySelector: () => null, querySelectorAll: (sel) => (sel.includes('.action') ? [trash] : []), getElementById: (id) => ({ toTrash: trash, stopProcess: stop })[id] ?? null };
    const fakeFetch = async (url) => {
      assert.match(url, expected, 'only these requests reach the network here');
      trashRequests++;
      await gate;
      return ok ? { ok: true, text: async () => '[["wrb.fr","XwAOJf","[[]]"]]' } : { ok: false, status: 500, statusText: '' };
    };
    const { Api, core, runAction, refreshAlbums, updateUI } = new Function('document', 'window', 'windowGlobalData', 'console', 'Storage', 'setTimeout', 'fetch', `'use strict'; ${toolkitSrc}
      const addAlbums = () => {}, highlightActiveFilters = () => {}, refreshPreviewToggleSafe = () => {}, showActionButtons = () => {};
      const core = new Core(), apiUtils = new ApiUtils(core);
      core.onStateChange = updateUI;
      controlButtonsListeners();
      return { Api, core, runAction, refreshAlbums, updateUI };`)(
      fakeDocument, { confirm: () => true, location: { pathname: '/', href: '' } }, { path: '/', at: 'x' }, { log() {}, error() {} }, undefined, (f) => setImmediate(f), fakeFetch);
    const readLibrary = Api.prototype.getItemsByTakenDate;
    Api.prototype.getItemsByTakenDate = async () => { reads++; return { items: Array.from({ length: 1000 }, (_, i) => ({ mediaKey: `m${i}`, dedupKey: `d${i}`, timestamp: 1e12 })) }; };
    Api.prototype.getAlbums = async () => { albumReads++; await gate; return { items: [{ mediaKey: 'album', title: 'Album' }] }; };
    const check = (counts, busy, message) => assert.deepStrictEqual(
      { reads, albumReads, trashRequests, trashDisabled: trash.disabled, stop: stop.style.display },
      { ...counts, trashDisabled: busy, stop: busy ? 'block' : 'none' }, `${when}: ${message}`);

    pause();
    const oldRun = runAction('toTrash');
    await tick();
    const atStop = { reads: 1, albumReads: 0, trashRequests: 3 }; // 1000 photos are 4 requests, 3 at a time
    check(atStop, true, 'paused while trashing');
    stop.on.click();
    updateUI(); // as a filter change does
    check(atStop, true, 'the buttons stay locked after Stop');
    // Not awaited until the requests are released: with a broken guard this would hang, and Node would exit 0.
    const refused = [runAction('toTrash'), core.actionWithFilter('toTrash', {}, 'library'), refreshAlbums()];
    await tick();
    check(atStop, true, 'a new run and an album refresh are refused');
    release();
    await Promise.all([oldRun, ...refused]);
    check(atStop, false, 'the old run ended without another trash request');

    ok = true;
    await refreshAlbums();
    check({ reads: 1, albumReads: 1, trashRequests: 3 }, false, 'an album refresh works again');
    await runAction('toTrash');
    const afterNewRun = { reads: 2, albumReads: 1, trashRequests: 7 };
    check(afterNewRun, false, 'a new run works again');

    // A stopped album refresh also has to end first.
    pause();
    const refresh = refreshAlbums();
    stop.on.click();
    updateUI();
    const refusedRun = runAction('toTrash');
    await tick();
    check({ ...afterNewRun, albumReads: 2 }, true, 'a run is refused during a stopped refresh');
    release();
    await Promise.all([refresh, refusedRun]);
    check({ ...afterNewRun, albumReads: 2 }, false, 'the stopped refresh ended');
    await runAction('toTrash');
    check({ reads: 3, albumReads: 2, trashRequests: 11 }, false, 'a run works after the refresh');

    // A task started from the console sets the running flag itself: no run may start next to it.
    core.isProcessRunning = true;
    await core.actionWithFilter('toTrash', {}, 'library');
    core.isProcessRunning = false;
    assert.strictEqual(reads, 3, `${when}: a run is refused next to a console task`);

    // A failed read is tried 3 times, but not again after Stop.
    Api.prototype.getItemsByTakenDate = readLibrary;
    expected = /rpcids=lcxiM&/;
    ok = false;
    gate = null;
    trashRequests = 0;
    await assert.rejects(core.api.getItemsByTakenDate(null, null, null), /HTTP 500/);
    assert.strictEqual(trashRequests, 3, `${when}: a request outside a run is retried`);
    pause();
    trashRequests = 0;
    const failedRead = runAction('toTrash');
    await tick();
    stop.on.click();
    release();
    await failedRead;
    assert.strictEqual(trashRequests, 1, `${when}: a failed library read is not sent again after Stop`);
  }
  console.log(`ok: 98 source/action pairs, filter matches and boundaries, ${Object.keys(cases).length + 3} date cases, 6 trash-list cases, paged reads and duplicate scans, 11 missing-details cases, 1 complete-reply case, 1 stop case, 4 storage and quality cases, 3 upper-limit cases, 4 exclude-dates cases, 1 no-name case, 1 description case, 1 No-Location case, 1 location-visibility case, 3 hidden-location cases, 1 dry-run case, 2 export cases, 1 version case, 2 locked-move cases, 1 oldest-date case, 1 shared-key case, 1 saved-Keep case, 2 stopped-run cases`);
})().catch((e) => { console.error(e); process.exit(1); });
