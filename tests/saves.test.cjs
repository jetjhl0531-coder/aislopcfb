const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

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
  assert.equal(run('G.seasonHistory.length'),1);
  assert.ok(run('G.news.some(x=>x.t.startsWith("National champion:"))'));
  run('rev="News";render()');
  assert.match(run('app.innerHTML'),/Weekly news center/);
  run('rev="Summary";render()');
  assert.equal(run('Object.keys(G.seasonHistory[0].teams).length'),run('SCHOOLS.length'));
  assert.equal(run('G.seasonHistory[0].teams[school().n].slice(0,2).join()'),run('[G.w,G.l].join()'));
  assert.equal(run('Object.values(G.seasonHistory[0].teams).filter(r=>r[3]).length'),24);
  assert.equal(run('parseSave(serializeSave(G)).seasonHistory[0].year'),2027);
  assert.throws(()=>run('var invalidHistory=JSON.parse(serializeSave(G));invalidHistory.seasonHistory[0].teams[school().n][0]=-1;parseSave(JSON.stringify(invalidHistory))'));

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

test('legacy schedules and goals migrate at the next season boundary', async () => {
  const {run}=await game();
  run('start(0);var old=JSON.parse(serializeSave(G));delete old.leagueSchedule;delete old.results;delete old.seasonGoal;delete old.postseason;');
  assert.equal(run('parseSave(JSON.stringify(old)).leagueSchedule'),undefined);
  run('G=parseSave(JSON.stringify(old));init();newSeason();');
  assert.equal(run('scheduleValid(G)'),true);
  assert.ok(run('goal()>=2 && goal()<=11'));
});

test('packed round trip preserves an additional player property and unique roster IDs', async () => {
  const {run}=await fresh();
  run('G.players[0].walkOn=true; G.players[0].priorOvr=66; var back=parseSave(serializeSave(G))');
  assert.equal(run('back.rosters[school().n][0].walkOn'),true);
  assert.equal(run('back.rosters[school().n][0].priorOvr'),66);
  assert.equal(run('back.rosters[school().n][0].id'),run('G.players[0].id'));
});

test('expanded and legacy recruiting pools load; oversized pools are rejected',async()=>{
  const {run}=await fresh('Illinois',987654321);
  assert.ok(run('G.rec.length>3000'));
  assert.equal(run('parseSave(serializeSave(G)).rec.length'),run('G.rec.length'));
  assert.equal(run('var legacy=JSON.parse(serializeSave(G));legacy.rec=legacy.rec.slice(0,2400);parseSave(JSON.stringify(legacy)).rec.length'),2400);
  assert.equal(run(`var extended=JSON.parse(serializeSave(G));
    while(extended.rec.length<MAX_RECRUIT_POOL){
      extended.rec.push({...extended.rec.at(-1),nr:extended.rec.length+1});
    }
    parseSave(JSON.stringify(extended)).rec.length`),run('MAX_RECRUIT_POOL'));
  assert.throws(()=>run('extended.rec.push({...extended.rec.at(-1),nr:extended.rec.length+1});parseSave(JSON.stringify(extended))'));
});

test('save parser rejects invalid sizes, non-text input and deeply nested data', async () => {
  const {run}=await game();
  assert.throws(()=>run('parseSave(null)'));
  assert.throws(()=>run('parseSave(" ".repeat(MAX_SAVE_SIZE+1))'));
  assert.throws(()=>run('var nested={}; for(let i=0;i<40;i++)nested={nested};checkSaveTree(nested)'));
});

test('new dynasty clears career history and current-year state without touching theme', async () => {
  const {run,storage}=await fresh();
  run('setTheme("dark");G.hist.push("Old career");G.year=2030;start(SCHOOLS.findIndex(t=>t.n==="Illinois"))');
  assert.equal(run('G.year'),2027);
  assert.equal(run('G.hist.length'),0);
  assert.equal(run('G.week'),1);
  assert.equal(storage.warroomTheme,'dark');
});

test('reputation history records all schools, retains snapshots and handles legacy saves',async()=>{
  const {run}=await fresh('Illinois',987654321);
  assert.ok(run('G.reputationHistory.length===1&&Object.keys(G.reputationHistory[0].ratings).length===SCHOOLS.length'));
  run('var initial=JSON.stringify(G.reputationHistory[0]);G.prestige[school().n]++;rememberReputation("end");rememberReputation("end")');
  assert.equal(run('G.reputationHistory.length'),2);
  assert.equal(run('JSON.stringify(G.reputationHistory[0])'),run('initial'));
  assert.equal(run('JSON.stringify(parseSave(serializeSave(G)).reputationHistory)'),run('JSON.stringify(G.reputationHistory)'));
  run('delete G.reputationHistory;delete G.classRankHistory;delete G.rec[0].watch; G=parseSave(serializeSave(G));init()');
  assert.equal(run('G.reputationHistory.length'),1);
  assert.ok(run('G.reputationHistory[0].phase==="baseline"&&G.reputationHistory[0].ratings[school().n][0]===prestige(school())'));
});

test('save parser rejects malformed new history and watchlist fields',async()=>{
  const {run}=await fresh();
  assert.throws(()=>run('var bad=JSON.parse(serializeSave(G));bad.classRankHistory={"1":["Not a school"]};parseSave(JSON.stringify(bad))'),/War Room save/);
  assert.throws(()=>run('var bad=JSON.parse(serializeSave(G));bad.reputationHistory[0].ratings[school().n]=[101,70];parseSave(JSON.stringify(bad))'),/War Room save/);
  assert.throws(()=>run('var bad=JSON.parse(serializeSave(G));bad.rec[0].watch="yes";parseSave(JSON.stringify(bad))'),/War Room save/);
});
