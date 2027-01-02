const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, fixture, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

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
  assert.match(run('depthField()'),/No healthy starter/);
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
  const {run}=await fixture();
  assert.ok(run('SCHOOLS.every(t=>G.rosters[t.n].length===ROSTER_LIMIT&&G.rosters[t.n].every(eligible))'));
  assert.equal(run('new Set(Object.values(G.rosters).flat().map(p=>p.id)).size'),run('SCHOOLS.length*ROSTER_LIMIT'));
  assert.ok(run('G.players===G.rosters[school().n]'));
});

test('initial position counts match configuration for every school', async () => {
  const {run}=await fixture('Kent State');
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
  const {run}=await fixture();
  run('var q=at("QB")[1], old=at("QB")[0]; up(q.id);');
  assert.ok(run('at("QB")[0]===q&&at("QB")[1]===old&&starts(q)'));
  assert.equal(run('G.roster.QB'),run('q.ovr'));
});

test('injury countdown clears a player and emits a recovery story', async () => {
  const {run}=await fixture();
  run('var q=at("QB")[0]; q.out=1; Math.random=()=>.99; injuries()');
  assert.equal(run('q.out'),0);
  assert.ok(run('G.news.some(n=>n.tag==="Injury"&&n.t.includes(q.n)&&n.t.includes("cleared"))'));
});

test('offseason aging, graduation and incoming freshmen maintain the roster limit', async () => {
  const {run}=await fixture();
  run('var senior=G.players.find(p=>!canReturn(p)), young=G.players.find(p=>canReturn(p)); var age=young.age, used=young.seasonsUsed; young.m=80; young.out=2; var sig=G.rec[0]; var result=offseason(G.players,[sig],80,school());');
  assert.ok(run('result[0].length===ROSTER_LIMIT&&!result[0].includes(senior)&&result[0].includes(young)&&young.age===age+1&&young.seasonsUsed===used+1&&young.out===0'));
  assert.ok(run('result[0].some(p=>p.n===sig.n&&p.seasonsUsed===0&&p.stars===sig.stars)'));
  assert.ok(run('result[2]>0'));
});

test('player conversations charge once per week per action', async () => {
  const {run}=await fixture();
  run('var p=G.players[0]; Q=p.id; talk("meet"); talk("meet")');
  assert.equal(run('G.ap'),19);
  assert.ok(run('p.known&&p.d.meet===G.week'));
});

test('transfer portal cannot exceed roster capacity and replaces an eligible lower-rated walk-on', async () => {
  const {run}=await fixture();
  run('makePortal(); var x=G.portal[0]; G.players.forEach(p=>p.walkOn=false); var before=G.tp; pitch(0,x.w)');
  assert.equal(run('G.tp'),run('before'));
  run('var cut=G.players.find(p=>p.pos===x.pos); cut.walkOn=true; cut.ovr=40; x.ovr=85; Math.random=()=>0; pitch(0,x.w);pitch(0,x.w)');
  assert.equal(run('G.players.length'),105);
  assert.equal(run('G.tp'),7);
  assert.equal(run('x.s'),'Signed');
  assert.ok(run('!G.players.includes(cut)&&G.players.some(p=>p.n===x.n&&p.ovr===x.ovr)'));
});

test('portal preserves depth and only replaces a walk-on across positions when both shortages and surpluses justify it',async()=>{
  const {run}=await fixture();
  run(`makePortal();G.players.forEach(p=>p.walkOn=false);
    var q=G.players.find(p=>p.pos==='QB'),x=G.portal.find(r=>r.pos==='OL');q.walkOn=true;q.ovr=40;x.ovr=90;`);
  assert.equal(run('transferRoom(x)'),false);
  run('var moved=G.players.find(p=>p.pos==="OL");moved.pos="QB";rate()');
  assert.ok(run('portalNeeds().OL.deficit===1&&portalNeeds().QB.count===ROSTER_SIZES.QB+1&&transferRoom(x)&&portalReplacement(x).p===q'));
  run('Math.random=()=>0;pitch(G.portal.indexOf(x),x.w)');
  assert.equal(run('G.players.length'),105);
  assert.ok(run('portalNeeds().OL.deficit===0&&portalNeeds().QB.count===ROSTER_SIZES.QB&&!G.players.includes(q)'));
});

test('portal pool always covers all positions, favors holes and safely renders no returning starter',async()=>{
  const {run}=await fixture('Kent State');
  assert.ok(run(`(()=>{
    G.players.filter(p=>p.pos==='OL').forEach(p=>p.walkOn=true);
    makePortal();
    return G.portal.length===24&&POS.every(pos=>G.portal.some(r=>r.pos===pos))
      &&G.portal.filter(r=>r.pos==='OL').length>G.portal.filter(r=>r.pos==='QB').length;
  })()`));
  run('G.players.filter(p=>p.pos==="QB").forEach(p=>p.pos="RB");makePortal()');
  assert.equal(run('portalNeeds().QB.starterFloor'),50);
  assert.ok(run('portalPage().includes("Starter floor: 50")&&!portalPage().includes("undefined")'));
});

test('opening rosters use five balanced eligibility cohorts and the shared recruit ability model',async()=>{
  const {run}=await fixture('Ohio State',987654321);
  assert.ok(run('SCHOOLS.every(t=>Array.from({length:MAX_SEASONS},(_,i)=>G.rosters[t.n].filter(p=>p.seasonsUsed===i).length).every(n=>n===ROSTER_LIMIT/MAX_SEASONS))'));
  assert.ok(run('Object.values(G.rosters).flat().every(p=>RECRUIT_TIERS.includes(p.stars)&&Number.isInteger(p.growth)&&p.growth>=-1&&p.growth<=2&&!p.walkOn)'));
  assert.ok(run('Array.from({length:MAX_SEASONS},(_,i)=>Object.values(G.rosters).flat().filter(p=>p.seasonsUsed===i&&p.stars===5).length).every(n=>n>=STAR_COUNTS.five[0]&&n<=STAR_COUNTS.five[1])'));
  assert.ok(run('Object.values(G.rosters).flat().filter(p=>p.seasonsUsed===0).every(p=>p.ovr>=freshmanRange[p.stars][0]-2&&p.ovr<=freshmanRange[p.stars][1]+2)'));
  assert.ok(run('G.rosters["Ohio State"].filter(p=>p.stars>=4).length>G.rosters["Kent State"].filter(p=>p.stars>=4).length'));
  assert.equal(run('nationalClassDemand()'),run('SCHOOLS.length*21'));
});

test('signing day retains scholarship returners and all signees before filling with walk-ons',async()=>{
  const {run}=await fixture('Illinois');
  run(`G.players.forEach(p=>{p.seasonsUsed=0;p.age=18;p.yr=1;p.m=80});
    var qbs=G.players.filter(p=>p.pos==='QB'), weak=qbs[0], strong=qbs[1];
    weak.walkOn=true;weak.ovr=45;strong.walkOn=true;strong.ovr=75;
    var sig=G.rec.find(r=>r.pos==='QB'), scholarshipIds=G.players.filter(p=>!p.walkOn).map(p=>p.id);
    var result=offseason(G.players,[sig],78,school());`);
  assert.ok(run('result[0].length===105&&scholarshipIds.every(id=>result[0].some(p=>p.id===id))'));
  assert.ok(run('result[0].some(p=>p.n===sig.n&&p.seasonsUsed===0&&!p.walkOn)&&result[0].includes(strong)&&!result[0].includes(weak)&&result[3]===1'));
  assert.ok(run('POS.every(pos=>result[0].filter(p=>p.pos===pos).length===ROSTER_SIZES[pos])'));
});

test('existing roster identities and ratings survive initialization and reload',async()=>{
  const {run,storage}=await fixture('Illinois');
  run('var p=G.players[0];delete p.stars;delete p.growth;p.walkOn=true;p.ovr=61;save()');
  const snapshot=JSON.parse(run('JSON.stringify(G.rosters)'));
  const restored=await game({warroom2:storage.warroom2});
  assert.deepEqual(JSON.parse(restored.run('JSON.stringify(G.rosters)')),snapshot);
});

test('projected next-season depth excludes departures and includes commits without mutating current rosters',async()=>{
  const {run}=await fixture('Illinois',987654321);
  run(`var returner=G.players.find(p=>canReturn(p)&&!p.walkOn),departing=G.players.find(p=>!canReturn(p));
    var transfer=G.players.find(p=>p!==returner&&canReturn(p)&&!p.walkOn);transfer.m=10;
    var incoming=G.rec.find(r=>r.pos==='QB'&&r.stars===0);commitRecruit(incoming,school().n);
    var before=JSON.stringify(G.players);var depth=projectedDepth();var rows=Object.values(depth).flat();`);
  assert.ok(run('rows.some(r=>r.id===returner.id)'));
  assert.ok(run('!rows.some(r=>r.id===departing.id||r.id===transfer.id)'));
  assert.ok(run('depth.QB.some(r=>r.name===incoming.n&&r.source==="Commit"&&r.ovr===null)'));
  assert.equal(run('JSON.stringify(G.players)'),run('before'));
  assert.ok(run('projectedDepthPage().includes("Projected 2028 depth chart")'));
});
