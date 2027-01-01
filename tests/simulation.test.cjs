const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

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

test('weekly play updates the managed record, resets actions and records every game', async () => {
  const {run}=await fresh();
  run('G.ap=0;play()');
  assert.equal(run('G.week'),2);
  assert.equal(run('G.w+G.l'),1);
  assert.equal(run('G.ap'),20);
  assert.equal(run('G.results[0].length'),run('SCHOOLS.length/2'));
  assert.ok(run('G.results[0].every(r=>Number.isInteger(r[2])&&Number.isInteger(r[3])&&r[2]!==r[3])'));
});

test('pending event prevents advancing the week', async () => {
  const {run}=await fresh();
  run('G.event={t:"Pending",o:[["Continue",{}]]}; play()');
  assert.equal(run('G.week'),1);
  assert.equal(run('G.results[0].length'),0);
  run('choose(0);play()');
  assert.equal(run('G.week'),2);
});

test('event choice clamps budgets and relationship ratings and clears the event', async () => {
  const {run}=await fresh();
  run('G.nil=.2;G.ap=1;G.trust=98;G.event={t:"test",o:[["Choice",{nil:-1,ap:-3,trust:15}]]};choose(0)');
  assert.equal(run('G.nil'),0);
  assert.equal(run('G.ap'),0);
  assert.equal(run('G.trust'),100);
  assert.equal(run('G.event'),null);
});

test('simulation stop flag halts automatic play and releases the simulation lock', async () => {
  const {run}=await fresh();
  const pending=run('simulateGames("season")');
  assert.equal(run('simProgress.done'),1);
  assert.ok(run('simProgress.total>=simProgress.done'));
  run('simStop=true');
  await pending;
  assert.equal(run('G.week'),2);
  assert.equal(run('simMode'),null);
  assert.equal(run('G.done'),false);
});

test('news and activity logs remain bounded after repeated messages', async () => {
  const {run}=await fresh();
  run('for(let i=0;i<120;i++)say("Notice "+i)');
  assert.equal(run('G.news.length'),80);
  assert.equal(run('G.log.length'),12);
  assert.equal(run('G.log[0]'),'Notice 119');
});

test('opt-in multi-week auto recruiting fills targets and spends no more than fourteen points per week',async()=>{
  const {run}=await fresh('Illinois',987654321);
  run('var manual=G.rec.find(r=>!r.ni);manual.t=1;var oldView=F.recruitingView;var usedAutoPoints=simulateAutoRecruit()');
  assert.ok(run('usedAutoPoints>0&&usedAutoPoints<=14&&G.ap===20-usedAutoPoints&&manual.t&&F.recruitingView===oldView'));
  assert.ok(run('boardCount()<=BOARD_LIMIT&&G.nil>=0'));
  const pending=run('simulateGames("season",true)');
  run('simStop=true');
  await pending;
  assert.equal(run('G.week'),2);
  assert.equal(run('simMode'),null);
  assert.ok(run('G.rec.some(r=>r.of)&&G.rec.some(r=>r.sc)'));
});

test('default multi-week simulation does not make offers or scout recruits automatically',async()=>{
  const {run}=await fresh();
  const pending=run('simulateGames("season")');
  run('simStop=true');
  await pending;
  assert.equal(run('G.rec.filter(r=>r.of||r.sc||r.t).length'),0);
});

test('conference strength totals match the shared national result ledger',async()=>{
  const {run}=await fresh('Illinois',987654321);
  run('play();var groups=conferenceStrengthRows();var cross=G.results.flat().filter(r=>CONF[r[0]]!==CONF[r[1]]).length');
  assert.equal(run('groups.reduce((n,r)=>n+r.teams,0)'),run('SCHOOLS.length'));
  assert.equal(run('groups.reduce((n,r)=>n+r.wins,0)'),run('cross'));
  assert.equal(run('groups.reduce((n,r)=>n+r.losses,0)'),run('cross'));
  assert.ok(run('groups.every((r,i)=>!i||groups[i-1].power>=r.power)'));
});

// Shared event engine and replay invariants.
test('score plans cover every attainable score, with no phantom field goals or touchdowns',async()=>{
  const {run}=await game();
  assert.ok(run('Array.from({length:36},(_,i)=>i+3).every(n=>{const score=footballScore(n),p=scoringDrives(score);return p.reduce((a,b)=>a+b,0)===score&&p.every(x=>[3,6,7,8].includes(x))})'));
});

test('deterministic timeline emits legal clock, score and downs, independent of dynasty RNG',async()=>{
  const {run}=await fresh('Illinois',987654321,{headless:true});
  run('var beforeSeed=testSeed;var replay=buildGame("regular",1,school().n,G.sched[0],28,17);var same=buildGame("regular",1,school().n,G.sched[0],28,17)');
  assert.ok(run('testSeed===beforeSeed&&JSON.stringify(replay)===JSON.stringify(same)'));
  assert.ok(run('gameFrame(replay,0).score.join()==="0,0"&&gameFrame(replay,replay.events.length).score.join()==="28,17"&&gameFrame(replay,replay.events.length).clock===0'));
  assert.ok(run('replay.events.every((e,i)=>e[0]>=0&&e[0]<3600&&(!i||e[0]>replay.events[i-1][0])&&e[3]>=1&&e[3]<=4&&e[4]>0&&e[5]>0&&e[5]<100&&(!e[8]||(e[6]==="fg"?e[8]===3:e[5]+e[7]===100)))'));
  assert.ok(run('replay.events.every((e,i)=>!i||e[1]!==replay.events[i-1][1]||e[5]===replay.events[i-1][5]+replay.events[i-1][7])'));
  assert.ok(run('replay.events.every((e,i)=>!i||e[1]!==replay.events[i-1][1]||((p)=>e[3]===(p[7]>=p[4]?1:p[3]+1)&&e[4]===(p[7]>=p[4]?Math.min(10,100-e[5]):p[4]-p[7]))(replay.events[i-1]))'));
});

test('box scores reconcile passing and receiving, team totals, touchdowns and interceptions',async()=>{
  const {run}=await fresh('Illinois',987654321,{headless:true});
  run('var replay=buildGame("regular",1,school().n,G.sched[0],31,21);var box=reduceGameEvents(replay)');
  assert.ok(run('box.teams.every((r,i)=>r[GS.points]===replay.scores[i]&&r[GS.allowed]===replay.scores[1-i]&&r[GS.passYds]===r[GS.recYds]&&r[GS.completions]===r[GS.catches]&&r[GS.passTD]===r[GS.recTD]&&r[GS.interceptions]===box.teams[1-i][GS.defInt])'));
  assert.ok(run('box.teams.every((r,i)=>GAME_STAT_KEYS.filter(k=>!["games","points","allowed","fieldGoals","punts"].includes(k)).every(k=>r[GS[k]]===Object.entries(box.players).filter(([id])=>replay.participants[id][1]===replay.teams[i]).reduce((s,[,p])=>s+p[GS[k]],0)))'));
  assert.ok(run('recordGame(replay,true)!==null&&recordGame(replay,true)===null&&G.gameStats.teams[school().n][GS.games]===1'));
});

test('injured and ineligible players cannot appear in a game; missing units remain unattributed',async()=>{
  const {run}=await fresh('Illinois',987654321,{headless:true});
  run('var inactive=G.players.filter(p=>p.pos==="QB"||p.pos==="RB");inactive.forEach(p=>p.out=2);G.players.find(p=>p.pos==="WR").seasonsUsed=5;var replay=buildGame("regular",1,school().n,G.sched[0],24,17);var box=reduceGameEvents(replay)');
  assert.ok(run('G.players.filter(p=>p.out||!eligible(p)).every(p=>!Object.hasOwn(replay.participants,p.id))'));
  assert.equal(run('box.teams[0][GS.points]'),24);
});

test('weekly statistics cover every school, persist exactly and render a compact league page',async()=>{
  const {run,storage,app}=await fresh('Illinois',987654321);
  run('play();openTab("Statistics")');
  assert.ok(run('Object.keys(G.gameStats.games).length===SCHOOLS.length/2&&SCHOOLS.every(t=>G.gameStats.teams[t.n][GS.games]===1)'));
  assert.ok(run('G.results[0].every(([a,b,x,y])=>G.gameStats.teams[a][GS.points]===x&&G.gameStats.teams[b][GS.points]===y)'));
  assert.match(app.innerHTML,/Player leaders/);
  assert.match(app.innerHTML,/Player box score/);
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('JSON.stringify(G.gameStats)'),run('JSON.stringify(G.gameStats)'));
  assert.ok(run('G.gameStats.last.events.length>0&&G.news.some(n=>n.tag==="Game"&&n.t.includes("threw for"))'));
  assert.throws(()=>run('var damaged=JSON.parse(serializeSave(G));damaged.gameStats.last.events[0][8]=99;parseSave(JSON.stringify(damaged))'));
});

test('legacy saves begin recording from the next game without inventing earlier history',async()=>{
  const {run,storage}=await fresh('Illinois',987654321);
  run('play();delete G.gameStats;save()');
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('G.gameStats'),undefined);
  restored.run('if(G.event)choose(0);play()');
  assert.ok(restored.run('Object.values(G.gameStats.teams).every(r=>r[GS.games]===1)&&Object.keys(G.gameStats.games).length===SCHOOLS.length/2&&G.gameStats.last.week===2'));
});

test('possessions and drive lengths vary across seeded games while both halves alternate teams',async()=>{
  const {run}=await fresh('Illinois',987654321,{headless:true});
  run(`var paceSample=G.leagueSchedule.flatMap((week,i)=>week.slice(0,6).map(([a,b],j)=>buildGame("regular",i+1,a,b,20+(j+i)%19,footballScore(3+(j+i)%16))));
    var driveStart=g=>g.events.filter((e,i)=>!i||e[1]!==g.events[i-1][1]);`);
  assert.ok(run('new Set(paceSample.map(g=>gamePossessions(g).join())).size>=8'));
  assert.ok(run('paceSample.some(g=>driveStart(g).length>24)&&paceSample.some(g=>driveStart(g).length<24)'));
  assert.ok(run('paceSample.every(g=>{const p=gamePossessions(g);return p.every(n=>n>=8&&n<=14)&&Math.abs(p[0]-p[1])<=1})'));
  assert.ok(run(`paceSample.every(g=>{const first=driveStart(g),half=first.findIndex(e=>e[0]>=1800);
    return half>=8&&half<=14&&first.length-half>=8&&first.length-half<=14&&
      first[half][2]===1-first[0][2]&&first.every((e,i)=>e[1]===i&&(!i||i===half||e[2]!==first[i-1][2]))&&
      g.events.every((e,i)=>e[0]>0&&e[0]<3600&&(!i||e[0]>g.events[i-1][0])&&(e[0]<1800)===(e[1]<half))&&
      g.events.some((e,i)=>i&&e[1]===g.events[i-1][1]&&e[0]-g.events[i-1][0]!==9)&&
      gameFrame(g,g.events.length).score.join()===g.scores.join()})`));
  assert.ok(run(`{const g=paceSample.find(g=>driveStart(g).length>24);recordGame(g,true);
    validSeasonStats(G.gameStats,G.year)&&JSON.stringify(parseSave(productionSerialize(G)).gameStats.last)===JSON.stringify(g)}`));
});
