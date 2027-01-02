const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, fixture, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

test('CPU power and win odds respond to actual roster quality and injuries, not prestige alone', async () => {
  const { run } = await game();
  run(`start(0); var cpu = SCHOOLS[1], peer = SCHOOLS[2];
    // Establish a non-saturated baseline; historically recruited opening
    // rosters may already be close to the power cap for elite programs.
    G.rosters[cpu.n].forEach(x => { x.ovr = 65; x.out = 0; });
    var cpuStart = teamPower(cpu), chanceStart = winChance(cpu, peer);
    G.rosters[cpu.n].forEach(x => { x.ovr = 99; x.out = 0; });`);
  assert.ok(run('teamPower(cpu) > cpuStart'));
  assert.ok(run('winChance(cpu, peer) > chanceStart'));
  assert.equal(run('prestige(cpu)'), 94);
  const healthy = run('teamPower(cpu)');
  run('G.rosters[cpu.n].forEach(x => x.out = 1)');
  assert.ok(run('teamPower(cpu) < ' + healthy));
  assert.equal(run('positionRating("QB", G.rosters[cpu.n])'), 50);
  run('G.rosters[cpu.n].forEach(x => x.out = 0); G.prestige[cpu.n] = 35;');
  assert.equal(run('teamPower(cpu)'), healthy);
  assert.ok(Math.abs(run('winChance(cpu, peer) + winChance(peer, cpu)') - 1) < 1e-10);
});

test('prestige changes for every program, persists in saves, and resets in a new dynasty', async () => {
  const { run, storage } = await game();
  run(`start(0); var weak = SCHOOLS.find(x=>x.p===45), strong = SCHOOLS[2];
    var original = prestige(school());
    G.std[weak.n] = [8,0,12,0]; G.std[strong.n] = [0,8,0,12];
    G.std[school().n] = [8,0,12,0];
    var baselineWeak = prestige(weak), baselineStrong = prestige(strong);
    G.champs = {[CONF[weak.n]]:weak.n};
    G.bracket = {seeds:[weak.n],champ:weak.n};
    updatePrestige();`);
  assert.equal(run('prestige(weak) - baselineWeak'), 3);
  assert.equal(run('prestige(strong) - baselineStrong'), -2);
  assert.ok(run('prestige(school()) > original'));
  assert.equal(run('SCHOOLS.every(x => Math.abs(G.prestigeChanges[x.n]) <= 3 && prestige(x) >= 35 && prestige(x) <= 99)'), true);
  assert.equal(run('var snapshot=JSON.stringify(G.prestige); updatePrestige(); snapshot === JSON.stringify(G.prestige)'), true);
  assert.equal(run('programsPage().includes("Program rankings")'), true);
  // Save a real bracket state; old saves with no prestige fields initialize at baseline.
  run('G.bracket=null; save();');
  const restored = await game({warroom2: storage.warroom2});
  assert.equal(restored.run('prestige(school())'), run('prestige(school())'));
  const legacy = JSON.parse(storage.warroom2);
  delete legacy.prestige; delete legacy.prestigeChanges; delete legacy.prestigeYear;
  const old = await game({warroom2: JSON.stringify(legacy)});
  assert.equal(old.run('SCHOOLS.every(team => prestige(team) === team.p)'), true);
  assert.equal(old.run('G.players.length'), 105);
  run('start(0)');
  assert.equal(run('SCHOOLS.every(team => prestige(team) === team.p)'), true);
});

test('recruiting strength reflects signing-day class and playoff outcomes, and migrates old saves', async () => {
  const { run, storage, app } = await game();
  run('start(0); var rebuild=SCHOOLS.find(x=>x.p===45); var elite=SCHOOLS[1];');
  const initial = run('recruitingStrength(rebuild)');
  run(`G.rec.slice(0,20).forEach(r=>commitRecruit(r,rebuild.n));
    G.bracket={seeds:[rebuild.n],r4:[[rebuild.n,elite.n]],champ:rebuild.n};
    updateRecruitingStrength();`);
  assert.equal(run('classTable(true)[0].x.n'), run('rebuild.n'));
  assert.equal(run('recruitingStrength(rebuild)'), Math.min(99, initial+3));
  assert.equal(run('var rs=JSON.stringify(G.recruitStrength); updateRecruitingStrength(); JSON.stringify(G.recruitStrength)===rs'), true);
  run('G.recruitStrength[rebuild.n]=40; var lowAppeal=recruitingAppeal(rebuild), lowFive=recruitingWeights(rebuild)[0]; G.recruitStrength[rebuild.n]=90;');
  assert.ok(run('recruitingAppeal(rebuild)>lowAppeal && recruitingWeights(rebuild)[0]>lowFive'));
  run('G.bracket=null; save();');
  const restored = await game({warroom2:storage.warroom2});
  assert.equal(restored.run('recruitingStrength(SCHOOLS.find(x=>x.p===45))'),90);
  const legacy=JSON.parse(storage.warroom2);
  delete legacy.recruitStrength; delete legacy.recruitStrengthChanges; delete legacy.recruitStrengthYear;
  const migrated=await game({warroom2:JSON.stringify(legacy)});
  assert.equal(migrated.run('SCHOOLS.every(team=>recruitingStrength(team)===initialRecruitingStrength(team))'),true);
  run('go("pick");');
  assert.ok(app.innerHTML.includes('Recruiting strength'));
  assert.ok(!app.innerHTML.includes('2022-23'));
  run('start(0);');
  assert.equal(run('SCHOOLS.every(team=>recruitingStrength(team)===initialRecruitingStrength(team))'),true);
});


test('equal strength gives even neutral odds and a positive home-field edge', async () => {
  const {run}=await fixture();
  assert.equal(run('winChance(school(),school())'),.5);
  assert.ok(run('winChance(school(),school(),3)>.5&&winChance(school(),school(),-3)<.5'));
});

test('seeded outcome sampling approximates modeled odds without eliminating upsets', async () => {
  const {run}=await fixture();
  run('var strong=school(),weak=schoolByName("Kent State"); var p=winChance(strong,weak), wins=0; for(let i=0;i<2000;i++)wins+=Number(beat(strong,weak))');
  assert.ok(run('p>.5&&p<1'));
  assert.ok(run('wins>1000&&wins<2000&&Math.abs(wins/2000-p)<.05'));
});

test('weak and strong programs start with different roster strength and plausible goals', async () => {
  const {run}=await fixture('Kent State');
  assert.ok(run('teamPower(schoolByName("Ohio State"))>teamPower(school())'));
  assert.ok(run('Number.isInteger(goal())&&goal()>=2&&goal()<=11'));
});

test('weighted recruiting sampler rejects invalid weights and never picks zero-weight options', async () => {
  const {run}=await game();
  assert.throws(()=>run('weightedPicker(["a"],()=>0)'));
  assert.throws(()=>run('weightedPicker(["a"],()=>-1)'));
  assert.ok(run('var pickOne=weightedPicker(["a","b"],x=>x==="a"?0:3);Array.from({length:100},pickOne).every(x=>x==="b")'));
});

test('player and staff ratings and win probabilities remain finite league-wide', async () => {
  const {run}=await fixture();
  assert.ok(run('SCHOOLS.every(t=>Number.isFinite(teamPower(t))&&teamPower(t)>=0&&teamPower(t)<=100&&Object.values(ratings(t.coach)).every(r=>r>=0&&r<=100))'));
  assert.ok(run('SCHOOLS.every(t=>winChance(school(),t)>0&&winChance(school(),t)<1)'));
});

test('initial recruiting strength is quality and prestige based for every school, independent of historical index rank', async()=>{
  const {run}=await game();
  assert.ok(run('SCHOOLS.every(t=>Number.isInteger(initialRecruitingStrength(t))&&Math.abs(initialRecruitingStrength(t)-t.p)<=8&&initialRecruitingStrength(t)>=35&&initialRecruitingStrength(t)<=99)'));
  assert.equal(run('SCHOOLS.length'),138);
  assert.equal(run('initialRecruitingStrength(schoolByName("Illinois"))'),76);
  assert.equal(run('initialRecruitingStrength(schoolByName("Vanderbilt"))'),72);
  assert.equal(run('initialRecruitingStrength(schoolByName("Ohio State"))'),96);
  assert.equal(run('initialRecruitingStrength(schoolByName("Delaware"))'),52);
  assert.ok(run(`(()=>{const t={n:'Test',p:77};
    const a=initialRecruitingStrength(t,[1,0,2,10]);
    return a===initialRecruitingStrength(t,[138,0,2,10])
      && a===initialRecruitingStrength(t,[1,0,4,20])
      && initialRecruitingStrength(t,[1,2,6,4])>a
      && initialRecruitingStrength(t,[1,0,0,0])===77
      && initialRecruitingStrength(t,[1,NaN,1,5])===77
      && initialRecruitingStrength({n:'Test',p:60},[1,1,0,0])<initialRecruitingStrength({n:'Test',p:60},[1,12,0,0]);
  })()`));
});

test('managed and CPU power match with identical roster, coach, default staff and neutral trust', async()=>{
  const {run}=await fixture('Illinois');
  run(`var a=school(), b=schoolByName('Iowa');
    b.coach=G.coach;G.rosters[b.n]=G.players.map(p=>({...p}));
    G.trust=70;G.staff={};G.coordinatorStaff[b.n]={};
    var neutral=teamPowerBreakdown(a);`);
  assert.equal(run('teamPower(a)'),run('teamPower(b)'));
  assert.equal(run('coordinatorDevelopment(a,"OC")'),run('coordinatorDevelopment(b,"OC")'));
  run('G.trust=100;G.staff.OC={r:99};G.staff.DC={r:99}');
  assert.ok(run('teamPower(a)-teamPower(b)<=4'));
  assert.ok(run('teamPower(a)>=neutral.power'));
});

test('healthy depth affects power separately from starters and injury loss is measurable',async()=>{
  const {run}=await fixture('Illinois');
  run(`var team=school(), group=G.players.filter(p=>p.pos==='QB');
    group.forEach((p,i)=>{p.ovr=i===0?90:55;p.out=0;});
    var shallow=teamPowerBreakdown(team);
    group[1].ovr=85;var deep=teamPowerBreakdown(team);
    group[0].out=1;var hurt=teamPowerBreakdown(team);`);
  assert.ok(run('deep.starters===shallow.starters&&deep.depth>shallow.depth&&deep.rosterRating>shallow.rosterRating'));
  assert.ok(run('hurt.starters<deep.starters&&hurt.rosterRating<deep.rosterRating'));
  assert.ok(run('powerWinChance(80,80,HOME_FIELD_POINTS)>.55&&powerWinChance(80,80,HOME_FIELD_POINTS)<.6'));
  assert.ok(run('powerWinChance(90,80)>.7&&powerWinChance(90,80)<.8'));
});

test('reputation gains taper at elite ratings and ordinary seasons cannot add more than two',async()=>{
  const {run}=await game();
  assert.equal(run('reputationStep(75,10)'),77);
  assert.equal(run('reputationStep(75,10,true)'),78);
  assert.equal(run('reputationStep(95,3,true)'),96);
  assert.equal(run('reputationStep(95,-10)'),93);
  assert.equal(run('reputationStep(99,10,true)'),99);
  assert.equal(run('reputationStep(35,-10)'),35);
});
