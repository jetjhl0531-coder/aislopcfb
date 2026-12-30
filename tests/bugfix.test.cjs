// Run from the project root: node --test tests/bugfix.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .match(/<script>([\s\S]*?)<\/script>/)[1];

async function game(storage = {}) {
  const app = { innerHTML: '' };
  const context = vm.createContext({
    document: {
      getElementById: id => id === 'app' ? app : null,
      documentElement: { style: { setProperty() {} } },
    },
    localStorage: storage,
    fetch: async url => ({ json: async () => JSON.parse(fs.readFileSync(path.resolve(root, url), 'utf8')) }),
    scrollTo() {},
    FileReader: class {
      readAsText(file) { this.result = file.text; this.onload(); }
    },
  });
  vm.runInContext("let testSeed = 123456789; Math.random = () => ((testSeed = (Math.imul(testSeed, 1664525) + 1013904223) >>> 0) / 4294967296);", context);
  await vm.runInContext(script, context);
  return { run: expression => vm.runInContext(expression, context), app, storage, context };
}

test('playoff auto bids select conference champions, not higher-ranked G6 runners-up or independents', async () => {
  const { run } = await game();
  run(`G = { s: 0, std: Object.fromEntries(SCHOOLS.map(x => [x.n, [0,0,0,0]])) };
    G.std['Boise State'] = [7,1,12,0];
    G.std['Oregon State'] = [8,0,10,2];
    G.std['Notre Dame'] = [0,0,12,0];`);
  assert.equal(run("field().autos.some(x => x.n === 'Oregon State')"), true);
  assert.equal(run("field().autos.some(x => x.n === 'Boise State')"), false);
  assert.equal(run("field().autos.some(x => x.n === 'Notre Dame')"), false);
  run(`G.champs = Object.fromEntries([...new Set(Object.values(CONF))]
    .filter(c => c !== 'Independent').map(c => [c, table(c)[0].n]));
    G.champs['Pac-12'] = 'Boise State';`);
  assert.equal(run("field().autos.some(x => x.n === 'Boise State')"), true);
  assert.equal(run("field().autos.some(x => x.n === 'Oregon State')"), false);
  assert.equal(run('field().autos.length'), 5);
  assert.equal(run('new Set(field().map(x => x.n)).size'), 24);
  run('initBracket()');
  assert.equal(run('G.bracket.r1.flat().length'), 16);
});

test('healthy backups start ahead of injured players across lineup, rate, profiles and recaps', async () => {
  const { run } = await game();
  run('start(0); go("game"); var firstQB = at("QB")[0], backupQB = at("QB")[1]; firstQB.out = 2; rate();');
  assert.equal(run('starts(firstQB)'), false);
  assert.equal(run('starts(backupQB)'), true);
  assert.equal(run('G.roster.QB === backupQB.ovr'), true);
  run('firstQB.prom = backupQB.prom = G.week + 3; moods(true)');
  assert.equal(run('backupQB.prom'), 0);
  assert.equal(run('firstQB.prom > 0'), true);
  assert.equal(run('Q=backupQB.id; tab="Roster"; playerProfile().includes("· Starter")'), true);
  assert.equal(run('Q=firstQB.id; playerProfile().includes("· Backup")'), true);
  assert.equal(run('Q=null; tab="Depth chart"; program().includes("<b>"+playerLink(backupQB)+"</b>")'), true);
  assert.equal(run('program().includes("<b>"+playerLink(firstQB)+"</b>")'), false);
  assert.equal(run('at("QB").forEach(x => x.out = 2); rate(); G.roster.QB'), 50);
  assert.equal(run('overview().includes("No healthy starting QB")'), true);
  run('recap(true, 28, 14, SCHOOLS[1])');
  assert.equal(run('G.news[0].t.includes("threw for")'), false);
});

test('real generated saves load in packed and object format, including midseason and season review', async () => {
  const { run, storage } = await game();
  run('start(SCHOOLS.findIndex(x => x.n === "Texas A&M")); go("game");');
  assert.equal(run('parseSave(serializeSave(G)).players.length'), 105);
  assert.equal(run('parseSave(JSON.stringify(G)).players.length'), 105);
  run('autoBoard(); autoPlan(10); hireStaff("REC","Larry Johnson",92); play();');
  assert.equal(run('parseSave(serializeSave(G)).week'), 2);
  const restored = await game({ warroom2: storage.warroom2 });
  assert.equal(restored.run('G.week'), 2);
  assert.equal(restored.run('school().n'), 'Texas A&M');
  run('while (!G.done) { if (G.event) choose(0); play(); }');
  assert.equal(run('parseSave(serializeSave(G)).done'), true);
  assert.equal(run('parseSave(JSON.stringify(G)).done'), true);
  const offseason = await game({ warroom2: storage.warroom2 });
  assert.equal(offseason.run('G.done'), true);
  assert.equal(offseason.run('G.portal.length'), 24);
  run('next()');
  assert.equal(run('parseSave(serializeSave(G)).year'), 2028);
});

test('unsafe or invalid imports leave existing in-memory and stored dynasty intact', async () => {
  const { run, storage } = await game();
  run('start(0); var before = G; var source = serializeSave(G);');
  const original = storage.warroom2;
  const make = expression => run(`(() => { const g = JSON.parse(source); ${expression}; return JSON.stringify(g); })()`);
  const invalid = [
    make(`g.players[0].n = '<img src=x onerror=alert(1)>'`),
    make(`g.players[0].id = "player-1');alert(1)//"`),
    make(`g.rec[0].n = 'bad" onclick="alert(1)'`),
    make('g.rec[0].nr = 100'),
    make('g.std.Alabama = []'),
    make('g.rosters.k[0] = "__proto__"'),
    make('g.rosters.t.Alabama[0].push(JSON.parse(\'{"__proto__":{"bad":1}}\'))'),
    make('g.rosters.t.Alabama[0] = null'),
    make('g.staff = []'),
    make('g.hc[0] = {}'),
    make('g.offers = ["not a school"]'),
    '{broken',
  ];
  for (const text of invalid) {
    assert.throws(() => run(`parseSave(${JSON.stringify(text)})`));
    run(`importSave({files:[{text:${JSON.stringify(text)},size:${text.length}}],value:"x"})`);
    assert.equal(run('G === before'), true);
    assert.equal(storage.warroom2, original);
    assert.equal(run('saveMsg.startsWith("Import failed:")'), true);
  }
  // Valid structure that fails during roster initialization must also roll back.
  const unusable = make("g.rosters.t.Alabama.forEach(row => row[2] = 'RB')");
  run(`importSave({files:[{text:${JSON.stringify(unusable)},size:${unusable.length}}],value:"x"})`);
  assert.equal(run('G === before'), true);
  assert.equal(storage.warroom2, original);
  run('importSave({files:[{size:MAX_SAVE_SIZE+1}],value:"x"})');
  assert.equal(run('G === before'), true);
  assert.equal(storage.warroom2, original);
  run('importSave({files:[{text:source,size:source.length}],value:"x"})');
  assert.equal(run('G !== before && saveMsg.startsWith("Imported")'), true);
});

test('invalid saved browser storage is rejected without overwriting the backup', async () => {
  const storage = { warroom2: '{"players":[{"n":"<img src=x onerror=alert(1)>"}]}' };
  const { run } = await game(storage);
  assert.equal(run('G'), null);
  assert.match(storage.warroom2, /onerror/);
  assert.match(run('saveMsg'), /not overwritten/);
});
