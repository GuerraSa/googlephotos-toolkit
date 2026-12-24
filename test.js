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
const toTrashSrc = src.split('\n').find((l) => l.trim().startsWith('function toTrash()'));
const toTrash = (S) => new Function('S', `${toTrashSrc}; return toTrash();`)(S);
const items = [{ k: 'a' }, { k: 'b' }, { k: 'c' }];
const g = (status, keep) => ({ ids: [0, 1, 2], status, keep: new Set(keep) });
assert.deepStrictEqual(toTrash({ items, groups: [g('dup', [0])] }).map((x) => x.it.k), ['b', 'c']);
assert.deepStrictEqual(toTrash({ items, groups: [g('dup', [])] }), [], 'empty keep must trash nothing');
assert.deepStrictEqual(toTrash({ items, groups: [g('open', [0]), g('notdup', [0])] }), []);

// 3. Paged reads: a failed page must stop the run, not return a partial list
//    (a partial "Exclude Albums" list would let Move to Trash hit photos that are in albums).
const getAllItemsSrc = between('async getAllItems(', 'async getAllAlbums()');
const Utils = new Function('log', `return class { constructor() { this.core = { isProcessRunning: true }; this.api = {}; } ${getAllItemsSrc} }`)(() => {});
const pages = async (...args) => {
  const pageId = args[args.length - 1];
  if (!pageId) return { items: [{ dedupKey: 'a' }], nextPageId: 'p2' };
  throw new Error('HTTP 429');
};

(async () => {
  await assert.rejects(new Utils().getAllItems(pages), /HTTP 429/, 'a failed page must throw, not return page 1 alone');

  // 4. A scan that fails halfway has already replaced the photo list: the old groups would point at other photos.
  const scanSrc = between('  async function scan() {', '  function rank(a, b) {');
  const finder = (api) => new Function('S', 'api', `
    let scanning = false;
    const setStatus = () => {}, renderAll = () => {}, renderBar = () => {}, load = () => ({}), console = { error() {} };
    const lower = (s) => s.toLowerCase(), stemOf = lower, rank = () => 0;
    const chunks = (list) => [list], pool = async (list, n, f) => { for (const x of list) await f(x); };
    ${scanSrc} ${toTrashSrc}
    return { scan, toTrash };`)(S, api);
  const S = { items: [], groups: [], albums: [{ mediaKey: 'album', title: 'Album' }], status: {}, opts: { source: 'library', type: 'both', same: true } };
  let library = ['copy1', 'copy2'], albumFails = false;
  const f = finder(() => ({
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

  // 5. Filters on names and sizes: when a details request fails, stop. Without a name, "Filename: Exclude" keeps the photo.
  const infoSrc = between('async executeWithConcurrency(', 'async copyOneDescriptionFromOther(').replace(/\/\*\*[\s\S]*?\*\//g, '');
  const batchSrc = infoSrc.slice(0, infoSrc.indexOf('\n      }\n') + 9) + infoSrc.slice(infoSrc.indexOf('async getBatchMediaInfoChunked('));
  const extendSrc = between('async extendMediaItemsWithMediaInfo(', '/**\n       * Pages through the timeline');
  const [Info, Core] = new Function('log', 'errorMessage', 'splitArrayIntoChunks', `return [class { ${batchSrc} }, class { ${extendSrc} }]`)(
    () => {}, String, (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n)));
  const details = (fails) => Object.assign(new Core(), { apiUtils: Object.assign(new Info(), { core: { isProcessRunning: true }, infoSize: 1000, maxConcurrentBatchApiReq: 1,
    api: { getBatchMediaInfo: async (keys) => { if (fails) throw new Error('HTTP 500'); return keys.map((k) => ({ mediaKey: k, fileName: `${k}.jpg` })); } } }) });
  const photos = [{ mediaKey: 'a' }, { mediaKey: 'b' }];
  assert.deepStrictEqual((await details(false).extendMediaItemsWithMediaInfo(photos)).map((x) => x.fileName), ['a.jpg', 'b.jpg']);
  await assert.rejects(details(true).extendMediaItemsWithMediaInfo(photos), /2 photo\(s\)/, 'missing details must stop the run');
  // Names in a dry run's preview are optional, so that read must not throw.
  assert.deepStrictEqual([...await details(true).apiUtils.getBatchMediaInfoChunked(photos)], []);

  // 6. The window's footer shows GPTK_VERSION: it must be the version the browser installed.
  assert.strictEqual(src.match(/GPTK_VERSION = '([^']+)'/)[1], src.match(/@version\s+(\S+)/)[1], 'GPTK_VERSION differs from @version');
  console.log(`ok: ${Object.keys(cases).length + 3} date cases, 3 trash-list cases, 1 paged-read case, 2 scan cases, 3 photo-details cases, 1 version case`);
})().catch((e) => { console.error(e); process.exit(1); });
