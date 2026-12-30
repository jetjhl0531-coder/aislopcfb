const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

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

test('fresh league rosters have exactly 105 eligible players and globally unique IDs', async () => {
  const {run}=await fresh();
  assert.ok(run('SCHOOLS.every(t=>G.rosters[t.n].length===ROSTER_LIMIT&&G.rosters[t.n].every(eligible))'));
  assert.equal(run('new Set(Object.values(G.rosters).flat().map(p=>p.id)).size'),run('SCHOOLS.length*ROSTER_LIMIT'));
  assert.ok(run('G.players===G.rosters[school().n]'));
});

test('initial position counts match configuration for every school', async () => {
  const {run}=await fresh('Kent State');
  assert.ok(run('SCHOOLS.every(t=>POS.every(k=>G.rosters[t.n].filter(p=>p.pos===k).length===ROSTER_SIZES[k]))'));
  assert.ok(run('Object.values(G.rosters).flat().every(p=>p.ovr>=40&&p.ovr<=99&&isState(p.h))'));
});

test('eligibility honors the season and age limits including waivers', async () => {
  const {run}=await game();
  assert.ok(run('eligible({age:24,seasonsUsed:4,approvedWaiverSeasons:0})'));
  assert.equal(run('eligible({age:25,seasonsUsed:1,approvedWaiverSeasons:2})'),false);
  assert.equal(run('eligible({age:22,seasonsUsed:5,approvedWaiverSeasons:0})'),false);
  assert.ok(run('eligible({age:23,seasonsUsed:5,approvedWaiverSeasons:1})'));
  assert.equal(run('seasonsRemaining({age:24,seasonsUsed:1,approvedWaiverSeasons:0})'),1);
});

test('depth chart move promotes the intended player within the same position', async () => {
  const {run}=await fresh();
  run('var q=at("QB")[1], old=at("QB")[0]; up(q.id);');
  assert.ok(run('at("QB")[0]===q&&at("QB")[1]===old&&starts(q)'));
  assert.equal(run('G.roster.QB'),run('q.ovr'));
});

test('injury countdown clears a player and emits a recovery story', async () => {
  const {run}=await fresh();
  run('var q=at("QB")[0]; q.out=1; Math.random=()=>.99; injuries()');
  assert.equal(run('q.out'),0);
  assert.ok(run('G.news.some(n=>n.tag==="Injury"&&n.t.includes(q.n)&&n.t.includes("cleared"))'));
});

test('offseason aging, graduation and incoming freshmen maintain the roster limit', async () => {
  const {run}=await fresh();
  run('var senior=G.players.find(p=>!canReturn(p)), young=G.players.find(p=>canReturn(p)); var age=young.age, used=young.seasonsUsed; young.m=80; young.out=2; var sig=G.rec[0]; var result=offseason(G.players,[sig],80,school());');
  assert.ok(run('result[0].length===ROSTER_LIMIT&&!result[0].includes(senior)&&result[0].includes(young)&&young.age===age+1&&young.seasonsUsed===used+1&&young.out===0'));
  assert.ok(run('result[0].some(p=>p.n===sig.n&&p.seasonsUsed===0&&p.stars===sig.stars)'));
  assert.ok(run('result[2]>0'));
});

test('player conversations charge once per week per action', async () => {
  const {run}=await fresh();
  run('var p=G.players[0]; Q=p.id; talk("meet"); talk("meet")');
  assert.equal(run('G.ap'),19);
  assert.ok(run('p.known&&p.d.meet===G.week'));
});

test('transfer portal cannot exceed roster capacity and replaces an eligible lower-rated walk-on', async () => {
  const {run}=await fresh();
  run('makePortal(); var x=G.portal[0]; G.players.forEach(p=>p.walkOn=false); var before=G.tp; pitch(0,x.w)');
  assert.equal(run('G.tp'),run('before'));
  run('var cut=G.players[0]; cut.walkOn=true; cut.ovr=40; x.ovr=85; Math.random=()=>0; pitch(0,x.w);pitch(0,x.w)');
  assert.equal(run('G.players.length'),105);
  assert.equal(run('G.tp'),7);
  assert.equal(run('x.s'),'Signed');
  assert.ok(run('!G.players.includes(cut)&&G.players.some(p=>p.n===x.n&&p.ovr===x.ovr)'));
});
