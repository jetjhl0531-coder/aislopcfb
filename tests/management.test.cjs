const {test}=require('node:test');
const assert=require('node:assert/strict');
const {fresh, fixture,game}=require('./helpers.cjs');

test('staff budget rejects hires that exceed available funds', async () => {
  const {run}=await fixture('Kent State');
  run('hireStaff("OC","Test OC",99);hireStaff("DC","Test DC",99);hireStaff("REC","Test REC",99)');
  assert.ok(run('spent()<=budget()'));
  assert.equal(run('Object.values(G.staff).filter(c=>!c.inherited).length'),1);
  assert.ok(run('Object.values(G.staff).filter(c=>c.inherited).every(c=>c.c>0)'));
});

test('replacing staff charges only the new salary relative to the budget', async () => {
  const {run}=await fixture();
  run('var other=+(spent()-staffSalary(G.staff.OC)).toFixed(1);hireStaff("OC","First OC",75);hireStaff("OC","Second OC",85)');
  assert.equal(run('G.staff.OC.n'),'Second OC');
  assert.equal(run('spent()'),run('+(other+price(85)).toFixed(1)'));
  assert.equal(run('Object.values(G.staff).filter(c=>!c.inherited).length'),1);
});

test('booster dinner raises NIL funds and spends three actions', async () => {
  const {run}=await fixture();
  run('var before=G.nil;manage("boost")');
  assert.ok(run('G.nil>before'));
  assert.equal(run('G.ap'),17);
  run('G.ap=2;var last=G.nil;manage("boost")');
  assert.equal(run('G.nil'),run('last'));
  assert.equal(run('G.ap'),2);
});

test('coach and AD meetings update only their relationship and charge actions', async () => {
  const {run}=await fixture();
  run('var t=G.trust,a=G.ad;manage("coach");manage("ad")');
  assert.equal(run('G.trust'),run('t+9'));
  assert.equal(run('G.ad'),run('a+6'));
  assert.equal(run('G.ap'),16);
});

test('changing jobs preserves career history and reloads the new team roster', async () => {
  const {run}=await fixture();
  run('G.hist.push("2027 career record"); G.offers=["Illinois"]; takeJob("Illinois")');
  assert.equal(run('school().n'),'Illinois');
  assert.equal(run('G.year'),2028);
  assert.equal(run('G.hist[0]'),'2027 career record');
  assert.ok(run("G.players===G.rosters.Illinois&&G.staff.OC.n==='Barry Lunney Jr.'&&G.staff.DC.n==='Roger Cooper'&&G.staff.REC&&scheduleValid(G)"));
});


test('opening coordinator catalog covers every team and keeps vacant positions honest',async()=>{
  const {run}=await fixture('Illinois');
  assert.equal(run('Object.keys(STARTING_COORDINATORS).length'),138);
  assert.ok(run('SCHOOLS.every(t=>STARTING_COORDINATORS[t.n]&&COORDINATOR_ROLES.every(r=>Array.isArray(STARTING_COORDINATORS[t.n][r])))'));
  assert.equal(run('G.staff.OC.n'),'Barry Lunney Jr.');
  assert.equal(run('G.staff.DC.n'),'Roger Cooper');
  assert.ok(run('G.staff.DC.acting'));
  assert.equal(run('coordinatorName(schoolByName("Indiana"),"DC")'),'Bryant Haines');
  assert.equal(run('coordinatorName(schoolByName("Ohio State"),"OC")'),'Arthur Smith / Keenan Bailey');
  assert.equal(run('spent()'),run('+(Object.values(G.staff).reduce((s,c)=>s+price(c.r),0)).toFixed(1)'));
  assert.ok(run('SCHOOLS.every(t=>COORDINATOR_ROLES.every(r=>!staffFor(t)[r]||coordinatorRating(t,r)===ratings(staffFor(t)[r].n).game))'));
  assert.ok(run('staffPage().includes("Barry Lunney Jr.")&&staffPage().includes("acting in game")'));
  assert.ok(run('F.scheduleTeam="Indiana";schedulePage().includes("Bryant Haines")'));
});

test('poaching a coordinator updates his former school and persists across reload and job changes',async()=>{
  const {run,storage}=await fixture('Illinois');
  run('hireStaff("DC","Bryant Haines",91)');
  assert.equal(run('G.staff.DC.n'),'Bryant Haines');
  assert.equal(run('coordinatorName(schoolByName("Indiana"),"DC")'),'Vacant / unconfirmed');
  assert.equal(run('coordinatorRating(school(),"DC")'),91);
  const reload=await game({warroom2:storage.warroom2});
  assert.equal(reload.run('G.staff.DC.n'),'Bryant Haines');
  assert.equal(reload.run('coordinatorName(schoolByName("Indiana"),"DC")'),'Vacant / unconfirmed');
  reload.run('takeJob("Indiana")');
  assert.equal(reload.run('G.staff.OC.n'),'Mike Shanahan');
  assert.equal(reload.run('G.staff.DC'),undefined);
  assert.equal(reload.run('coordinatorName(schoolByName("Illinois"),"DC")'),'Bryant Haines');
});

test('legacy dynasty preserves selected staff and vacancies when adding CPU coordinator data',async()=>{
  const {run}=await fixture('Illinois');
  run('G.staff={OC:{n:"Mike Shanahan",r:87,c:3.2}};delete G.coordinatorStaff;delete G.coachProfiles;init()');
  assert.equal(run('G.staff.OC.n'),'Mike Shanahan');
  assert.equal(run('G.staff.DC'),undefined);
  assert.equal(run('coordinatorName(schoolByName("Indiana"),"OC")'),'Vacant / unconfirmed');
  assert.equal(run('parseSave(serializeSave(G)).coordinatorStaff.Iowa.DC.n'),'Phil Parker');
  assert.throws(()=>run('var bad=JSON.parse(serializeSave(G));bad.coordinatorStaff.Iowa.DC.co=[12];parseSave(JSON.stringify(bad))'),/War Room save/);
});


test('individual coordinator profiles are deterministic and not attached to school prestige',async()=>{
  const {run}=await fixture('Illinois');
  assert.equal(run('ratings("Bryant Haines").game'),91);
  assert.equal(run('ratings("Phil Parker").game'),88);
  assert.ok(run('new Set(Object.values(G.coachProfiles).filter(p=>p.role==="OC").map(p=>p.game)).size>15'));
  run('var before=JSON.stringify(ratings("Bryant Haines"));hireStaff("DC","Bryant Haines",65)');
  assert.equal(run('G.staff.DC.r'),91);
  assert.equal(run('JSON.stringify(ratings("Bryant Haines"))'),run('before'));
  assert.equal(run('G.staff.DC.r'),run('coordinatorRating(school(),"DC")'));
});

test('a CPU coordinator can become a head coach, and the old school refills the vacancy',async()=>{
  const {run,storage}=await fixture('Illinois');
  run('var source=schoolByName("Indiana"), dest=schoolByName("Purdue"), old=headName(dest), moves=[], moved=new Set();var before=JSON.stringify(ratings("Bryant Haines"));');
  assert.ok(run('appointHeadCoach(dest,"Bryant Haines",moved,moves)'));
  assert.equal(run('headName(dest)'),'Bryant Haines');
  assert.equal(run('coordinatorName(source,"DC")'),'Vacant / unconfirmed');
  assert.equal(run('JSON.stringify(ratings(headName(dest)))'),run('before'));
  run('coordinatorCarousel(moved,moves);save()');
  assert.ok(run('staffFor(source).DC&&staffFor(source).DC.n!=="Bryant Haines"'));
  assert.ok(run('moves.some(x=>x.includes("Bryant Haines")&&x.includes("head coach"))'));
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('headName(schoolByName("Purdue"))'),'Bryant Haines');
  assert.ok(restored.run('staffFor(schoolByName("Indiana")).DC.n!=="Bryant Haines"'));
});

test('managed head coach hiring promotes an assistant and updates the former school',async()=>{
  const {run}=await fixture('Illinois');
  run('G.cands=[{n:"Iowa",coach:"Phil Parker",role:"DC"}];hire(0)');
  assert.equal(run('G.coach'),'Phil Parker');
  assert.equal(run('school().coach'),'Phil Parker');
  assert.equal(run('G.hc[G.s]'),'Phil Parker');
  assert.ok(run('staffFor(schoolByName("Iowa")).DC.n!=="Phil Parker"'));
  assert.equal(run('G.year'),2028);
  assert.ok(run('parseSave(serializeSave(G)).coachProfiles["Phil Parker"].game===ratings("Phil Parker").game'));
});

test('CPU carousel fills openings, moves assistants and never assigns a coach to two schools',async()=>{
  const {run}=await fixture('Illinois');
  run('for(const t of SCHOOLS)G.std[t.n]=[0,0,t.p<68?9:3,t.p<68?3:9];var moves=carousel()');
  assert.ok(run('moves.some(m=>m.includes(" as OC")||m.includes(" as DC"))'));
  assert.ok(run('moves.some(m=>m.includes(" as head coach"))'));
  assert.ok(run('SCHOOLS.filter(t=>t.n!==school().n).every(t=>STAFF_ROLES.every(r=>staffFor(t)[r]))'));
  assert.ok(run('(()=>{const seen=new Map();for(const t of SCHOOLS){for(const n of [headName(t),...STAFF_ROLES.flatMap(r=>{const c=staffFor(t)[r];return c?[c.n,...(c.co||[])]:[];})]){if(seen.has(n)&&seen.get(n)!==t.n)return false;seen.set(n,t.n);}}return true;})()'));
  assert.ok(run('parseSave(serializeSave(G)).coachProfiles!==undefined'));
  assert.ok(run('G.coachingHistory.length>0&&staffPage().includes("Recent national coaching moves")'));
});

test('coordinator game ratings progress modestly with offensive and defensive season results',async()=>{
  const {run}=await fixture('Indiana');
  run('var oc=G.staff.OC.r,dc=G.staff.DC.r;G.gameStats.teams.Indiana=emptyGameStats();var row=G.gameStats.teams.Indiana;row[GS.games]=12;row[GS.points]=540;row[GS.allowed]=540;updateCoordinatorRatings()');
  assert.equal(run('G.staff.OC.r'),run('oc+1'));
  assert.equal(run('G.staff.DC.r'),run('dc-1'));
  assert.equal(run('ratings(G.staff.OC.n).game'),run('G.staff.OC.r'));
});


test('coordinator development and recruiting skills affect both CPU and managed schools',async()=>{
  const {run}=await fixture('Indiana');
  run('var a=school(),b=schoolByName("Iowa"),ca=G.staff.OC.n,cb=staffFor(b).OC.n;G.coachProfiles[ca].dev=90;G.coachProfiles[cb].dev=90;');
  assert.equal(run('coordinatorDevelopment(a,"OC")'),1);
  assert.equal(run('coordinatorDevelopment(b,"OC")'),1);
  run('G.coachProfiles[ca].dev=55;G.coachProfiles[cb].dev=55;');
  assert.equal(run('coordinatorDevelopment(a,"OC")'),0);
  assert.equal(run('coordinatorDevelopment(b,"OC")'),0);
  run('G.coachProfiles[ca].rec=55;G.coachProfiles[cb].rec=55;var a0=recruitingAppeal(a),b0=recruitingAppeal(b);G.coachProfiles[ca].rec=95;G.coachProfiles[cb].rec=95;');
  assert.ok(run('recruitingAppeal(a)>a0&&recruitingAppeal(b)>b0'));
});

test('starting-coordinator save migrates identity profiles without recreating vacancies',async()=>{
  const {run}=await fixture('Illinois');
  run('delete G.coachProfiles;G.staff.OC.r=70;delete G.staff.DC;delete G.coordinatorStaff.Iowa.DC;init()');
  assert.equal(run('G.staff.OC.r'),run('ratings("Barry Lunney Jr.").game'));
  assert.equal(run('G.staff.DC'),undefined);
  assert.equal(run('G.coordinatorStaff.Iowa.DC'),undefined);
  assert.throws(()=>run('var bad=JSON.parse(serializeSave(G));bad.coachProfiles["Barry Lunney Jr."].game=101;parseSave(JSON.stringify(bad))'),/War Room save/);
});


test('repeated coaching carousels retain unique employment and a viable national candidate pool',async()=>{
  const {run}=await fixture('Illinois');
  const counts=JSON.parse(run(`JSON.stringify((()=>{const rows=[];for(let i=0;i<10;i++){
    for(const t of SCHOOLS){const w=(coachHash(t.n+G.year)%12)+1;G.std[t.n]=[0,0,w,12-w];}
    const moves=carousel(),seen=new Map();let duplicates=0,vacancies=0;
    for(const t of SCHOOLS){
      for(const role of STAFF_ROLES)if(t.n!==school().n&&!staffFor(t)[role])vacancies++;
      for(const n of [headName(t),...STAFF_ROLES.flatMap(r=>{const c=staffFor(t)[r];return c?[c.n,...(c.co||[])]:[];})]){
        if(seen.has(n)&&seen.get(n)!==t.n)duplicates++;seen.set(n,t.n);
      }
    }
    rows.push({moves:moves.length,duplicates,vacancies,heads:new Set(SCHOOLS.map(headName)).size});
    G.year++;
  }return rows;})())`));
  assert.ok(counts.every(r=>r.duplicates===0&&r.vacancies===0&&r.heads===138&&r.moves>0),JSON.stringify(counts));
});


test('Illinois opens with an acting DC and all schools have distinct recruiting coordinators',async()=>{
  const {run}=await fixture('Illinois');
  assert.equal(run('G.staff.OC.n'),'Barry Lunney Jr.');
  assert.equal(run('G.staff.DC.n'),'Roger Cooper');
  assert.ok(run('G.staff.DC.acting&&SCHOOLS.every(t=>staffFor(t).REC&&G.coachProfiles[staffFor(t).REC.n].role==="REC")'));
  assert.equal(run('new Set(SCHOOLS.map(t=>staffFor(t).REC.n)).size'),138);
  assert.ok(run('SCHOOLS.every(t=>staffFor(t).REC.c>0&&G.coachProfiles[staffFor(t).REC.n].fictional)'));
  assert.equal(run('spent()'),run('+(Object.values(G.staff).reduce((s,c)=>s+price(c.r),0)).toFixed(1)'));
  assert.ok(run('staffPage().includes("Recruiting coordinator")&&!staffPage().includes("fictional")'));
  run('var t=schoolByName("Iowa"),r=staffFor(t).REC;var before=recruitingAppeal(t);r.r=99;');
  assert.ok(run('recruitingAppeal(t)>before&&recruitingAppeal(t)-before<=3'));
  assert.ok(run('G.staff.REC.r>=55&&G.staff.REC.r<=99'));
});

test('recruiting coordinators can move schools, are not duplicated and survive a job change',async()=>{
  const {run,storage}=await fixture('Illinois');
  run('var source=schoolByName("Iowa"),recName=staffFor(source).REC.n;hireStaff("REC",recName,99)');
  assert.equal(run('G.staff.REC.n'),run('recName'));
  assert.equal(run('staffFor(source).REC'),undefined);
  assert.equal(run('G.staff.REC.r'),run('ratings(recName).rec'));
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('G.staff.REC.n'),run('recName'));
  assert.equal(restored.run('staffFor(schoolByName("Iowa")).REC'),undefined);
  restored.run('coordinatorCarousel(new Set(),[]);takeJob("Iowa")');
  assert.ok(restored.run('G.staff.REC&&staffFor(schoolByName("Illinois")).REC.n!==G.staff.REC.n'));
  assert.ok(restored.run('spent()>0&&Object.values(G.staff).every(c=>c.c>0)'));
});

test('old saves receive national recruiters and opening Illinois vacancy repair without overwriting paid hires',async()=>{
  const {run,storage}=await fixture('Illinois');
  run('delete G.recruitingStaffVersion;for(const t of SCHOOLS)delete staffFor(t).REC;delete G.staff.DC;delete G.staff.OC;save()');
  const restored=await game({warroom2:storage.warroom2});
  assert.ok(restored.run('G.staff.DC.acting&&G.staff.OC.n==="Barry Lunney Jr."&&SCHOOLS.every(t=>staffFor(t).REC)'));
  run('play();G.staff.REC={n:"Custom Recruiter",r:84,c:2.9};save()');
  const later=await game({warroom2:storage.warroom2});
  assert.equal(later.run('G.staff.REC.n'),'Custom Recruiter');
  assert.equal(later.run('G.staff.REC.r'),84);
  assert.equal(later.run('G.staff.DC'),undefined);
});

test('inherited contracts count for both CPU and user and zero-cost legacy contracts migrate',async()=>{
  const {run,storage}=await fixture('Illinois');
  assert.ok(run('SCHOOLS.every(t=>spent(t)>0&&spent(t)<=budget(t))'));
  assert.equal(run('spent()'),4.4);
  run('G.staff.OC.c=0;G.staff.DC.c=1.2;save()');
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('G.staff.OC.c'),1.5);
  assert.equal(restored.run('G.staff.DC.c'),1.2);
  restored.run('takeJob("Iowa")');
  assert.equal(restored.run('staffFor(schoolByName("Illinois")).DC.c'),1.2);
  assert.ok(restored.run('spent()>0'));
});

test('events reject unaffordable or invalid choices and persist a valid captain decision',async()=>{
  const {run,storage}=await fixture('Illinois');
  run('var captain=caps()[0];G.event={id:"captain-nil",t:"NIL decision",o:[["Pay",{nil:-0.8,cap:18,capId:captain.id}],["Decline",{cap:-16,capId:captain.id}]]};G.nil=0;save()');
  assert.equal(run('choose(0)'),false);
  assert.equal(run('choose(9)'),false);
  assert.ok(run('G.event!==null&&G.nil===0'));
  const restored=await game({warroom2:storage.warroom2});
  assert.ok(restored.run('G.event.id==="captain-nil"'));
  restored.run('var before=caps().map(c=>c.m);choose(1)');
  assert.ok(restored.run('G.event===null&&caps()[0].m===cl(before[0]-16)&&caps().slice(1).every((c,i)=>c.m===before[i+1])'));
});

test('events are situational, can skip quiet weeks, and have a cooldown',async()=>{
  const {run,storage}=await fixture('Illinois');
  run('G.week=1;G.trust=95;G.ad=95;G.boost=95;G.nil=10;G.players.forEach(p=>p.m=95);G.rec.forEach(r=>{r.t=0;r.of=0});G.lastEventType=null;G.eventWeeks={};');
  assert.equal(run('eventOptions().length'),0);
  assert.equal(run('events()'),null);
  run('var low=caps()[0];low.m=50;');
  assert.ok(run('eventOptions().some(e=>e.id==="captain-nil")'));
  assert.equal(run('events().id'),'captain-nil');
  assert.equal(run('events()'),null);
  run('G.lastEventType="other";save()');
  const restored=await game({warroom2:storage.warroom2});
  assert.equal(restored.run('events()'),null);
  restored.run('G.week=4;for(const e of eventOptions())if(e.id!=="captain-nil")G.eventWeeks[e.id]=G.week;');
  assert.equal(restored.run('events().id'),'captain-nil');
});

test('recruiting events require an active close battle and stop in the playoffs',async()=>{
  const {run}=await fixture('Illinois');
  run('G.week=10;G.rec.forEach(r=>{r.t=0;r.of=0});var r=G.rec.find(r=>!r.ni&&recruitReadyWeek(r)<=12);r.t=r.of=1;r.me=r.them=70');
  assert.ok(run('eventOptions().some(e=>e.id==="recruit-family")'));
  run('var e=eventOptions().find(e=>e.id==="recruit-family");G.event=e;G.ap=2');
  assert.equal(run('choose(0)'),false);
  assert.equal(run('G.ap'),2);
  assert.equal(run('choose(1)'),true);
  assert.equal(run('G.ap'),1);
  assert.equal(run('r.me'),74);
  assert.equal(run('r.contactWeek'),10);
  run('G.event=e;r.t=0;G.ap=20');
  assert.equal(run('choose(0)'),false);
  assert.equal(run('G.ap'),20);
  assert.equal(run('choose(2)'),true);
  run('r.t=1;G.week=13');
  assert.ok(run('!eventOptions().some(e=>["coach-control","recruit-family","winning-momentum","losing-momentum"].includes(e.id))'));
  run('G.week=10;r.st="won"');
  assert.ok(run('!eventOptions().some(e=>e.id==="recruit-family")'));
});

test('NIL events follow budget pressure and momentum events require two actual results',async()=>{
  const {run}=await fixture('Illinois');
  run('G.week=3;G.nil=2;G.ad=70;G.boost=65;var team=school().n;G.results[0]=[[team,"Iowa",21,10]];G.results[1]=[["Iowa",team,10,21]]');
  assert.ok(run('eventOptions().some(e=>e.id==="booster-chart")&&eventOptions().some(e=>e.id==="ad-budget")&&eventOptions().some(e=>e.id==="winning-momentum")'));
  run('G.nil=10;G.results[1]=[["Iowa",team,21,10]]');
  assert.ok(run('!eventOptions().some(e=>["booster-chart","ad-budget","winning-momentum","losing-momentum"].includes(e.id))'));
  run('G.results[0]=[[team,"Iowa",10,21]]');
  assert.ok(run('eventOptions().some(e=>e.id==="losing-momentum")'));
  assert.match(run('eventChoiceLabel(["Meeting",{ap:-2,ad:8,nil:0.5}])'),/-2 AP.*NIL.*AD confidence \+8/);
});
