const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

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

test('a generated calendar includes one game per team every week, with no self-matchups', async () => {
  const {run}=await fresh('Notre Dame',456);
  assert.ok(run('G.leagueSchedule.every(w=>w.length===SCHOOLS.length/2&&new Set(w.flat()).size===SCHOOLS.length&&w.every(([h,a])=>h!==a))'));
  assert.ok(run('scheduleValid(G)'));
});

test('independent teams play no conference games', async () => {
  const {run}=await fresh('Notre Dame');
  assert.ok(run('SCHOOLS.filter(t=>CONF[t.n]==="Independent").every(t=>G.leagueSchedule.flat().filter(p=>p.includes(t.n)).every(p=>!conferenceGame(...p)))'));
});

test('conference contests match only two members of the same non-independent conference', async () => {
  const {run}=await game();
  assert.ok(run('conferenceGame("Ohio State","Michigan")'));
  assert.equal(run('conferenceGame("Ohio State","Georgia")'),false);
  assert.equal(run('conferenceGame("Notre Dame","UConn")'),false);
});

test('schedule validation detects missing games and duplicate opponents', async () => {
  const {run}=await fresh();
  run('var week=G.leagueSchedule[0]; var pair=week.pop()');
  assert.equal(run('scheduleValid(G)'),false);
  run('week.push(pair);');
  assert.equal(run('scheduleValid(G)'),true);
  run('var old=G.leagueSchedule[1]; G.leagueSchedule[1]=G.leagueSchedule[0]');
  assert.equal(run('scheduleValid(G)'),false);
});
