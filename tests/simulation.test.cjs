const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, fixture, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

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
  const {run}=await fixture();
  run('G.ap=0;play()');
  assert.equal(run('G.week'),2);
  assert.equal(run('G.w+G.l'),1);
  assert.equal(run('G.ap'),20);
  assert.equal(run('G.results[0].length'),run('SCHOOLS.length/2'));
  assert.ok(run('G.results[0].every(r=>Number.isInteger(r[2])&&Number.isInteger(r[3])&&r[2]!==r[3])'));
});

test('pending event prevents advancing the week', async () => {
  const {run}=await fixture();
  run('G.event={t:"Pending",o:[["Continue",{}]]}; play()');
  assert.equal(run('G.week'),1);
  assert.equal(run('G.results[0].length'),0);
  run('choose(0);play()');
  assert.equal(run('G.week'),2);
});

test('event choice rejects unaffordable actions and clamps relationship ratings', async () => {
  const {run}=await fixture();
  run('G.nil=.2;G.ap=1;G.trust=98;G.event={t:"test",o:[["Unaffordable",{nil:-1,ap:-3,trust:15}],["Affordable",{nil:-.2,ap:-1,trust:15}]]}');
  assert.equal(run('choose(0)'),false);
  assert.equal(run('G.nil'),.2);
  assert.equal(run('G.ap'),1);
  assert.equal(run('G.trust'),98);
  assert.equal(run('choose(1)'),true);
  assert.equal(run('G.nil'),0);
  assert.equal(run('G.ap'),0);
  assert.equal(run('G.trust'),100);
  assert.equal(run('G.event'),null);
});

test('simulation stop flag halts automatic play and releases the simulation lock', async () => {
  const {run}=await fixture();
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
  const {run}=await fixture();
  run('for(let i=0;i<120;i++)say("Notice "+i)');
  assert.equal(run('G.news.length'),80);
  assert.equal(run('G.log.length'),12);
  assert.equal(run('G.log[0]'),'Notice 119');
});

test('opt-in multi-week auto recruiting fills targets and spends no more than fourteen points per week',async()=>{
  const {run}=await fixture('Illinois',987654321);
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
  const {run}=await fixture();
  const pending=run('simulateGames("season")');
  run('simStop=true');
  await pending;
  assert.equal(run('G.rec.filter(r=>r.of||r.sc||r.t).length'),0);
});

test('conference strength totals match the shared national result ledger',async()=>{
  const {run}=await fixture('Illinois',987654321);
  run('play();var groups=conferenceStrengthRows();var cross=G.results.flat().filter(r=>CONF[r[0]]!==CONF[r[1]]).length');
  assert.equal(run('groups.reduce((n,r)=>n+r.teams,0)'),run('SCHOOLS.length'));
  assert.equal(run('groups.reduce((n,r)=>n+r.wins,0)'),run('cross'));
  assert.equal(run('groups.reduce((n,r)=>n+r.losses,0)'),run('cross'));
  assert.ok(run('groups.every((r,i)=>!i||groups[i-1].power>=r.power)'));
});

// Shared event engine and replay invariants.
test('deterministic play-driven timeline is independent of dynasty RNG and derives final score',async()=>{
  const {run}=await fixture('Illinois',987654321,{headless:true});
  run('var beforeSeed=testSeed;var replay=buildGame("regular",1,school().n,G.sched[0]);var same=buildGame("regular",1,school().n,G.sched[0])');
  assert.ok(run('testSeed===beforeSeed&&JSON.stringify(replay)===JSON.stringify(same)'));
  assert.ok(run('gameFrame(replay,0).score.join()==="0,0"&&gameFrame(replay,replay.events.length).score.join()===replay.scores.join()&&replay.scores[0]!==replay.scores[1]'));
  assert.ok(run('replay.events.every((e,i)=>e[0]>0&&(!i||e[0]>replay.events[i-1][0])&&e[3]>=1&&e[3]<=4&&e[4]>0&&e[5]>0&&e[5]<100)'));
});

test('box scores reconcile passing and receiving, team totals, touchdowns and interceptions',async()=>{
  const {run}=await fixture('Illinois',987654321,{headless:true});
  run('var replay=buildGame("regular",1,school().n,G.sched[0]);var box=reduceGameEvents(replay)');
  assert.ok(run('box.teams.every((r,i)=>r[GS.points]===replay.scores[i]&&r[GS.allowed]===replay.scores[1-i]&&r[GS.passYds]===r[GS.recYds]&&r[GS.completions]===r[GS.catches]&&r[GS.passTD]===r[GS.recTD]&&r[GS.interceptions]===box.teams[1-i][GS.defInt])'));
  assert.ok(run('box.teams.every((r,i)=>GAME_STAT_KEYS.filter(k=>!["games","points","allowed","fieldGoals","punts"].includes(k)).every(k=>r[GS[k]]===Object.entries(box.players).filter(([id])=>replay.participants[id][1]===replay.teams[i]).reduce((s,[,p])=>s+p[GS[k]],0)))'));
  assert.ok(run('recordGame(replay,true)!==null&&recordGame(replay,true)===null&&G.gameStats.teams[school().n][GS.games]===1'));
});

test('injured and ineligible players cannot appear in a game; missing units remain unattributed',async()=>{
  const {run}=await fixture('Illinois',987654321,{headless:true});
  run('var inactive=G.players.filter(p=>p.pos==="QB"||p.pos==="RB");inactive.forEach(p=>p.out=2);G.players.find(p=>p.pos==="WR").seasonsUsed=5;var replay=buildGame("regular",1,school().n,G.sched[0]);var box=reduceGameEvents(replay)');
  assert.ok(run('G.players.filter(p=>p.out||!eligible(p)).every(p=>!Object.hasOwn(replay.participants,p.id))'));
  assert.equal(run('box.teams[0][GS.points]'),run('replay.scores[0]'));
});

test('weekly statistics cover every school, persist exactly and render a compact league page',async()=>{
  const {run,storage,app}=await fixture('Illinois',987654321);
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
  const {run,storage}=await fixture('Illinois',987654321);
  run('play();delete G.gameStats;save()');
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('G.gameStats'),undefined);
  restored.run('if(G.event)choose(0);play()');
  assert.ok(restored.run('Object.values(G.gameStats.teams).every(r=>r[GS.games]===1)&&Object.keys(G.gameStats.games).length===SCHOOLS.length/2&&G.gameStats.last.week===2'));
});

test('game state carries field position through possession changes and clock across quarters',async()=>{
  const {run}=await fixture('Illinois',987654321,{headless:true});
  run(`var paceSample=G.leagueSchedule.flatMap((week,i)=>week.slice(0,8).map(([a,b],j)=>buildGame("regular",i+1,a,b,HOME_FIELD_POINTS)));
    var driveStart=g=>g.events.filter((e,i)=>!i||e[1]!==g.events[i-1][1]);`);
  assert.ok(run('new Set(paceSample.map(g=>gamePossessions(g).join())).size>=8'));
  assert.ok(run('paceSample.some(g=>driveStart(g).length>24)&&paceSample.some(g=>driveStart(g).length<24)'));
  assert.ok(run(`paceSample.every(g=>g.events.every((e,i)=>{if(!i)return e[6]==='kickoff'&&e[5]>=1&&e[5]<=99;
     const p=g.events[i-1];if(e[0]<=p[0]||e[13]<p[13]||e[3]<1||e[3]>4)return false;
     if(e[1]===p[1]){
       const first=p[7]>=p[4]||p[14]?.autoFirst,repeat=p[6]==='penalty'||p[6]==='kickoff';
       return e[2]===p[2]&&e[5]===p[5]+p[7]&&e[3]===(first?1:repeat?p[3]:p[3]+1)&&e[4]===(first?Math.min(10,100-e[5]):p[4]-p[7]);
     }
     if(e[13]>=5)return e[5]===(e[13]<=6?75:97);
     if(e[13]>=3&&p[13]<=2)return e[6]==='kickoff'&&e[2]===1-g.events[0][2];
     return e[2]===(p[14]?.defTD?p[2]:1-p[2])&&e[5]===p[12]&&e[3]===1;
  }))`));
  assert.ok(run('paceSample.every(g=>g.events.every(e=>e[13]>4?e[0]>3600:e[0]<=(e[13]*900)+8)&&gameFrame(g,g.events.length).score.join()===g.scores.join())'));
  assert.ok(run(`{const g=paceSample.find(g=>g.events.at(-1)[13]>4)||paceSample[0];recordGame(g,true);
    validSeasonStats(G.gameStats,G.year)&&JSON.stringify(parseSave(productionSerialize(G)).gameStats.last)===JSON.stringify(g)}`));
});

test('play-driven samples allow shutouts, blowouts, overtime and underdog wins without a winner roll',async()=>{
  const {run}=await fixture('Illinois',987654321,{headless:true});
  run(`var outcomeSample=Array.from({length:300},(_,salt)=>buildGame("regular",1,school().n,G.sched[0],0,[85,75],salt))`);
  assert.ok(run('outcomeSample.some(g=>g.scores.includes(0))&&outcomeSample.some(g=>Math.max(...g.scores)>38)&&outcomeSample.some(g=>Math.abs(g.scores[0]-g.scores[1])>17)'));
  assert.ok(run('outcomeSample.some(g=>g.scores[0]<g.scores[1])&&outcomeSample.some(g=>g.events.at(-1)[13]>4)&&outcomeSample.every(g=>g.scores[0]!==g.scores[1])'));
  assert.ok(run(`outcomeSample.every(g=>{const ot=g.events.filter(e=>e[13]>4);
    return [...new Set(ot.map(e=>e[13]))].every(p=>new Set(ot.filter(e=>e[13]===p).map(e=>e[2])).size===2||ot.some(e=>e[13]===p&&e[14]?.defTD))})`));
  const rate=run('outcomeSample.filter(g=>g.scores[0]>g.scores[1]).length/outcomeSample.length');
  assert.ok(rate>.60&&rate<.89,`Win rate: ${rate}`);
});

test('v3 events cover penalties, fumbles, returns, defense scoring and are save validated',async()=>{
  const {run}=await fixture('Illinois',987654321,{headless:true});
  run('var samples=Array.from({length:60},(_,salt)=>buildGame("regular",1,school().n,G.sched[0],0,null,salt));var ev=samples.flatMap(g=>g.events)');
  assert.ok(run('ev.some(e=>e[14].lost)&&ev.some(e=>e[14].fumble&&!e[14].lost)&&ev.some(e=>e[14].defTD)&&ev.some(e=>e[6]==="penalty")&&ev.some(e=>e[14].kickReturnYds>0)&&ev.some(e=>e[6]==="punt"&&e[14].returnYds>0)'));
  assert.ok(run('samples.every(g=>reduceGameEvents(g).teams.every((r,i)=>r[GS.points]===g.scores[i])&&gameFrame(g,g.events.length).score.join()===g.scores.join())'));
  assert.ok(run('samples.every(g=>gameExtras(g).every(x=>x.lost<=x.fumbles&&x.penalties>=0))'));
  run('recordGame(samples[0],true)');
  assert.ok(run('validSeasonStats(G.gameStats,G.year)'));
  assert.throws(()=>run('var bad=JSON.parse(productionSerialize(G));bad.gameStats.last.events[0][14].kickReturnYds=999;parseSave(JSON.stringify(bad))'));
});

test('coordinator effects apply to own offense and opposing defense only',async()=>{
  const {run}=await game();
  assert.ok(Math.abs(run('coordinatorMatchupEdge([[90,70],[70,70]],0)')-1.8)<1e-9);
  assert.equal(run('coordinatorMatchupEdge([[90,70],[70,70]],1)'),0);
  assert.equal(run('coordinatorMatchupEdge([[70,90],[70,70]],0)'),0);
  assert.ok(Math.abs(run('coordinatorMatchupEdge([[70,90],[70,70]],1)')+1.8)<1e-9);
  assert.equal(run('coordinatorMatchupEdge(null,0)'),0);
});
