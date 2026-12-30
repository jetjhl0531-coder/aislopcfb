// Run from the project root: node --test tests/bugfix.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scriptPaths = [...html.matchAll(/<script defer src="([^"]+)"><\/script>/g)].map(m => m[1]);
const scripts = scriptPaths.map(file => new vm.Script(fs.readFileSync(path.resolve(root, file), 'utf8'), { filename: file }));

async function game(storage = {}) {
  const app = { innerHTML: '' };
  const fetched = [];
  const context = vm.createContext({
    document: {
      getElementById: id => id === 'app' ? app : null,
      documentElement: { style: { setProperty() {} }, setAttribute(k,v){this[k]=v;}, removeAttribute(k){delete this[k];} },
    },
    localStorage: storage,
    fetch: async url => {
      fetched.push(url);
      return { json: async () => JSON.parse(fs.readFileSync(path.resolve(root, url), 'utf8')) };
    },
    scrollTo() {},
    setTimeout,
    FileReader: class {
      readAsText(file) { this.result = file.text; this.onload(); }
    },
  });
  vm.runInContext("let testSeed = 123456789; Math.random = () => ((testSeed = (Math.imul(testSeed, 1664525) + 1013904223) >>> 0) / 4294967296);", context);
  // Load each classic script in the same global context and in the exact order
  // used by GitHub Pages. Await the final asynchronous boot script.
  for (const script of scripts) await script.runInContext(context);
  return { run: expression => vm.runInContext(expression, context), app, storage, context, fetched };
}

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
  assert.equal(run(`var oldPacked=JSON.parse(serializeSave(G));oldPacked.rosters.k=LEGACY_PACK_KEYS;
    for(const rows of Object.values(oldPacked.rosters.t)) rows.forEach(row=>row.splice(LEGACY_PACK_KEYS.length,2));
    delete oldPacked.pollHistory;parseSave(JSON.stringify(oldPacked)).players.length`),105);
  run('autoBoard(); autoPlan(10); hireStaff("REC","Larry Johnson",92); play();');
  assert.equal(run('parseSave(serializeSave(G)).week'), 2);
  const restored = await game({ warroom2: storage.warroom2 });
  assert.equal(restored.run('G.week'), 2);
  assert.equal(restored.run('school().n'), 'Texas A&M');
  run('while (!G.done) { if (G.event) choose(0); play(); }');
  assert.equal(run('parseSave(serializeSave(G)).done'), true);
  assert.equal(run('G.bracket.round'), 6);
  assert.equal(run('G.postseason.filter(r=>r[0]>0).length'),23);
  assert.equal(run('G.postseason.filter(r=>r[0]===0).length'),0);
  assert.equal(run('Object.values(G.std).every(r=>r[2]+r[3]===12)'),true);
  assert.equal(run('Object.keys(G.champs).length'),run('Object.keys(CONF_GAMES).length-1'));
  assert.equal(run('G.conferenceHistory[0].year'),2027);
  assert.equal(run('G.conferenceHistory[0].legacy'),false);
  assert.equal(run('Object.entries(G.champs).every(([c,n])=>table(c)[0].n===n)'),true);
  assert.equal(run('Object.keys(G.pollHistory).length'),13);
  assert.equal(run('G.players.some(p=>p.priorOvr!==undefined)'),true);
  assert.equal(run('G.postseason.filter(r=>r[0]===5).every(r=>r[r[3]>r[4]?1:2]===G.bracket.champ)'),true);
  assert.ok(run('isTeam(G.bracket.champ)'));
  assert.equal(run('G.prestigeYear'), 2027);
  assert.equal(run('Object.keys(G.prestige).length'), run('SCHOOLS.length'));
  assert.equal(run('G.report.some(t => t.startsWith("National champion:"))'), true);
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
    make(`g.pollHistory[0][1]=g.pollHistory[0][0]`),
    make(`g.players[0].priorOvr=101`),
    make(`g.rec[0].n = 'bad" onclick="alert(1)'`),
    make('g.rec[0].nr = 100'),
    make('g.std.Alabama = []'),
    make('g.rosters.k[0] = "__proto__"'),
    make('g.rosters.t.Alabama[0].push(JSON.parse(\'{"__proto__":{"bad":1}}\'))'),
    make('g.rosters.t.Alabama[0] = null'),
    make('g.staff = []'),
    make('g.prestige.Alabama = 1000'),
    make('g.prestigeChanges.Alabama = 5'),
    make('g.recruitStrength.Alabama = 1000'),
    make('g.recruitStrengthChanges.Alabama = -5'),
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

test('CPU power and win odds respond to actual roster quality and injuries, not prestige alone', async () => {
  const { run } = await game();
  run(`start(0); var cpu = SCHOOLS[1], peer = SCHOOLS[2];
    var cpuStart = teamPower(cpu), chanceStart = winChance(cpu, peer);
    G.rosters[cpu.n].forEach(x => { x.ovr = 99; x.out = 0; });`);
  assert.ok(run('teamPower(cpu) > cpuStart'));
  assert.ok(run('winChance(cpu, peer) > chanceStart'));
  assert.equal(run('prestige(cpu)'), 94);
  const healthy = run('teamPower(cpu)');
  run('G.rosters[cpu.n].forEach(x => x.out = 1)');
  assert.ok(run('teamPower(cpu) < ' + healthy));
  assert.equal(run('positionRating("QB", G.rosters[cpu.n])'), 50);
  run('G.rosters[cpu.n].forEach(x => x.out = 0); G.prestige[cpu.n] = 35;');
  assert.equal(run('teamPower(cpu)'), healthy);
  assert.ok(Math.abs(run('winChance(cpu, peer) + winChance(peer, cpu)') - 1) < 1e-10);
});

test('every school has 12 distinct games, protected rivalry, and correct conference/home balance across calendars', async () => {
  const { run } = await game();
  run('start(0)');
  for(let i=0;i<20;i++) {
    run('G.leagueSchedule=makeSchedule(); G.sched=G.leagueSchedule.map(w=>w.find(p=>p.includes(school().n)).find(n=>n!==school().n));');
    assert.equal(run('scheduleValid(G)'),true);
    assert.equal(run(`SCHOOLS.every(t=>{
      const games=G.leagueSchedule.flat().filter(p=>p.includes(t.n));
      const confGames=games.filter(p=>conferenceGame(...p));
      const home=confGames.filter(p=>p[0]===t.n).length;
      const count=confGames.length, target=CONF_GAMES[CONF[t.n]];
      return (CONF[t.n]==='ACC' ? count===8||count===9 : count===target)
        && Math.abs(2*home-count)<=1
        && (!RIV[t.n]||games.some(p=>p.includes(RIV[t.n])));
    })`),true);
  }
});
test('league results and conference standings match each scheduled game exactly', async () => {
  const { run } = await game();
  run('start(0); for(let i=0;i<8;i++){if(G.event) choose(0);play();}');
  assert.equal(run('G.results.slice(0,8).every(w=>w.length===SCHOOLS.length/2)'),true);
  assert.equal(run('Object.values(G.std).reduce((n,r)=>n+r[2]-r[3],0)'),0);
  assert.equal(run(`SCHOOLS.every(t=>{
    const r=[0,0,0,0];
    G.results.flat().filter(p=>p.slice(0,2).includes(t.n)).forEach(p=>{
      const win=p[0]===t.n?p[2]>p[3]:p[3]>p[2];
      r[win?2:3]++;if(conferenceGame(p[0],p[1]))r[win?0:1]++;
    });
    return String(r)===String(G.std[t.n])&&r[2]+r[3]===8;
  })`),true);
  assert.equal(run('scheduleValid(G)'),true);
  assert.equal(run('schedulePage().includes("Upcoming")'),true);
  assert.equal(run('schedulePage().includes("Conference")'),true);
  assert.equal(run('programsPage().includes("openTeam(")'),true);
  run('openTeam(SCHOOLS.findIndex(x=>x.n==="Michigan"));');
  assert.equal(run('tab'), 'Schedule');
  assert.equal(run('F.scheduleTeam'), 'Michigan');
  assert.ok(run('schedulePage().includes("Michigan · 2027") && schedulePage().includes("Regular-season record:")'));
  assert.ok(run('schedulePage().includes("openTeam(")'));
  assert.throws(()=>run('var invalid=JSON.parse(serializeSave(G)); invalid.leagueSchedule[0][1]=invalid.leagueSchedule[0][0];parseSave(JSON.stringify(invalid))'));
});
test('conference standings use win percentage and head-to-head before overall record', async () => {
  const { run } = await game();
  run(`start(0);G.std['Ohio State']=[8,1,12,0];G.std['Michigan']=[8,1,9,3];
    G.results[0]=[['Michigan','Ohio State',24,17]];`);
  assert.equal(run('table("Big Ten")[0].n'),'Michigan');
  run('G.std["Ohio State"]=[9,0,12,0];');
  assert.equal(run('table("Big Ten")[0].n'),'Ohio State');
});
test('normal backups and injured players retain morale; graduating players are not transfer losses', async () => {
  const {run}=await game();
  run(`start(0);var backup=G.players.filter(x=>!starts(x)&&x.seasonsUsed===0)[0];
    backup.w=2;backup.m=60;var injured=G.players.find(x=>starts(x));
    injured.w=2;injured.m=60;injured.out=3;injured.prom=1;
    for(let i=0;i<12;i++)moods(true);`);
  assert.ok(run('backup.m>=50 && injured.m>=50 && injured.prom>1'));
  run('var senior=G.players.find(x=>!canReturn(x));senior.m=0;var out=offseason(G.players,[],70,school());');
  assert.equal(run('out[1].some(x=>x.startsWith(senior.n+" ("))'),false);
});
test('legacy schedules and goals migrate at the next season boundary', async () => {
  const {run}=await game();
  run('start(0);var old=JSON.parse(serializeSave(G));delete old.leagueSchedule;delete old.results;delete old.seasonGoal;delete old.postseason;');
  assert.equal(run('parseSave(JSON.stringify(old)).leagueSchedule'),undefined);
  run('G=parseSave(JSON.stringify(old));init();newSeason();');
  assert.equal(run('scheduleValid(G)'),true);
  assert.ok(run('goal()>=2 && goal()<=11'));
});
test('prestige changes for every program, persists in saves, and resets in a new dynasty', async () => {
  const { run, storage } = await game();
  run(`start(0); var weak = SCHOOLS.find(x=>x.p===45), strong = SCHOOLS[2];
    var original = prestige(school());
    G.std[weak.n] = [8,0,12,0]; G.std[strong.n] = [0,8,0,12];
    G.std[school().n] = [8,0,12,0];
    var baselineWeak = prestige(weak), baselineStrong = prestige(strong);
    G.champs = {[CONF[weak.n]]:weak.n};
    G.bracket = {seeds:[weak.n],champ:weak.n};
    updatePrestige();`);
  assert.equal(run('prestige(weak) - baselineWeak'), 4);
  assert.equal(run('prestige(strong) - baselineStrong'), -4);
  assert.ok(run('prestige(school()) > original'));
  assert.equal(run('SCHOOLS.every(x => Math.abs(G.prestigeChanges[x.n]) <= 4 && prestige(x) >= 35 && prestige(x) <= 99)'), true);
  assert.equal(run('var snapshot=JSON.stringify(G.prestige); updatePrestige(); snapshot === JSON.stringify(G.prestige)'), true);
  assert.equal(run('programsPage().includes("Program rankings")'), true);
  // Save a real bracket state; old saves with no prestige fields initialize at baseline.
  run('G.bracket=null; save();');
  const restored = await game({warroom2: storage.warroom2});
  assert.equal(restored.run('prestige(school())'), run('prestige(school())'));
  const legacy = JSON.parse(storage.warroom2);
  delete legacy.prestige; delete legacy.prestigeChanges; delete legacy.prestigeYear;
  const old = await game({warroom2: JSON.stringify(legacy)});
  assert.equal(old.run('SCHOOLS.every(team => prestige(team) === team.p)'), true);
  assert.equal(old.run('G.players.length'), 105);
  run('start(0)');
  assert.equal(run('SCHOOLS.every(team => prestige(team) === team.p)'), true);
});

test('playoff final identifies the actual opponent and does not resimulate a human loss', async () => {
  const { run } = await game();
  run(`start(0); G.std[school().n]=[8,0,12,0]; initBracket();
    G.bracket.round=5; G.bracket.r5=[[school().n, SCHOOLS[1].n]];`);
  assert.equal(run('nextPlayoffOpp()'), run('SCHOOLS[1].n'));
  run('advanceBracket(false)');
  assert.equal(run('G.bracket.champ'), run('SCHOOLS[1].n'));
  assert.equal(run('G.bracket.round'), 6);
});

test('changing prestige and roster strength survive multiple complete seasons', async () => {
  const { run } = await game();
  run('start(SCHOOLS.findIndex(x=>x.n==="Ohio State"));');
  for (let i = 0; i < 3; i++) {
    run('for (let guard=0; !G.done && guard<25; guard++) { if (G.event) choose(0); play(); }');
    assert.equal(run('G.done'), true);
    assert.equal(run('G.bracket.round'), 6);
    assert.equal(run('G.prestigeYear'), 2027 + i);
    assert.equal(run('G.recruitStrengthYear'), 2027 + i);
    assert.equal(run('SCHOOLS.every(team => recruitingStrength(team) >= 35 && recruitingStrength(team) <= 99 && Math.abs(G.recruitStrengthChanges[team.n]) <= 4)'), true);
    assert.equal(run('SCHOOLS.every(team => Number.isFinite(teamPower(team)) && G.rosters[team.n].length===ROSTER_LIMIT)'), true);
    assert.equal(run('parseSave(serializeSave(G)).year'), 2027 + i);
    assert.equal(run('SCHOOLS.every(team => prestige(team) >= 35 && prestige(team) <= 99 && Math.abs(G.prestigeChanges[team.n]) <= 4)'), true);
    if (i < 2) run('next()');
  }
  assert.ok(run('SCHOOLS.some(team => prestige(team) !== team.p)'));
});

test('recruiting strength reflects signing-day class and playoff outcomes, and migrates old saves', async () => {
  const { run, storage, app } = await game();
  run('start(0); var rebuild=SCHOOLS.find(x=>x.p===45); var elite=SCHOOLS[1];');
  const initial = run('recruitingStrength(rebuild)');
  run(`G.rec.slice(0,20).forEach(r=>commitRecruit(r,rebuild.n));
    G.bracket={seeds:[rebuild.n],r4:[[rebuild.n,elite.n]],champ:rebuild.n};
    updateRecruitingStrength();`);
  assert.equal(run('classTable(true)[0].x.n'), run('rebuild.n'));
  assert.equal(run('recruitingStrength(rebuild)'), Math.min(99, initial+4));
  assert.equal(run('var rs=JSON.stringify(G.recruitStrength); updateRecruitingStrength(); JSON.stringify(G.recruitStrength)===rs'), true);
  run('G.recruitStrength[rebuild.n]=40; var lowAppeal=recruitingAppeal(rebuild), lowFive=recruitingWeights(rebuild)[0]; G.recruitStrength[rebuild.n]=90;');
  assert.ok(run('recruitingAppeal(rebuild)>lowAppeal && recruitingWeights(rebuild)[0]>lowFive'));
  run('G.bracket=null; save();');
  const restored = await game({warroom2:storage.warroom2});
  assert.equal(restored.run('recruitingStrength(SCHOOLS.find(x=>x.p===45))'),90);
  const legacy=JSON.parse(storage.warroom2);
  delete legacy.recruitStrength; delete legacy.recruitStrengthChanges; delete legacy.recruitStrengthYear;
  const migrated=await game({warroom2:JSON.stringify(legacy)});
  assert.equal(migrated.run('SCHOOLS.every(team=>recruitingStrength(team)===initialRecruitingStrength(team))'),true);
  run('go("pick");');
  assert.ok(app.innerHTML.includes('Recruiting strength'));
  assert.ok(!app.innerHTML.includes('2022-23'));
  run('start(0);');
  assert.equal(run('SCHOOLS.every(team=>recruitingStrength(team)===initialRecruitingStrength(team))'),true);
});

test('preseason and weekly poll snapshots and scoreboard agree with actual results', async () => {
  const {run,app,storage}=await game();
  run('start(0);go("game");');
  assert.equal(run('G.pollHistory[0].length'),25);
  assert.equal(run('G.pollHistory[0].join()===preseasonPoll().map(x=>x.n).join()'),true);
  assert.ok(run('gamePreview().includes("Win probability")'));
  assert.ok(run('scoreboardPage().includes("Upcoming")'));
  run('play();openTab("Scoreboard");');
  assert.equal(run('G.pollHistory[1].length'),25);
  assert.ok(app.innerHTML.includes('69 games'));
  assert.ok(app.innerHTML.includes('Final'));
  assert.ok(app.innerHTML.includes('result-win'));
  assert.equal(run('scoreboardPage().includes("Upcoming")'),false);
  assert.ok(run('pollPage().includes("Change")'));
  run('F.scoreWeek="Week 2";F.scoreFilter="All";render()');
  assert.ok(app.innerHTML.includes('Upcoming'));
  run('setTheme("dark")');
  assert.equal(storage.warroomTheme,'dark');
  assert.equal(run('document.documentElement["data-theme"]'),'dark');
  const restored=await game({warroom2:storage.warroom2,warroomTheme:storage.warroomTheme});
  assert.equal(restored.run('G.pollHistory[1].join()'),run('G.pollHistory[1].join()'));
  assert.equal(restored.run('document.documentElement["data-theme"]'),'dark');
  restored.run('setTheme("system")');
  assert.equal(restored.run('document.documentElement["data-theme"]'),undefined);
});
test('recruiting needs reflect commitments and projected returners, roster sorting and development persist',async()=>{
  const {run}=await game();
  run('start(0);var r=G.rec.find(x=>x.pos==="QB");var before=positionNeeds().QB;commitRecruit(r,school().n);');
  assert.equal(run('positionNeeds().QB.commits'),run('before.commits+1'));
  assert.equal(run('positionNeeds().QB.projected'),run('before.projected+1'));
  assert.ok(run('needsPage().includes("Recruiting needs & commitments")'));
  assert.ok(run('rosterView(G.players,"overall","All").every((x,i,l)=>!i||l[i-1].ovr>=x.ovr)'));
  assert.ok(run('rosterView(G.players,"age (youngest)","QB").every((x,i,l)=>x.pos==="QB"&&(!i||l[i-1].age<=x.age))'));
  run('var old=Object.fromEntries(G.players.map(p=>[p.id,{ovr:p.ovr,starter:starts(p)}]));var developed=offseason(G.players,[],80,school())[0];G.players=developed;G.rosters[school().n]=developed;');
  assert.ok(run('G.players.filter(p=>old[p.id]).every(p=>p.priorOvr===old[p.id].ovr&&!!p.returningStarter===old[p.id].starter)'));
  assert.ok(run('developmentPage().includes("Prior OVR")'));
  assert.ok(run('returningSummary().includes("returning starters")'));
  assert.ok(run('parseSave(serializeSave(G)).players.some(p=>p.priorOvr!==undefined)'));
});
test('conference standings award automatic bids without extra games and simulation stops at postseason or finish',async()=>{
  const {run}=await game();
  run('start(SCHOOLS.findIndex(x=>x.n==="Ohio State"));');
  await run('simulateGames("regular")');
  assert.ok(run('G.done||G.week===13'));
  assert.equal(run('G.results.flat().length'),828);
  assert.equal(run('Object.values(G.std).every(r=>r[2]+r[3]===12)'),true);
  assert.equal(run('G.postseason.some(r=>r[0]===0)'),false);
  assert.equal(run('Object.keys(G.champs).length'),run('Object.keys(CONF_GAMES).length-1'));
  assert.equal(run('G.conferenceHistory.length'),1);
  assert.equal(run('G.bracket.autos.length'),5);
  assert.ok(run('G.bracket.autos.every(n=>Object.values(G.champs).includes(n))'));
  assert.ok(run('G.done||Object.entries(G.champs).every(([c,n])=>table(c)[0].n===n)'));
  await run('simulateGames("season")');
  assert.equal(run('G.done'),true);
  assert.equal(run('G.postseason.length'),23);
  assert.equal(run('simMode'),null);
  assert.equal(run('parseSave(serializeSave(G)).done'),true);
  run('next()');
  assert.equal(run('G.conferenceHistory.length'),1);
  assert.equal(run('G.conferenceHistory[0].year'),2027);
  assert.equal(run('Object.keys(G.pollHistory).join()'),'0');
  assert.equal(run('G.finalStandings'),undefined);
});
