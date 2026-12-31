const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fresh}=require('./helpers.cjs');

test('every in-season navigation tab renders nonempty HTML without undefined values', async () => {
  const {run,app}=await fresh();
  const tabs=['Overview','Recruiting','Class rankings','Locker room','Relationships','Depth chart','Roster','League rosters','Programs','Standings','Schedule','Scoreboard','Development','Playoff','Staff','Trophies','News'];
  for(const tab of tabs){
    run(`openTab(${JSON.stringify(tab)})`);
    assert.equal(run('tab'),tab);
    assert.ok(app.innerHTML.includes('Ohio State'),tab);
    assert.doesNotMatch(app.innerHTML, />undefined<|>NaN</,tab);
  }
});

test('team navigation clears player and recruit selections', async () => {
  const {run,app}=await fresh();
  run('Q=G.players[0].id;P=0;openTeam(SCHOOLS.findIndex(t=>t.n==="Illinois"))');
  assert.equal(run('Q'),null);
  assert.equal(run('P'),null);
  assert.equal(run('F.scheduleTeam'),'Illinois');
  assert.match(app.innerHTML,/Illinois · 2027/);
});

test('home and team selection render without changing the serialized dynasty', async () => {
  const {run,app,storage}=await fresh();
  const before=storage.warroom2;
  run('go("home")');
  assert.match(app.innerHTML,/Continue: Ohio State/);
  run('go("pick")');
  assert.match(app.innerHTML,/Recruiting strength/);
  assert.equal(storage.warroom2,before);
});

test('player profiles distinguish unranked high-school recruits from unknown legacy ratings',async()=>{
  const {run}=await fresh();
  run("tab='Roster';Q=G.players[0].id;G.players[0].stars=0;G.players[0].growth=2");
  assert.match(run('playerProfile()'),/High-school recruit: Unranked/);
  assert.match(run('playerProfile()'),/Development upside: star/);
  run('delete G.players[0].stars;delete G.players[0].growth');
  assert.doesNotMatch(run('playerProfile()'),/High-school recruit:|Development upside:/);
});

test('weekly class rankings show real national commits and clickable school classes',async()=>{
  const {run,app}=await fresh('Illinois',987654321);
  run('openTab("Class rankings")');
  assert.match(app.innerHTML,/Not ranked \(no commits\)/);
  assert.match(app.innerHTML,/Top class: None yet/);
  run('play();openTab("Class rankings")');
  assert.match(app.innerHTML,/Live class rankings based on actual commitments/);
  assert.doesNotMatch(app.innerHTML,/Projected rankings|\(avg\)/);
  run('viewClass(classTable().find(r=>r.n>0).idx)');
  assert.match(app.innerHTML,/commits so far/);
  assert.match(app.innerHTML,/Recruit/);
});

test('new recruiting, depth, and program views render real data and navigation',async()=>{
  const {run,app}=await fresh('Illinois',987654321);
  run('toggleWatch(0);openTab("Recruiting");F.recruitingView="Watchlist";render()');
  assert.match(app.innerHTML,/Watchlist \(1\)/);
  assert.match(app.innerHTML,/Watching/);
  run('play();openTab("Class rankings")');
  assert.match(app.innerHTML,/Change/);
  assert.match(app.innerHTML,/NEW/);
  run('F.classView="Commitment history";render()');
  assert.match(app.innerHTML,/Commitment history/);
  assert.match(app.innerHTML,/Week 1/);
  assert.match(app.innerHTML,/Commitments|commitments/);
  run('openTab("Depth chart");F.depthView="Next season";render()');
  assert.match(app.innerHTML,/Projected 2028 depth chart/);
  run('openTab("Programs");F.programView="Conference strength";render()');
  assert.match(app.innerHTML,/Conference strength rankings/);
  run('F.programView="Program trajectory";F.trajectoryTeam="Georgia";render()');
  assert.match(app.innerHTML,/2027 baseline/);
  assert.match(app.innerHTML,/Georgia/);
  assert.doesNotMatch(app.innerHTML,/>undefined<|>NaN/);
});

test('recruit cards show personal decision windows and fresh contact rather than a universal week-five deadline',async()=>{
  const {run,app}=await fresh('Illinois');
  run('var p=G.rec.find(r=>recruitReadyWeek(r)===13);p.t=1;p.of=1;p.ni=0;openTab("Recruiting");F.recruitingView="My board";render()');
  assert.match(app.innerHTML,/Decision:<\/b> Signing day/);
  assert.match(app.innerHTML,/recent contact/);
  assert.match(app.innerHTML,/Withdraw offer/);
  assert.doesNotMatch(app.innerHTML,/commitments start Week 5/);
});
