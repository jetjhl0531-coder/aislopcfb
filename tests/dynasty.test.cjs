const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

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


test('ten-season dynasty preserves records, eligibility, unique identities and bounded saves', {timeout: 300000}, async t => {
  let g=await fresh('Ohio State', 987654321);
  let maxBytes=0;
  const started=performance.now();
  for(let year=2027;year<2037;year++){
    const {run,storage}=g;
    run('autoBoard();autoPlan(12)');
    completeSeason(run);
    assert.equal(run('G.done'),true,`year ${year} did not finish`);
    assert.equal(run('G.year'),year);
    assert.equal(run('G.hist.length'),year-2026);
    assert.equal(run('G.conferenceHistory.length'),year-2026);
    assert.equal(run('G.results.flat().length'),run('12*SCHOOLS.length/2'));
    assert.equal(run('G.postseason.length'),23);
    assert.ok(run('G.postseason.every(r=>r[0]>0&&r[3]!==r[4])'));
    assert.ok(run('G.bracket.seeds.includes(G.bracket.champ)'));
    assert.ok(run('SCHOOLS.every(t=>G.std[t.n][2]+G.std[t.n][3]===12&&G.rosters[t.n].length===ROSTER_LIMIT&&G.rosters[t.n].every(eligible))'));
    assert.equal(run('new Set(Object.values(G.rosters).flat().map(p=>p.id)).size'),run('SCHOOLS.length*ROSTER_LIMIT'));
    assert.ok(run('SCHOOLS.every(t=>[prestige(t),recruitingStrength(t)].every(v=>v>=35&&v<=99)&&Number.isFinite(teamPower(t)))'));
    assert.ok(run('G.nil>=0&&G.ap>=0'));
    maxBytes=Math.max(maxBytes,Buffer.byteLength(storage.warroom2));
    assert.ok(maxBytes<4*1024*1024,`save budget exceeded in ${year}`);
    // Reload completed seasons to catch accumulated migration or serialization errors.
    g=await game({warroom2:storage.warroom2},{seed:987654321+year});
    assert.equal(g.run('G?.year'),year);
    assert.equal(g.run('G?.done'),true);
    if(year<2036){
      // Stress-test the season engine even if a career is fired; make a valid job change then.
      g.run('G.fired?takeJob("Illinois"):next()');
      assert.ok(g.run('scheduleValid(G)&&G.week===1&&G.ap===20&&G.nil>=0&&!G.done'));
    }
  }
  t.diagnostic(`Ten seasons: ${Math.round((performance.now()-started)/1000)}s; largest save: ${maxBytes} bytes`);
});
