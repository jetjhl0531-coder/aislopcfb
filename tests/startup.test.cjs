const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');
const fs = require('node:fs');
const path = require('node:path');

test('HTML loads every JavaScript file exactly once in declared order, with boot last', async () => {
  const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
  const files = ['js', 'data'].flatMap(dir => walk(path.join(root, dir)))
    .filter(file => file.endsWith('.js'))
    .map(file => './' + path.relative(root, file).split(path.sep).join('/')).sort();
  assert.deepEqual([...scriptPaths].sort(), files);
  assert.equal(scriptPaths[0], './data/catalog.js');
  assert.equal(scriptPaths[3], './data/loader.js');
  assert.equal(scriptPaths.at(-1), './js/main.js');
  assert.ok(html.includes('href="./css/styles.css"'));
  assert.ok(fs.statSync(path.join(root, 'css/styles.css')).size > 0);
  assert.equal(/<style>|<script>/.test(html), false);
  const { run, app } = await game();
  assert.equal(run('typeof start === "function" && typeof play === "function" && typeof importSave === "function"'), true);
  assert.ok(app.innerHTML.includes('War Room'));
});

test('startup loads all four configuration files from the top-level data directory', async () => {
  const { run, app, fetched } = await game();
  const expected = ['./data/geo.json', './data/t247.json', './data/recruiting.json', './data/rosters.json'];
  assert.deepEqual(fetched, expected);
  assert.deepEqual(fs.readdirSync(path.join(root, 'data')).sort(),
    [...expected.map(file => path.basename(file)), 'catalog.js', 'loader.js'].sort());
  assert.equal(fs.existsSync(path.join(root, 'js/data')), false);
  assert.equal(fs.existsSync(path.join(root, 'war-room-dynasty-bundle')), false);
  assert.equal(run('GEO.length > 0 && Object.keys(T247).length > 0 && WANT.length > 0 && ROSTER_LIMIT === 105'), true);
  assert.ok(app.innerHTML.includes('War Room'));
});


test('failed network fetch shows recovery instructions without touching a saved dynasty', async () => {
  const storage = { warroom2: 'existing backup' };
  const {app} = await game(storage, {readData: () => { throw Error('offline'); }});
  assert.match(app.innerHTML, /Data failed to load/);
  assert.match(app.innerHTML, /http.server/);
  assert.equal(storage.warroom2, 'existing backup');
});

test('invalid roster configuration is rejected during startup', async () => {
  const {app} = await game({}, {readData: url => {
    const data = JSON.parse(fs.readFileSync(path.resolve(root,url),'utf8'));
    if (url.endsWith('rosters.json')) data.rosterLimit = 1;
    return data;
  }});
  assert.match(app.innerHTML, /Data failed to load/);
});

test('catalog contains unique schools, valid conferences and hometowns', async () => {
  const {run} = await game();
  assert.equal(run('new Set(SCHOOLS.map(t=>t.n)).size===SCHOOLS.length'), true);
  assert.equal(run('SCHOOLS.every(t=>Object.hasOwn(CONF_GAMES,CONF[t.n])&&isState(HOME[t.n]))'), true);
});

test('eligible roster positions agree with configured total and starter targets', async () => {
  const {run} = await game();
  assert.equal(run('POS.reduce((s,k)=>s+ROSTER_SIZES[k],0)'), run('ROSTER_LIMIT'));
  assert.equal(run('POS.every(k=>N[k]>0&&N[k]<=ROSTER_SIZES[k]&&POSITION_TARGETS[k]>=0)'), true);
});
