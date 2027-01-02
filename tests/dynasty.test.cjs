const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, assertCalendars, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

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


test('ten-season actively recruiting dynasty preserves signings, records, eligibility, identities and bounded saves', {timeout: 300000}, async t => {
  let g=await fresh('Ohio State', 987654321);
  let maxBytes=0, totalSignees=0;
  const started=performance.now();
  for(let year=2027;year<2037;year++){
    const {run,storage}=g;
    run('autoBoard()');
    completeSeason(run, { recruit: true });
    assert.equal(run('G.done'),true,`year ${year} did not finish`);
    assert.equal(run('G.year'),year);
    assert.equal(run('G.hist.length'),year-2026);
    assert.equal(run('G.conferenceHistory.length'),year-2026);
    assert.equal(run('G.reputationHistory.length'),year-2025);
    assert.ok(run('G.reputationHistory.at(-1).year===G.year&&G.reputationHistory.at(-1).phase==="end"&&SCHOOLS.every(t=>{const v=G.reputationHistory.at(-1).ratings[t.n];return v[0]===prestige(t)&&v[1]===recruitingStrength(t)})'));
    assert.ok(run('Array.from({length:12},(_,i)=>i+1).every(w=>G.classRankHistory[w]?.length>0)'));
    assert.equal(run('G.results.flat().length'),run('12*SCHOOLS.length/2'));
    assert.equal(run('G.postseason.length'),23);
    assert.equal(run('Object.keys(G.gameStats.games).length'),run('G.results.flat().length+G.postseason.length'));
    assert.ok(run('G.results.every((week,i)=>week.every(([a,b,x,y])=>G.gameStats.games[gameKey("regular",i+1,a,b)].join()===(a<b?[x,y]:[y,x]).join()))'));
    assert.ok(run('G.postseason.every(([r,a,b,x,y])=>G.gameStats.games[gameKey("playoff",r,a,b)].join()===(a<b?[x,y]:[y,x]).join())'));
    assert.ok(run('SCHOOLS.every(t=>G.gameStats.teams[t.n][GS.games]===12+G.postseason.filter(r=>r[1]===t.n||r[2]===t.n).length)'));

    assert.ok(run('G.postseason.every(r=>r[0]>0&&r[3]!==r[4])'));
    assert.ok(run('G.bracket.seeds.includes(G.bracket.champ)'));
    assert.ok(run('SCHOOLS.every(t=>G.std[t.n][2]+G.std[t.n][3]===12&&G.rosters[t.n].length===ROSTER_LIMIT&&G.rosters[t.n].every(eligible))'));
    assert.equal(run('new Set(Object.values(G.rosters).flat().map(p=>p.id)).size'),run('SCHOOLS.length*ROSTER_LIMIT'));
    assert.ok(run('SCHOOLS.every(t=>[prestige(t),recruitingStrength(t)].every(v=>v>=35&&v<=99)&&Number.isFinite(teamPower(t)))'));
    assert.ok(run('G.nil>=0&&G.ap>=0'));
    const signed=run('classFor(school().n).length');
    assert.ok(signed>0&&signed<=25,`invalid signing class in ${year}: ${signed}`);
    assert.equal(run('G.players.filter(p=>p.seasonsUsed===0&&Number.isInteger(p.stars)).length'),signed,`signees missing from ${year} roster`);
    totalSignees+=signed;
    t.diagnostic(run(`school().n+' '+G.year+': '+G.w+'-'+G.l+', '+classFor(school().n).length+' signees, class No. '+classTable(true).find(r=>r.x.n===school().n).rank+', prestige '+prestige(school())+', recruiting strength '+recruitingStrength(school())+', champion '+G.bracket.champ`));
    maxBytes=Math.max(maxBytes,Buffer.byteLength(storage.warroom2));
    assert.ok(maxBytes<4*1024*1024,`save budget exceeded in ${year}`);
    // Reload completed seasons to catch accumulated migration or serialization errors.
    g=await game({warroom2:storage.warroom2},{seed:987654321+year});
    assert.equal(g.run('G?.year'),year);
    assert.equal(g.run('G?.done'),true);
    assert.equal(g.run('G.gameStats.year'),year);
    assert.equal(g.run('Object.keys(G.gameStats.games).length'),851);
    assert.equal(g.run('G.reputationHistory.length'),year-2025);
    assert.equal(g.run('classFor(school().n).length'),signed);
    assert.equal(g.run('G.players.filter(p=>p.seasonsUsed===0&&Number.isInteger(p.stars)).length'),signed);
    if(year<2036){
      // Stress-test the season engine even if a career is fired; make a valid job change then.
      g.run('G.fired?takeJob("Illinois"):next()');
      assert.ok(g.run('scheduleValid(G)&&G.week===1&&G.ap===20&&G.nil>=0&&!G.done'));
      assert.ok(g.run('G.gameStats.year===G.year&&Object.keys(G.gameStats.games).length===0'));
    }
  }
  t.diagnostic(`Ten seasons: ${Math.round((performance.now()-started)/1000)}s; ${totalSignees} total signees; largest save: ${maxBytes} bytes`);
});

test('extended scheduling stress: 20 calendars retain conference, rivalry and home balance', async () => {
  const {run}=await game();
  run('start(0)');
  assertCalendars(run,20);
});
