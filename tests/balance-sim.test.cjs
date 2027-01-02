const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fresh}=require('./helpers.cjs');
const {options,simulate,summarize}=require('../scripts/balance-sim.cjs');
const {BALANCED_BUDGET,manageWeek,balancedWeek}=require('../scripts/balance-policy.cjs');

test('the only balance preset allocates 14 recruiting and 6 management actions',()=>{
  assert.deepEqual(BALANCED_BUDGET,{recruiting:14,management:6});
  assert.equal(BALANCED_BUDGET.recruiting+BALANCED_BUDGET.management,20);
  assert.ok(Object.isFrozen(BALANCED_BUDGET));
  assert.throws(()=>options(['--seasons','0']));
  for(const preset of ['recruiting','balanced','management','all']) {
    assert.throws(()=>options(['--strategy',preset]),/Unknown/);
  }
  assert.throws(()=>options(['--seed','-1']));
  assert.equal(options([]).seasons,20);
});

test('management policy consumes only allocated actions using real game mechanics',async()=>{
  const {run}=await fresh();
  assert.equal(manageWeek(run,0),0);
  const before=run('G.trust');
  assert.equal(manageWeek(run,6),6);
  assert.equal(run('G.ap'),14);
  assert.ok(run('G.trust')>before);
  assert.equal(manageWeek(run,30),14);
  assert.equal(run('G.ap'),0);
});

test('shared balanced policy respects remaining actions after events',async()=>{
  const {run}=await fresh();
  run('autoBoard(); G.ap=17;');
  const spent=balancedWeek(run);
  assert.equal(spent.managementAP,3);
  assert.ok(spent.recAP<=14&&spent.recAP>=0);
  assert.equal(run('G.ap'),17-spent.managementAP-spent.recAP);
  run('G.ap=0');
  assert.deepEqual(balancedWeek(run),{managementAP:0,recAP:0});
});

test('balance runner completes a seeded season and reports actual spending and signing results',{timeout:60000},async()=>{
  const result=await simulate({team:'Ohio State',seasons:1,seed:987654321});
  const [row]=result.seasons, report=summarize(result);
  assert.equal(result.strategy,'balanced');
  assert.deepEqual(result.budgets,BALANCED_BUDGET);
  assert.equal(row.year,2027);
  assert.equal(row.regularWins+row.regularLosses,12);
  assert.equal(row.leagueGames,851);
  assert.ok(row.opening.prospectCount>=row.opening.classVacancies);
  assert.equal(row.opening.positions.length,7);
  assert.equal(row.opening.positions.reduce((sum,p)=>sum+p.prospects,0),row.opening.prospectCount);
  assert.equal(row.leaguePositions.reduce((sum,p)=>sum+p.surplus,0),row.leaguePositions.reduce((sum,p)=>sum+p.deficit,0));
  assert.ok(row.leagueWalkOns>=row.walkOns&&row.unsignedProspects>=0);
  assert.ok(row.recAP>0&&row.recAP<=14*12);
  assert.ok(row.managementAP>0&&row.managementAP<=6*12);
  assert.equal(row.nationalStars.reduce((sum,r)=>sum+r.generated,0),row.opening.prospectCount);
  assert.equal(row.nationalStars.reduce((sum,r)=>sum+r.signed,0),row.recruitingClasses.reduce((sum,r)=>sum+r.signees,0));
  assert.equal(row.nationalStars.length,5);
  assert.ok(row.freshmenByStars.every((r,i,a)=>!i||!r.count||r.avg<a[i-1].avg));
  assert.ok(row.recruitingClasses.slice(0,10).reduce((sum,r)=>sum+r.fourStars+r.fiveStars,0)>100);
  assert.ok(row.signees>0&&row.signees<=25);
  assert.equal(report.signees,row.signees);
  assert.equal(report.wins,row.wins);
});

test('headless dynasty mode matches normal browser-script results and season-end save size', {timeout:120000}, async()=>{
  const c={team:'Illinois',seasons:1,seed:987654321};
  const normal=await simulate(c),headless=await simulate({...c,headless:true});
  assert.deepEqual(headless,normal);
});

test('matrix configuration covers seven programs and five distinct seeds',()=>{
  const {options:matrixOptions,TEAMS,SEEDS,summary}=require('../scripts/balance-matrix.cjs');
  assert.equal(new Set(TEAMS).size,7);assert.equal(new Set(SEEDS).size,5);
  assert.equal(TEAMS.length*SEEDS.length*matrixOptions([]).seasons,350);
  assert.throws(()=>matrixOptions(['--jobs','0']));
  assert.equal(summary([],350,0).seasons,0);
});

test('balance report includes national weekly commitment activity and signing day totals',async()=>{
  const result=await simulate({team:'Illinois',seasons:1,seed:246813579,headless:true});
  const row=result.seasons[0];
  assert.equal(row.weeklyRecruiting.length,12);
  assert.ok(row.weeklyRecruiting.every(r=>r.cpu>0));
  const regular=row.weeklyRecruiting.reduce((n,r)=>n+r.cpu+r.managed,0);
  const total=row.recruitingClasses.reduce((n,r)=>n+r.signees,0);
  // A managed playoff team may also gain commitments during postseason weeks.
  assert.ok(regular+row.signingDayCommits<=total);
  assert.ok(row.weeklyRecruiting.reduce((n,r)=>n+r.cpu,0)>total*.5);
});
