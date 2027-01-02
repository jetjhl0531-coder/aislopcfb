const { test } = require('node:test');
const assert = require('node:assert/strict');
const { game, fresh, fixture, completeSeason, root, html, scriptPaths } = require('./helpers.cjs');

test('recruiting needs reflect commitments and projected returners, roster sorting and development persist',async()=>{
  const {run}=await game();
  run('start(0);var r=G.rec.find(x=>x.pos==="QB");var before=positionNeeds().QB;commitRecruit(r,school().n);');
  assert.equal(run('positionNeeds().QB.commits'),run('before.commits+1'));
  assert.equal(run('positionNeeds().QB.projected'),run('before.projected+1'));
  assert.ok(run('needsPage().includes("Recruiting needs & commitments")'));
  assert.ok(run('rosterView(G.players,"overall","All").every((x,i,l)=>!i||l[i-1].ovr>=x.ovr)'));
  assert.ok(run('rosterView(G.players,"age (youngest)","QB").every((x,i,l)=>x.pos==="QB"&&(!i||l[i-1].age<=x.age))'));
  run('var old=Object.fromEntries(G.players.map(p=>[p.id,{ovr:p.ovr,starter:starts(p)}]));var developed=offseason(G.players,[],80,school())[0];G.players=developed;G.rosters[school().n]=developed;');
  assert.ok(run('G.players.filter(p=>old[p.id]).every(p=>p.priorOvr===old[p.id].ovr&&!!p.returningStarter===old[p.id].starter)'));
  assert.ok(run('developmentPage().includes("Prior OVR")'));
  assert.ok(run('returningSummary().includes("returning starters")'));
  assert.ok(run('parseSave(serializeSave(G)).players.some(p=>p.priorOvr!==undefined)'));
});

test('generated recruits are nationally ranked, valid and sorted by rating', async () => {
  const {run}=await fixture();
  assert.ok(run('G.rec.length>=3000&&G.rec.length<=MAX_RECRUIT_POOL'));
  assert.equal(run('G.rec.length'),run('recruitPoolSize()'));
  assert.ok(run('G.rec.filter(r=>r.stars===4).length>=STAR_COUNTS.four[0]&&G.rec.filter(r=>r.stars===4).length<=STAR_COUNTS.four[1]'));
  assert.ok(run('G.rec.every((r,i,a)=>r.nr===i+1&&POS.includes(r.pos)&&isState(r.h)&&isTeam(r.rv)&&r.rv!==school().n&&(!i||a[i-1].rt>=r.rt))'));
  assert.ok(run('G.rec.filter(r=>r.stars===5).length>=STAR_COUNTS.five[0]&&G.rec.filter(r=>r.stars===5).length<=STAR_COUNTS.five[1]'));
  assert.ok(run('RECRUIT_TIERS.every(k=>G.rec.some(r=>r.stars===k))'));
  assert.ok(run('G.rec.every(r=>r.rt>=recruitRatingRange[r.stars][0]&&r.rt<=recruitRatingRange[r.stars][1])'));
});

test('national pool scales with class vacancy demand and stays within save limits',async()=>{
  const {run}=await fixture('Illinois',987654321);
  assert.equal(run('recruitPoolSize(0)'),3000);
  assert.equal(run('recruitPoolSize(2944)'),3533);
  assert.equal(run('recruitPoolSize(3450)'),4140);
  assert.equal(run('recruitPoolSize(99999)'),run('MAX_RECRUIT_POOL'));
  assert.ok(run('G.rec.length>=nationalClassDemand()'));
  const before=run('nationalClassDemand()');
  run('Object.values(G.rosters).flat().forEach(p=>p.seasonsUsed=MAX_SEASONS-1)');
  assert.ok(run('nationalClassDemand()')>before);
  assert.equal(run('nationalClassDemand()'),run('SCHOOLS.length*25'));
  assert.equal(run('recruitPoolSize()'),4140);
});

test('national prospect positions follow exact demand-weighted quotas without stale commitments', async () => {
  const {run}=await fixture('Illinois',987654321);
  assert.ok(run(`(()=>{
    const quotas=recruitPositionQuotas(G.rec.length);
    return POS.every(pos=>G.rec.filter(r=>r.pos===pos).length===quotas[pos])
      && G.rec.filter(r=>r.pos==='DB').length>G.rec.filter(r=>r.pos==='QB').length*2;
  })()`));
  assert.ok(run(`(()=>{
    const before=JSON.stringify(nationalPositionDemand());
    commitRecruit(G.rec[0],school().n);
    return JSON.stringify(nationalPositionDemand())===before;
  })()`));
  assert.ok(run(`(()=>{
    const demand=Object.fromEntries(POS.map(pos=>[pos,0]));
    const baseline=recruitPositionQuotas(1050,demand);
    if(!POS.every(pos=>baseline[pos]===ROSTER_SIZES[pos]*10)) return false;
    demand.DB=100;
    const skewed=recruitPositionQuotas(1050,demand);
    return skewed.DB>baseline.DB && POS.every(pos=>skewed[pos]>0)
      && Object.values(skewed).reduce((a,b)=>a+b,0)===1050;
  })()`));
});

test('CPU weekly eligibility uses actual returners and already committed positions', async () => {
  const {run}=await fixture();
  run(`var cpu=SCHOOLS.find(t=>t.n!==school().n).n;
    var prospect=G.rec.find(r=>r.pos==='QB'); prospect.rv=cpu;
    G.rosters[cpu].filter(p=>p.pos==='QB').forEach(p=>{p.age=18;p.seasonsUsed=0;p.m=80});`);
  assert.equal(run('positionNeeds(cpu).QB.need'),0);
  assert.equal(run('cpuCanCommit(prospect)'),false);
  run('G.rosters[cpu].find(p=>p.pos==="QB").seasonsUsed=MAX_SEASONS-1');
  assert.equal(run('positionNeeds(cpu).QB.need'),1);
  assert.ok(run('classSlots(cpu)>0&&cpuCanCommit(prospect)'));
  run('commitRecruit(prospect,cpu)');
  assert.equal(run('positionNeeds(cpu).QB.need'),0);
  assert.equal(run('cpuCanCommit(prospect)'),false);
});

test('automatic board filling is capped, excludes uninterested recruits and is idempotent', async () => {
  const {run}=await fixture();
  run('autoBoard(); autoBoard()');
  assert.equal(run('boardCount()'),40);
  assert.ok(run('G.rec.filter(r=>r.t).every(r=>!r.ni&&!r.st)'));
  run('target(G.rec.findIndex(r=>!r.t&&!r.ni));');
  assert.equal(run('boardCount()'),40);
  run('target(G.rec.findIndex(r=>r.t));');
  assert.equal(run('boardCount()'),39);
});

test('legacy overfull boards are trimmed to the highest-priority 40', async () => {
  const {run}=await fixture();
  run('G.rec.slice(0,55).forEach(r=>r.t=1)');
  assert.equal(run('trimOverfullBoard()'),15);
  assert.equal(run('boardCount()'),40);
  assert.equal(run('trimOverfullBoard()'),0);
});

test('scholarship offers respect the 40-offer season cap', async () => {
  const {run}=await fixture();
  run('G.rec.slice(0,40).forEach(r=>r.of=1); G.rec[40].ni=0; G.rec[40].of=0; act(40,"offer",true)');
  assert.equal(run('G.rec.filter(r=>r.of).length'),40);
  assert.equal(run('G.rec[40].of'),0);
  assert.equal(run('G.ap'),20);
});

test('NIL offer charges the exact amount once and rejects unaffordable offers', async () => {
  const {run}=await fixture();
  run('var a=G.rec[0]; a.ni=0; a.paid=false; G.nil=a.ask-.1; act(0,"nil",true);');
  assert.equal(run('a.paid'),false);
  assert.equal(run('G.ap'),20);
  run('G.nil=a.ask; act(0,"nil",true); act(0,"nil",true)');
  assert.equal(run('G.nil'),0);
  assert.equal(run('G.ap'),19);
  assert.equal(run('a.paid'),true);
});

test('insufficient actions and committed recruits cannot consume recruiting budget', async () => {
  const {run}=await fixture();
  run('G.rec[0].ni=0; G.ap=1; act(0,"campus",true)');
  assert.equal(run('G.ap'),1);
  run('commitRecruit(G.rec[0],school().n); act(0,"call",true)');
  assert.equal(run('G.ap'),1);
});

test('auto planning honors its action budget and the board and offer caps', async () => {
  const {run}=await fixture();
  run('autoBoard(); autoPlan(7)');
  assert.ok(run('G.ap>=13&&G.ap<20&&G.nil>=0&&boardCount()<=40&&G.rec.filter(r=>r.of).length<=40'));
});

test('CPU signing day respects school class limits and preserves existing commitments', async () => {
  const {run}=await fixture();
  run('var r=G.rec[0]; commitRecruit(r,school().n); var existing=G.rec.find(x=>x!==r); commitRecruit(existing,existing.rv); var limits=Object.fromEntries(SCHOOLS.map(t=>[t.n,classSlots(t.n)+classFor(t.n).length])); var depths=Object.fromEntries(SCHOOLS.map(t=>[t.n,positionNeeds(t.n)])); assignCpuRecruits()');
  assert.equal(run('r.committedTo'),run('school().n'));
  assert.ok(run('SCHOOLS.every(t=>classFor(t.n).length<=limits[t.n])'));
  assert.ok(run('G.rec.every(r=>!r.committedTo||isTeam(r.committedTo))'));
  assert.equal(run('existing.committedTo'),run('existing.rv'));
  assert.ok(run('SCHOOLS.filter(t=>t.n!==school().n).every(t=>POS.every(pos=>positionNeeds(t.n)[pos].projected<=Math.max(ROSTER_SIZES[pos],depths[t.n][pos].projected)))'));
});

test('class rankings count each signed recruit exactly once and sort by points', async () => {
  const {run}=await fixture();
  run('G.rec.slice(0,10).forEach(r=>commitRecruit(r,school().n)); G.rec.slice(10,15).forEach(r=>commitRecruit(r,SCHOOLS.find(t=>t.n!==school().n).n)); var rows=classTable(true)');
  assert.equal(run('rows.reduce((s,r)=>s+r.n,0)'),15);
  assert.ok(run('rows.every((r,i)=>r.rank===i+1&&r.n===r.s5+r.s4+r.s3+r.s2+r.s0&&(!i||rows[i-1].pts>=r.pts))'));
});

test('annual star quotas vary within historical bands and include lower-rated prospects',async()=>{
  const {run}=await fixture();
  assert.ok(run(`(()=>{
    const samples=Array.from({length:20},()=>recruitStarQuotas(3500));
    return new Set(samples.map(q=>q[5])).size>1&&new Set(samples.map(q=>q[4])).size>1
      &&samples.every(q=>Object.values(q).reduce((a,b)=>a+b,0)===3500
        &&q[5]>=29&&q[5]<=39&&q[4]>=320&&q[4]<=440&&q[3]>=1900&&q[3]<=2200&&q[2]>q[0]&&q[0]>0);
  })()`));
});

test('blue-chip fit favors strong programs but grows with a rebuild; lower tiers favor small schools',async()=>{
  const {run}=await fixture();
  assert.ok(run(`(()=>{
    const low=SCHOOLS.find(t=>prestige(t)<50), high=school();
    const before=recruitFit(low,5);
    if(!(recruitFit(high,5)>before&&recruitFit(high,4)>recruitFit(low,4)&&recruitFit(low,2)>recruitFit(high,2)))return false;
    G.prestige[low.n]=95;G.recruitStrength[low.n]=95;
    return recruitFit(low,5)>before&&recruitFit(low,5)>0;
  })()`));
});

test('recruit ratings predict incoming ability and scouting reveals persistent growth',async()=>{
  const {run}=await fixture();
  assert.ok(run(`(()=>{
    const means=RECRUIT_TIERS.map(k=>{
      const l=G.rec.filter(r=>r.stars===k);
      return l.reduce((s,r)=>s+recruitOverall(r),0)/l.length;
    });
    const gem=G.rec.find(r=>r.stars===2&&recruitGrowth(r)===2);
    const p=incomingPlayer(gem,school());
    gem.sc=1;
    return means.every((v,i)=>!i||v<means[i-1])
      &&p.stars===2&&p.growth===2&&p.ovr===recruitOverall(gem)&&profile(gem).includes('Upside: star')
      &&G.rec.some(r=>r.stars===5&&recruitGrowth(r)===-1);
  })()`));
});

test('two-star and unranked recruits appear in filters, rankings, and saved classes',async()=>{
  const {run}=await fixture();
  run(`var low=G.rec.find(r=>r.stars===2),ur=G.rec.find(r=>r.stars===0);
    F.stars='Unranked';F.recruitingView='All recruits';F.pg=0;`);
  assert.ok(run("recruiting().includes('Unranked')&&profile(ur).includes('No public rating')&&!profile(ur).includes('National #')&&profile(low).includes('★★')"));
  assert.ok(run("ur.sc=1;profile(ur).includes('Staff rating estimate')"));
  run('commitRecruit(low,school().n);commitRecruit(ur,school().n);var cls=classTable(true).find(c=>c.x.n===school().n)');
  assert.equal(run('cls.s2+cls.s0'),2);
  assert.ok(run('parseSave(serializeSave(G)).rec.some(r=>r.stars===0&&r.committedTo===school().n)'));
  run('G.players[0].stars=0;G.players[0].growth=2');
  assert.ok(run('parseSave(serializeSave(G)).players[0].stars===0&&parseSave(serializeSave(G)).players[0].growth===2'));
});

test('recruit cards reveal the same upside as profiles after scouting, including on the board',async()=>{
  const {run}=await fixture();
  assert.ok(run(`(()=>{
    const labels=['limited','solid','high','star'];
    for(let growth=-1;growth<=2;growth++){
      const r=G.rec.find(r=>recruitGrowth(r)===growth);
      r.sc=0;
      if(!card(r).includes('Upside:</b> not scouted')||!profile(r).includes('Upside: not scouted'))return false;
      r.sc=1;
      if(!card(r).includes('Upside:</b> '+labels[growth+1])||!profile(r).includes('Upside: '+labels[growth+1]))return false;
    }
    const r=G.rec.find(r=>r.stars===2&&!r.st);
    r.sc=0;r.ni=0;r.t=1;
    F.recruitingView='My board';P=null;
    const before=G.ap;
    if(!recruiting().includes('Upside:</b> not scouted'))return false;
    act(r.nr-1,'scout',true);
    const label=labels[recruitGrowth(r)+1];
    if(G.ap!==before-1||!recruiting().includes('Upside:</b> '+label))return false;
    return parseSave(serializeSave(G)).rec[r.nr-1].sc===1;
  })()`));
});

test('automatic boards cover every available open position and allocate targets proportionally',async()=>{
  for(const team of ['Ohio State','Illinois','Kent State']){
    const {run}=await fixture(team,987654321);
    assert.ok(run(`(()=>{
      const needs=positionNeeds(),picks=suggestedRecruits(),count=pos=>picks.filter(r=>r.pos===pos).length;
      if(picks.length!==40||new Set(picks.map(r=>r.nr)).size!==40)return false;
      return POS.every(pos=>!needs[pos].need||!G.rec.some(r=>r.pos===pos&&!r.st&&!r.ni&&!r.t)||count(pos)>0)
        &&Math.max(...POS.map(count))<22;
    })()`),team);
  }
});

test('projected needs account for departing starters, quality and future eligibility',async()=>{
  const {run}=await fixture();
  run(`var group=G.players.filter(p=>p.pos==='QB');group.forEach(p=>{p.age=18;p.seasonsUsed=0;p.ovr=90;p.growth=2;p.m=80});var good=positionNeeds().QB;`);
  assert.ok(run('good.need===0&&good.starterFloor===94&&good.longerTerm===ROSTER_SIZES.QB'));
  run('group.forEach(p=>{p.ovr=55;p.growth=-1;p.seasonsUsed=MAX_SEASONS-2});var weak=positionNeeds().QB;');
  assert.ok(run('weak.need===0&&weak.qualityGap>good.qualityGap&&weak.successionGap>good.successionGap'));
  run('group[0].seasonsUsed=MAX_SEASONS-1;group[1].m=20;var leaving=positionNeeds().QB');
  assert.equal(run('leaving.need'),2);
});

test('human commitments allow bounded surplus but protect critical positions and overall capacity',async()=>{
  const {run}=await fixture();
  run(`var prospect=G.rec.find(r=>r.pos==='QB');var n=positionNeeds();
    n.QB.projected=ROSTER_SIZES.QB;n.QB.need=0;n.QB.critical=0;
    POS.forEach(p=>n[p].critical=0);`);
  assert.equal(run('humanCanCommit(prospect,n,3)'),true);
  run('n.QB.projected=n.QB.maxProjected');
  assert.equal(run('humanCanCommit(prospect,n,3)'),false);
  run('n.QB.projected=ROSTER_SIZES.QB;n.OL.critical=2');
  assert.equal(run('humanCanCommit(prospect,n,2)'),false);
  assert.equal(run('humanCanCommit(prospect,n,3)'),true);
  assert.equal(run('humanCanCommit(prospect,n,0)'),false);
  assert.equal(run('portalReserve(school().n,n,2)'),0);
});

test('manual board additions remain possible while filling urgent uncovered positions',async()=>{
  const {run}=await fixture('Illinois',987654321);
  run(`var qb=G.players.filter(p=>p.pos==='QB');qb.forEach(p=>p.seasonsUsed=MAX_SEASONS-1);
    G.rec.filter(r=>r.pos==='OL'&&!r.ni).slice(0,10).forEach(r=>r.t=1);`);
  assert.ok(run('positionNeeds().QB.urgent&&suggestedRecruits(1)[0].pos==="QB"'));
  run('autoBoard()');
  assert.equal(run('boardCount()'),40);
  assert.ok(run('G.rec.some(r=>r.pos==="QB"&&r.t)'));
});

test('temporary transfer risks do not create permanent scholarship openings until signing day',async()=>{
  const {run}=await fixture();
  run('var p=G.players.find(canReturn),cap=classSlots(school().n),pos=p.pos,need=positionNeeds()[pos].need;p.m=20');
  assert.equal(run('positionNeeds()[pos].need'),run('need+1'));
  assert.equal(run('classSlots(school().n)'),run('cap'));
  run('G.done=true');
  assert.equal(run('classSlots(school().n)'),run('Math.min(25,cap+1)'));
  run('G.done=false;p.m=80');
  assert.equal(run('classSlots(school().n)'),run('cap'));
});

test('explicit rebalancing can repair an existing full board without dropping active offers or commitments',async()=>{
  const {run}=await fixture('Illinois',987654321);
  run(`var old=G.rec.filter(r=>r.pos==='OL'&&!r.ni).slice(0,40);
    old.forEach(r=>r.t=1);old[0].of=1;commitRecruit(old[1],school().n);rebalanceBoard()`);
  assert.ok(run('old[0].t&&old[0].of&&old[1].t&&old[1].st==="won"&&boardCount()===40'));
  assert.ok(run('G.rec.filter(r=>r.t&&r.pos==="OL").length<22'));
});

test('returning walk-ons count as upgrade needs and can be replaced with recruits',async()=>{
  const {run}=await fixture('Illinois');
  run(`G.players.forEach(p=>{p.age=18;p.seasonsUsed=0;p.m=80});
    var qbs=G.players.filter(p=>p.pos==='QB');qbs.forEach(p=>p.walkOn=true);
    var n=positionNeeds().QB;var r=G.rec.find(r=>r.pos==='QB');`);
  assert.ok(run('n.returning===0&&n.walkOns===5&&n.need===5&&n.critical===2&&n.urgent'));
  assert.equal(run('classSlots(school().n)'),5);
  assert.ok(run('humanCanCommit(r)&&suggestedRecruits(1)[0].pos==="QB"'));
  run('commitRecruit(r,school().n)');
  assert.ok(run('positionNeeds().QB.need===4&&positionNeeds().QB.walkOns===5&&classSlots(school().n)===4'));
  assert.ok(run('needsPage().includes("Walk-on returners")&&scholarshipSummary().includes("5 walk-ons")'));
});

test('auto assign respects zero budget, keeps board intact, and stops at buffered leads',async()=>{
  const {run}=await fixture('Illinois');
  run('autoBoard();var original=G.rec.filter(r=>r.t).map(r=>r.nr).join(",");var nil=G.nil;autoPlan(0)');
  assert.equal(run('G.ap'),20);
  assert.equal(run('G.nil'),run('nil'));
  assert.ok(run('F.autoMsg.includes("0/0")'));
  run('G.rec.forEach(r=>{if(r.t){r.me=100;r.them=55;r.of=1;r.ni=0;r.contactWeek=G.week}});autoPlan(20)');
  assert.equal(run('G.ap'),20);
  assert.equal(run('G.rec.filter(r=>r.t).map(r=>r.nr).join(",")'),run('original'));
});

test('auto assign closes an urgent QB shortage before a covered position and recalculates after each action',async()=>{
  const {run}=await fixture('Illinois');
  run(`G.rec.forEach(r=>r.t=0);
    G.players.forEach(p=>{p.age=18;p.seasonsUsed=0;p.m=80; if(p.pos==='QB')p.walkOn=true});
    var qb=G.rec.find(r=>r.pos==='QB'&&r.stars===3), ol=G.rec.find(r=>r.pos==='OL'&&r.stars===3);
    for(const r of [qb,ol]){r.t=1;r.ni=0;r.me=68;r.them=55;r.known=1;r.of=0;}
    G.week=5;autoPlan(1);`);
  assert.ok(run('qb.of&&!ol.of&&G.ap===19'));
  assert.ok(run('autoSecure(qb)'));
  run('var before=qb.me;autoPlan(1)');
  assert.equal(run('qb.me'),run('before'));
});

test('repeat scholarship offers and same-week visits cannot consume points or inflate interest',async()=>{
  const {run,storage}=await fixture();
  run('var r=G.rec[0];r.ni=0;r.me=40;act(0,"offer",true);act(0,"visit",true);act(0,"campus",true);var ap=G.ap, interest=r.me;act(0,"offer",true);act(0,"visit",true);act(0,"campus",true);save()');
  assert.equal(run('G.ap'),run('ap'));
  assert.equal(run('r.me'),run('interest'));
  const restored=await game({warroom2:storage.warroom2});
  assert.ok(restored.run('G.rec[0].vw===G.week&&G.rec[0].cvw===G.week'));
  restored.run('var before=G.ap;act(0,"campus",true);act(0,"visit",true)');
  assert.equal(restored.run('G.ap'),restored.run('before'));
  restored.run('G.week++;act(0,"campus",true)');
  assert.equal(restored.run('G.ap'),restored.run('before-3'));
});

test('auto assign uses publicly learned preferences and conserves expensive NIL funds',async()=>{
  const {run}=await fixture('Illinois');
  run(`var r=G.rec.find(r=>r.stars===3);r.t=1;r.ni=0;r.of=1;r.me=55;r.them=50;r.known=0;r.want=0;
    G.nil=10;G.week=5;var context={recBoost:0,coachRec:70,mood:65};`);
  assert.equal(run('autoAction(r,1,1,10,context).type'),'call');
  run('r.known=1;r.ask=10');
  assert.notEqual(run('autoAction(r,2,1,10,context).type'),'nil');
  run('r.ask=.15;r.lw=G.week');
  assert.equal(run('autoAction(r,1,1,10,context).type'),'nil');
});

test('upside stays hidden until scouting and can outweigh a higher star rating',async()=>{
  const {run}=await fixture('Illinois',987654321);
  run(`var low=G.rec.find(r=>r.stars===3&&recruitGrowth(r)===-1),
    high=G.rec.find(r=>r.stars===3&&recruitGrowth(r)===2),
    higher=G.rec.find(r=>r.stars===4&&recruitGrowth(r)===-1);
    low.rt=high.rt=recruitRatingRange[3][1]; higher.rt=recruitRatingRange[4][0];
    low.sc=high.sc=higher.sc=0;
    for(const r of [low,high,higher]){r.pos='QB';r.me=50;r.them=45;r.ni=0;r.h=low.h;}
    var n=positionNeeds();`);
  assert.equal(run('autoPositionPriority(low,n)'),run('autoPositionPriority(high,n)'));
  assert.equal(run('recommendationScore(low,n)'),run('recommendationScore(high,n)'));
  run('low.sc=high.sc=higher.sc=1');
  assert.ok(run('autoPositionPriority(high,n)>autoPositionPriority(low,n)'));
  assert.ok(run('autoPositionPriority(high,n)>autoPositionPriority(higher,n)'));
  assert.ok(run('recommendationScore(high,n)>recommendationScore(higher,n)'));
});

test('auto assign scouts comparable reachable targets with a weekly cap and avoids repeat scouting',async()=>{
  const {run,storage}=await fixture('Illinois',987654321);
  run(`G.rec.forEach(r=>r.t=0);
    G.players.filter(p=>p.pos==='QB').forEach(p=>p.seasonsUsed=MAX_SEASONS-1);
    var prospects=G.rec.filter(r=>r.pos==='QB'&&r.stars===3).slice(0,12);
    for(const r of prospects){r.t=1;r.ni=0;r.me=40;r.them=45;r.of=0;r.sc=0;r.known=0;r.rt=prospects[0].rt;}
    G.week=1;autoPlan(8);`);
  assert.equal(run('prospects.filter(r=>r.sc).length'),2);
  assert.ok(run('G.ap>=12&&F.autoMsg.includes("2 scouts")'));
  run('autoPlan(8)');
  assert.equal(run('prospects.filter(r=>r.sw===G.week).length'),3);
  run('var r=prospects.find(r=>r.sc), before=G.ap;act(r.nr-1,"scout",true);save()');
  assert.equal(run('G.ap'),run('before'));
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('G.rec.filter(r=>r.sw===G.week).length'),3);
  restored.run('G.ap=20;autoPlan(12)');
  assert.equal(restored.run('G.rec.filter(r=>r.sw===G.week).length'),3);
  restored.run('G.week=10;G.ap=20;autoPlan(12)');
  assert.equal(restored.run('G.rec.filter(r=>r.sw===G.week).length'),0);
});

test('auto assign spends on revealed high-upside recruits before otherwise equivalent limited prospects',async()=>{
  const {run}=await fixture('Illinois');
  run(`G.rec.forEach(r=>r.t=0);
    G.players.filter(p=>p.pos==='QB').forEach(p=>p.seasonsUsed=MAX_SEASONS-1);
    var low=G.rec.find(r=>r.pos==='QB'&&r.stars===3&&recruitGrowth(r)===-1),
      high=G.rec.find(r=>r.pos==='QB'&&r.stars===3&&recruitGrowth(r)===2);
    low.rt=high.rt;
    for(const r of [low,high]){r.t=1;r.ni=0;r.me=55;r.them=50;r.sc=1;r.known=1;r.of=0;}
    autoPlan(1);`);
  assert.ok(run('high.of&&!low.of&&G.ap===19'));
});

test('weekly national classes use real commitments, advance together and persist across reloads',async()=>{
  const {run,storage}=await fixture('Illinois',987654321);
  assert.equal(run('classTable().reduce((s,r)=>s+r.n,0)'),0);
  run('var capsBefore=Object.fromEntries(SCHOOLS.map(t=>[t.n,initialClassCapacity(t.n)])); var openings=Object.fromEntries(SCHOOLS.map(t=>[t.n,cpuPositionVacancies(t.n,[],true)])); play()');
  const first=run('G.rec.filter(r=>r.committedTo).length');
  assert.ok(first>0&&first<500);
  assert.ok(run('classTable().filter(r=>r.n>0).length>50'));
  assert.ok(run('classTable().reduce((n,r)=>n+r.n,0)===G.rec.filter(r=>r.committedTo).length'));
  assert.ok(run('classTable().every(row=>row.n===row.s5+row.s4+row.s3+row.s2+row.s0)'));
  assert.ok(run('SCHOOLS.filter(t=>t.n!==school().n).every(t=>classFor(t.n).length<=Math.ceil(capsBefore[t.n]*CPU_CLASS_PACE[0])&&POS.every(p=>classFor(t.n).filter(r=>r.pos===p).length<=Math.max(0,openings[t.n][p])))'));
  const snapshot=run('JSON.stringify(G.rec.map(r=>r.committedTo||null))');
  const restored=await require('./helpers.cjs').game({warroom2:storage.warroom2});
  assert.equal(restored.run('JSON.stringify(G.rec.map(r=>r.committedTo||null))'),snapshot);
  assert.equal(restored.run('JSON.stringify(classTable())'),run('JSON.stringify(classTable())'));
  run('var firstCommits=G.rec.filter(r=>r.committedTo).map(r=>[r.nr,r.committedTo]); if(G.event)choose(0);play()');
  assert.ok(run('G.rec.filter(r=>r.committedTo).length')>first);
  assert.ok(run('firstCommits.every(([nr,team])=>G.rec[nr-1].committedTo===team)'));
  assert.ok(run('SCHOOLS.filter(t=>t.n!==school().n).every(t=>classFor(t.n).length<=Math.ceil(capsBefore[t.n]*CPU_CLASS_PACE[1]))'));
});

test('weekly CPU recruiting defers contested offered prospects but not an unoffered board listing',async()=>{
  const {run}=await fixture('Illinois',987654321);
  run('var r=G.rec.find(r=>recruitReadyWeek(r)===1);r.t=1;r.of=1;r.ni=0;r.me=80;r.them=80;r.contactWeek=G.week; assignCpuRecruits(true)');
  assert.equal(run('r.st'),'');
  run('r.of=0;G.week=2;assignCpuRecruits(true)');
  assert.equal(run('r.st'),'lost');
  assert.ok(run('r.committedTo!==school().n'));
});

test('watchlist is independent of board, actions, offers and interest, and persists on reload',async()=>{
  const {run,storage}=await fixture('Illinois',987654321);
  run('var index=G.rec.findIndex(r=>r.ni);var before=JSON.stringify([G.ap,G.nil,boardCount(),G.rec[index].me,G.rec[index].of,G.rec[index].t]);toggleWatch(index)');
  assert.equal(run('G.rec[index].watch'),1);
  assert.equal(run('JSON.stringify([G.ap,G.nil,boardCount(),G.rec[index].me,G.rec[index].of,G.rec[index].t])'),run('before'));
  const restored=await require('./helpers.cjs').game({warroom2:storage.warroom2});
  const index=run('index');
  assert.equal(restored.run('G.rec['+index+'].watch'),1);
  restored.run('toggleWatch('+index+')');
  assert.equal(restored.run('G.rec['+index+'].watch'),0);
});

test('weekly class movement snapshots match actual rankings, persist, and reset next season',async()=>{
  const {run,storage}=await fixture('Illinois',987654321);
  assert.equal(run('G.classRankHistory[0].length'),0);
  run('play()');
  assert.equal(run('JSON.stringify(G.classRankHistory[1])'),run('JSON.stringify(classTable().filter(r=>r.n).map(r=>r.x.n))'));
  run('var old=JSON.stringify(G.classRankHistory[1]);if(G.event)choose(0);play()');
  assert.equal(run('JSON.stringify(priorClassPoll())'),run('old'));
  assert.equal(run('JSON.stringify(G.classRankHistory[1])'),run('old'));
  const restored=await require('./helpers.cjs').game({warroom2:storage.warroom2});
  assert.equal(restored.run('JSON.stringify(G.classRankHistory)'),run('JSON.stringify(G.classRankHistory)'));
  run('newSeason()');
  assert.equal(run('JSON.stringify(G.classRankHistory)'), '{"0":[]}');
});

test('prospect decision windows are staggered and stable across save reloads',async()=>{
  const {run,storage}=await fixture('Illinois',987654321);
  assert.ok(run('G.rec.filter(r=>recruitReadyWeek(r)<=5).length/G.rec.length<.22'));
  assert.ok(run('G.rec.filter(r=>recruitReadyWeek(r)>=9).length/G.rec.length>.55'));
  assert.ok(run('G.rec.filter(r=>recruitReadyWeek(r)===13).length/G.rec.length>.16'));
  const old=run('JSON.stringify(G.rec.map(recruitReadyWeek))');
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('JSON.stringify(G.rec.map(recruitReadyWeek))'),old);
});

test('strong recruits wait for their personal decision window and require current contact',async()=>{
  const {run}=await fixture('Illinois',987654321);
  run('var prospect=G.rec.find(r=>recruitReadyWeek(r)===10);prospect.t=1;prospect.of=1;prospect.ni=0;prospect.me=100;prospect.them=55;prospect.contactWeek=5;G.week=5');
  assert.equal(run('readyForHumanCommit(prospect)'),false);
  run('G.week=10');
  assert.equal(run('readyForHumanCommit(prospect)'),false);
  assert.equal(run('act(prospect.nr-1,"call",true)'),true);
  assert.ok(run('readyForHumanCommit(prospect)'));
  run('var late=G.rec.find(r=>recruitReadyWeek(r)===13);late.t=1;late.of=1;late.ni=0;late.me=90;late.them=70;late.contactWeek=12;G.week=12');
  assert.equal(run('readyForHumanCommit(late)'),false);
  assert.ok(run('signingDayEligible(late)'));
  run('G.week=17');
  assert.ok(run('signingDayEligible(late)'));
});

test('neglected offers lose their protection and stale strong leads can be refreshed by auto assign',async()=>{
  const {run}=await fixture('Illinois');
  run('var prospect=G.rec.find(r=>recruitReadyWeek(r)===8);G.rec.forEach(r=>r.t=0);prospect.t=1;prospect.of=1;prospect.ni=0;prospect.me=90;prospect.them=55;prospect.contactWeek=3;G.week=8');
  assert.equal(run('contactFresh(prospect)'),false);
  assert.equal(run('contestedOffer(prospect)'),false);
  assert.equal(run('autoSecure(prospect)'),false);
  run('autoPlan(1)');
  assert.ok(run('prospect.contactWeek===8&&G.ap===19'));
  assert.ok(run('autoSecure(prospect)'));
  run('G.week=10');
  assert.equal(run('contestedOffer(prospect)'),false);
});

test('withdrawal and CPU commitments release offers without refunding NIL or allowing offer inflation',async()=>{
  const {run,storage}=await fixture();
  run('var prospect=G.rec[0];prospect.ni=0;prospect.me=60;act(0,"offer",true);var beforeInterest=prospect.me,beforeNil=G.nil,beforeAp=G.ap;withdrawOffer(0)');
  assert.equal(run('prospect.of'),0);
  assert.equal(run('prospect.me'),run('beforeInterest-12'));
  assert.equal(run('G.nil'),run('beforeNil'));
  assert.equal(run('G.ap'),run('beforeAp'));
  run('act(0,"offer",true)');
  assert.ok(run('prospect.me<beforeInterest&&prospect.contactWeek===G.week'));
  run('commitRecruit(prospect,prospect.rv);save()');
  assert.equal(run('prospect.of'),0);
  assert.equal(run('parseSave(localStorage.warroom2).rec[0].contactWeek'),1);
});

test('closing battles require a recent follow-up and signing-day filtering reveals only uncommitted holdouts',async()=>{
  const {run}=await fixture('Illinois');
  run('var p=G.rec.find(r=>recruitReadyWeek(r)===10);p.t=1;p.of=1;p.ni=0;p.me=100;p.them=50;p.contactWeek=8;G.week=10');
  assert.equal(run('readyForHumanCommit(p)'),false);
  run('p.contactWeek=9');
  assert.equal(run('readyForHumanCommit(p)'),true);
  run('F.decision="Signing day";var candidates=G.rec.filter(decisionMatches)');
  assert.ok(run('candidates.length>0&&candidates.every(r=>recruitReadyWeek(r)===13&&!r.st)'));
  run('commitRecruit(candidates[0],candidates[0].rv)');
  assert.equal(run('decisionMatches(candidates[0])'),false);
});

test('recruiting coordinator improves contact without discounting AP, and auto recruiting respects shared budget',async()=>{
  const {run}=await fixture('Illinois');
  run('G.staff.REC.r=99;var r=G.rec.find(r=>!r.st&&!r.ni);var i=G.rec.indexOf(r);G.ap=2;');
  assert.equal(run('recruitingContactBonus()'),2);
  assert.equal(run('act(i,"call",true)'),true);
  assert.equal(run('G.ap'),1);
  assert.equal(run('act(i,"campus",true)'),undefined);
  assert.equal(run('G.ap'),1);
  run('G.staff.REC.r=55;G.ap=17');
  assert.equal(run('recruitingContactBonus()'),-1);
  assert.ok(run('simulateAutoRecruit()<=14&&G.ap>=3'));
});
