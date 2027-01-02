const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fresh,fixture,game}=require('./helpers.cjs');

test('packed initial save stays below a conservative 4 MiB storage budget', async t => {
  const {run,storage}=await fresh();
  const bytes=Buffer.byteLength(storage.warroom2);
  t.diagnostic(`Initial packed save: ${bytes} bytes`);
  assert.ok(bytes < 4*1024*1024);
  assert.ok(run('serializeSave(G).length<JSON.stringify(G).length'));
});

test('a weekly simulation and reload preserve game results and measure elapsed time', async t => {
  const {run,storage}=await fresh();
  const start=performance.now();
  run('play()');
  const restored=await game({warroom2:storage.warroom2});
  t.diagnostic(`Weekly simulation plus reload: ${Math.round(performance.now()-start)} ms`);
  assert.equal(restored.run('G.week'),2);
  assert.equal(restored.run('JSON.stringify(G.results)'),run('JSON.stringify(G.results)'));
});

test('optimized league power matches the original roster scan including injuries and depth',async()=>{
  const {run}=await fresh('Illinois',987654321);
  run(`var originalGrades=team=>{
    const roster=team.n===school().n?G.players:G.rosters[team.n];
    let starters=0,depth=0,weight=0;
    for(const pos of POS){
      const n=N[pos],w=pos==='QB'?3:n,healthy=roster.filter(x=>x.pos===pos&&eligible(x)&&!x.out);
      const grade=unit=>(unit.reduce((sum,x)=>sum+x.ovr,0)+(n-unit.length)*50)/n;
      starters+=w*grade(healthy.slice(0,n));depth+=w*grade(healthy.slice(n,2*n));weight+=w;
    }return [starters/weight,depth/weight];
  };Object.values(G.rosters).forEach(roster=>roster.slice(0,5).forEach(p=>p.out=2));`);
  assert.ok(run('SCHOOLS.every(t=>{const [s,d]=originalGrades(t),newPower=teamPowerBreakdown(t);return s===newPower.starters&&d===newPower.depth})'));
});

test('indexed schedule strength matches individual calculation after weekly results and playoffs',async()=>{
  const {run}=await fresh('Illinois',987654321);
  assert.ok(run('var openingSOS=scheduleStrengths();SCHOOLS.every(t=>openingSOS.get(t.n)===strengthOfSchedule(t.n))'));
  run('play();if(G.event)choose(0);play()');
  assert.ok(run('var sos=scheduleStrengths();SCHOOLS.every(t=>sos.get(t.n)===strengthOfSchedule(t.n))'));
  run('var a=school().n,b=G.sched[0];G.postseason.push([0,a,b,30,20]);G.std[a][2]++;G.std[b][3]++');
  assert.ok(run('sos=scheduleStrengths();SCHOOLS.every(t=>sos.get(t.n)===strengthOfSchedule(t.n))'));
});

test('recruiting-only fast saves remain byte identical and refresh after roster changes',async()=>{
  const {run,storage}=await fresh('Illinois',987654321);
  run('autoBoard(); autoPlan(8)');
  assert.equal(storage.warroom2,run('serializeSave(G)'));
  run('G.rosters[G.sched[0]][0].m=37;save();target(G.rec.findIndex(r=>r.t))');
  assert.equal(storage.warroom2,run('serializeSave(G)'));
  assert.equal(run('parseSave(localStorage.warroom2).rosters[G.sched[0]][0].m'),37);
  run('start(0);autoBoard()');
  assert.equal(storage.warroom2,run('serializeSave(G)'));
});


test('cached openings match real start, keep independent state and produce identical weekly saves',async()=>{
  const seed=57248901,team='Illinois';
  const direct=await fresh(team,seed);
  const first=await fixture(team,seed);
  const cached=await fixture(team,seed);
  assert.equal(cached.storage.warroom2,direct.storage.warroom2);
  assert.equal(cached.app.innerHTML,direct.app.innerHTML);
  for(const expr of ['JSON.stringify(G)','JSON.stringify(F)','testSeed','playerSerial'])
    assert.equal(cached.run(expr),direct.run(expr),expr);
  assert.ok(cached.run('G.players===G.rosters[school().n]'));
  first.run('G.players[0].ovr=1;G.rec[0].me=1;F.pos="QB";Math.random()');
  assert.equal(cached.run('JSON.stringify(G)'),direct.run('JSON.stringify(G)'));
  for(const g of [direct,cached])g.run('autoBoard();autoPlan(10);play()');
  assert.equal(cached.storage.warroom2,direct.storage.warroom2);
  assert.equal(cached.run('testSeed'),direct.run('testSeed'));
  assert.equal(cached.run('playerSerial'),direct.run('playerSerial'));
});
