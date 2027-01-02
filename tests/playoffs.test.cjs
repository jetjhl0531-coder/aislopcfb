const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, fixture, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

test('playoff auto bids select conference champions, not higher-ranked G6 runners-up or independents', async () => {
  const { run } = await game();
  run(`G = { s: 0, std: Object.fromEntries(SCHOOLS.map(x => [x.n, [0,0,0,0]])) };
    G.std['Boise State'] = [7,1,12,0];
    G.std['Oregon State'] = [8,0,10,2];
    G.std['Notre Dame'] = [0,0,12,0];`);
  assert.equal(run("field().autos.some(x => x.n === 'Oregon State')"), true);
  assert.equal(run("field().autos.some(x => x.n === 'Boise State')"), false);
  assert.equal(run("field().autos.some(x => x.n === 'Notre Dame')"), false);
  run(`G.champs = Object.fromEntries([...new Set(Object.values(CONF))]
    .filter(c => c !== 'Independent').map(c => [c, table(c)[0].n]));
    G.champs['Pac-12'] = 'Boise State';`);
  assert.equal(run("field().autos.some(x => x.n === 'Boise State')"), true);
  assert.equal(run("field().autos.some(x => x.n === 'Oregon State')"), false);
  assert.equal(run('field().autos.length'), 5);
  assert.equal(run('new Set(field().map(x => x.n)).size'), 24);
  run('initBracket()');
  assert.equal(run('G.bracket.r1.flat().length'), 16);
});

test('playoff final identifies the actual opponent and does not resimulate a human loss', async () => {
  const { run } = await game();
  run(`start(0); G.std[school().n]=[8,0,12,0]; initBracket();
    G.bracket.round=5; G.bracket.r5=[[school().n, SCHOOLS[1].n]];`);
  assert.equal(run('nextPlayoffOpp()'), run('SCHOOLS[1].n'));
  run('var losingGame;for(let salt=0;!losingGame||losingGame.scores[0]>losingGame.scores[1];salt++)losingGame=buildGame("playoff",5,school().n,SCHOOLS[1].n,0,null,salt);advanceBracket(losingGame)');
  assert.equal(run('G.bracket.champ'), run('SCHOOLS[1].n'));
  assert.equal(run('G.bracket.round'), 6);
});

test('conference standings award automatic bids without extra games and simulation stops at postseason or finish',async()=>{
  const {run}=await game();
  run('start(SCHOOLS.findIndex(x=>x.n==="Ohio State"));');
  await run('simulateGames("regular")');
  assert.ok(run('G.done||G.week===13'));
  assert.equal(run('G.results.flat().length'),828);
  assert.equal(run('Object.values(G.std).every(r=>r[2]+r[3]===12)'),true);
  assert.equal(run('G.postseason.some(r=>r[0]===0)'),false);
  assert.equal(run('Object.keys(G.champs).length'),run('Object.keys(CONF_GAMES).length-1'));
  assert.equal(run('G.conferenceHistory.length'),1);
  assert.equal(run('G.bracket.autos.length'),5);
  assert.ok(run('G.bracket.autos.every(n=>Object.values(G.champs).includes(n))'));
  assert.ok(run('G.done||Object.entries(G.champs).every(([c,n])=>table(c)[0].n===n)'));
  await run('simulateGames("season")');
  assert.equal(run('G.done'),true);
  assert.equal(run('G.postseason.length'),23);
  assert.equal(run('simMode'),null);
  assert.equal(run('parseSave(serializeSave(G)).done'),true);
  run('next()');
  assert.equal(run('G.conferenceHistory.length'),1);
  assert.equal(run('G.conferenceHistory[0].year'),2027);
  assert.equal(run('Object.keys(G.pollHistory).join()'),'0');
  assert.equal(run('G.finalStandings'),undefined);
});

test('first-round pairings include precisely seeds 9 through 24 and eight byes', async () => {
  const {run}=await fixture();
  run('initBracket()');
  assert.ok(run('G.bracket.seeds.length===24&&new Set(G.bracket.seeds).size===24'));
  assert.ok(run('G.bracket.r1.every((p,i)=>p[0]===G.bracket.seeds[23-i]&&p[1]===G.bracket.seeds[8+i])'));
  assert.ok(run('G.bracket.r1.flat().every(t=>!G.bracket.seeds.slice(0,8).includes(t))'));
});

test('playoff advances exactly one winner per matchup until one champion remains', async () => {
  const {run}=await fixture();
  run('initBracket(); while(G.bracket.round<6)advanceBracket()');
  assert.equal(run('G.postseason.length'),23);
  assert.ok(run('[8,8,4,2,1].every((n,i)=>G.postseason.filter(r=>r[0]===i+1).length===n)'));
  assert.ok(run('G.postseason.every(r=>r[1]!==r[2]&&r[3]!==r[4])'));
  assert.ok(run('G.bracket.seeds.includes(G.bracket.champ)'));
  assert.ok(run('G.postseason.filter(r=>r[0]>1).every(r=>r.slice(1,3).every(t=>G.bracket.seeds.slice(0,8).includes(t)&&r[0]===2||G.postseason.some(p=>p[0]===r[0]-1&&p[p[3]>p[4]?1:2]===t)))'));
});

test('managed playoff score is recorded in correct home/away ordering', async () => {
  const {run}=await fixture();
  run('initBracket(); var other=SCHOOLS.find(t=>t.n!==school().n).n; G.bracket.round=5; G.bracket.r5=[[other,school().n]]; var played;for(let salt=0;!played||played.scores[0]<played.scores[1];salt++)played=buildGame("playoff",5,school().n,other,0,null,salt);recordGame(played,true);advanceBracket(played)');
  assert.equal(run('G.bracket.champ'),run('school().n'));
  assert.equal(run('G.postseason[0].slice(3).join()'),run('played.scores.slice().reverse().join()'));
  assert.equal(run('G.gameStats.teams[school().n][GS.games]'),1);
});

test('named playoff rounds appear in the scoreboard, schedule, game preview and box score', async () => {
  const {run,app}=await fixture();
  const names=['First Round','Second Round','Quarterfinals','Semifinals','National Championship'];
  assert.deepEqual(JSON.parse(run('JSON.stringify(PLAYOFF_ROUND_NAMES)')),names);
  run('initBracket();var opponent=SCHOOLS.find(t=>t.n!==school().n).n;G.week=13;G.bracket.r1=[[school().n,opponent]];G.postseason=[]');
  for (const [i,name] of names.entries()) {
    run(`G.bracket.round=${i+1};G.bracket.r${i+1}=[[school().n,opponent]];G.postseason.push([${i+1},school().n,opponent,20+${i},10]);F.scoreWeek=${JSON.stringify(name)};F.scoreFilter="All";`);
    assert.match(run('scoreboardPage()'),new RegExp('<h3>'+name+'</h3>'));
    assert.match(run('scoreboardPage()'),/1 games/);
    assert.match(run('schedulePage()'),new RegExp(name));
    assert.match(run('gamePreview()'),new RegExp(name));
    run('openTab("Overview")');
    assert.match(app.innerHTML,new RegExp(name+' vs '));
  }
  run('F.scoreWeek="Latest";recordGame(buildGame("playoff",5,school().n,opponent),true)');
  assert.match(run('scoreboardPage()'),/<h3>National Championship<\/h3>/);
  assert.match(run('statisticsPage()'),/Last game · National Championship/);
});

test('watched playoff matchup advances the bracket exactly once with the displayed score',async()=>{
  const {run,app}=await fixture('Ohio State',123456789);
  await run('simulateGames("regular")');
  assert.equal(run('G.done'),false);
  run('if(G.event)choose(0);var round=G.bracket.round;var count=G.postseason.length;watchStart()');
  assert.match(app.innerHTML,new RegExp(run('playoffRoundName(round)')));
  const game=JSON.parse(run('JSON.stringify(watchState.match.game)'));
  assert.equal(game.phase,'playoff');
  assert.equal(run('G.postseason.length'),run('count'));
  run('watchSkip();watchCommit();watchCommit()');
  const result=JSON.parse(run('JSON.stringify(G.postseason.find(r=>r[0]===round&&r.slice(1,3).includes(school().n)))'));
  assert.deepEqual(result.slice(3),result[1]===game.teams[0]?game.scores:game.scores.slice().reverse());
  assert.equal(run('G.postseason.filter(r=>r[0]===round&&r.slice(1,3).includes(school().n)).length'),1);
  assert.ok(run('G.done||G.bracket.round===round+1'));
});
