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
