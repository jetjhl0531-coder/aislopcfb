// Offline dynasty balance experiment; never changes the browser game or its saves.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {fresh, game} = require('../tests/helpers.cjs');

const {BALANCED_BUDGET,balancedWeek} = require('./balance-policy.cjs');

function options(args) {
  const config = {team:'Ohio State', seasons:20, seed:987654321, output:null, headless:false, checkpoint:null};
  for(let i=0;i<args.length;i+=2) {
    const key=args[i].slice(2), value=args[i+1];
    if(!args[i].startsWith('--')||!Object.hasOwn(config,key)||value===undefined) throw Error('Unknown or missing argument: '+args[i]);
    if(key==='headless'&&!['true','false'].includes(value))throw Error('headless must be true or false');
    config[key]=['seasons','seed'].includes(key)?Number(value):key==='headless'?value==='true':value;
  }
  if(!Number.isInteger(config.seasons)||config.seasons<1||config.seasons>100)throw Error('Seasons must be between 1 and 100.');
  if(!Number.isInteger(config.seed)||config.seed<0||config.seed>0xffffffff)throw Error('Seed must be an unsigned 32-bit integer.');
  return config;
}

function data(run, expr) {return JSON.parse(run('JSON.stringify('+expr+')'));}

async function simulate(config, onSeason=()=>{}) {
  const budgets=BALANCED_BUDGET;
  const probe=await game({}, {seed:config.seed});
  if(!probe.run(`SCHOOLS.some(t=>t.n===${JSON.stringify(config.team)})`))throw Error('Unknown school: '+config.team);
  let g=await fresh(config.team,config.seed,{headless:!!config.headless}), results=[];
  for(let offset=0;offset<config.seasons;offset++){
    const {run,storage}=g, year=run('G.year');
    run(`var auditGame={games:0,ot:0,shutouts:0,blowouts:0,possessions:0,fumbles:0,lost:0,penalties:0},
      auditOriginalRecord=recordGame, auditOriginalAct=act,auditNIL={spend:0,payments:0};
      recordGame=function(game,managed){const box=auditOriginalRecord(game,managed);if(box){auditGame.games++;
        auditGame.ot+=Number(game.events.at(-1)[13]>4);
        auditGame.shutouts+=Number(game.scores.includes(0));auditGame.blowouts+=Number(Math.abs(game.scores[0]-game.scores[1])>=21);
        auditGame.possessions+=gamePossessions(game).reduce((a,b)=>a+b,0);
        for(const x of gameExtras(game)){auditGame.fumbles+=x.fumbles;auditGame.lost+=x.lost;auditGame.penalties+=x.penalties;}
      }return box;};
      act=function(i,type,batch){const nil=G.nil,out=auditOriginalAct(i,type,batch);if(type==='nil'&&G.nil<nil){auditNIL.spend+=nil-G.nil;auditNIL.payments++;}return out;};
      var auditOpeningPlayers=new Map(Object.values(G.rosters).flat().map(p=>[p.id,p.ovr]));
      var auditStaffOpening=Object.fromEntries(SCHOOLS.map(t=>[t.n,[headName(t),...STAFF_ROLES.map(r=>staffFor(t)[r]?.n||null)]]));`);
    const opening=data(run,`(()=>{
      const demand=nationalPositionDemand();
      return {prestige:prestige(school()), recruitment:recruitingStrength(school()), power:teamPower(school()),
        coach:G.coach, goal:goal(),powerBreakdown:teamPowerBreakdown(school()),
        leaguePower: SCHOOLS.map(t=>teamPower(t)).sort((a,b)=>a-b),
        leagueMeanRating:Object.values(G.rosters).flat().reduce((s,p)=>s+p.ovr,0)/(SCHOOLS.length*ROSTER_LIMIT),
        leagueWalkOns:Object.values(G.rosters).flat().filter(p=>p.walkOn).length,
        prospectCount:G.rec.length,classVacancies:nationalClassDemand(),
        nationalStars:Object.fromEntries(RECRUIT_TIERS.map(stars=>[stars,G.rec.filter(r=>r.stars===stars).length])),
        positions:POS.map(pos=>({position:pos,prospects:G.rec.filter(r=>r.pos===pos).length,vacancies:demand[pos]}))};
    })()`);
    run('autoBoard()');
    opening.managedNeeds=data(run,`POS.map(pos=>({position:pos,...positionNeeds()[pos],
      board:G.rec.filter(r=>r.t&&r.pos===pos&&!r.st&&!r.ni).length}))`);
    let recAP=0, managementAP=0, eventAP=0, regularWeeks=0;
    const eventAudit={total:0,types:{},ap:0,nilDelta:0};
    const outcomes={games:0,homeWins:0,underdogGames:0,upsets:0,strongUnderdogGames:0,strongUpsets:0,expectedManagedWins:0};
    for(let guard=0; !run('G.done')&&guard<25;guard++){
      let before=run('G.ap'), nilBefore=run('G.nil'), eventType=run('G.event?.id||null');
      if(eventType){eventAudit.total++;eventAudit.types[eventType]=(eventAudit.types[eventType]||0)+1;}
      run('if(G.event){const i=G.event.o.findIndex(([,e])=>eventAffordable(e));if(i<0)throw Error("No affordable event");choose(i)}');
      eventAP+=before-run('G.ap');
      if(eventType){eventAudit.ap+=before-run('G.ap');eventAudit.nilDelta+=run('G.nil')-nilBefore;}
      if(run('G.week<=12')){
        regularWeeks++;
        const spent=balancedWeek(run);
        managementAP+=spent.managementAP;
        recAP+=spent.recAP;
        assert.ok(run('G.ap>=0&&G.nil>=0&&boardCount()<=BOARD_LIMIT&&G.rec.filter(r=>r.of).length<=40'),`resource limit: ${year}`);
      }
      const isRegular=run('G.week<=12'), week=run('G.week');
      const forecast=isRegular?data(run,`G.leagueSchedule[G.week-1].map(([a,b])=>[a,b,winChance(schoolByName(a),schoolByName(b),HOME_FIELD_POINTS)])`):[];
      run('play()');
      if(isRegular){
        const games=data(run,`G.results[${week-1}]`), index=new Map(games.map(g=>[g[0]+'|'+g[1],g]));
        for(const [a,b,p] of forecast){
          const game=index.get(a+'|'+b);
          assert.ok(game,'missing forecast game');
          const homeWon=game[2]>game[3], underdog=p<.5?homeWon:!homeWon;
          outcomes.games++;outcomes.homeWins+=Number(homeWon);
          if(p!==.5){outcomes.underdogGames++;outcomes.upsets+=Number(underdog);}
          if(Math.min(p,1-p)<=.25){outcomes.strongUnderdogGames++;outcomes.strongUpsets+=Number(underdog);}
          if(a===config.team||b===config.team)outcomes.expectedManagedWins+=a===config.team?p:1-p;
        }
      }
    }
    assert.ok(run('G.done'),`season did not finish: ${year}`);
    assert.equal(regularWeeks,12);
    assert.ok(recAP<=12*budgets.recruiting&&managementAP<=12*budgets.management);
    assert.ok(run('G.results.flat().length===12*SCHOOLS.length/2&&G.postseason.length===23&&SCHOOLS.every(t=>G.rosters[t.n].length===ROSTER_LIMIT&&G.rosters[t.n].every(eligible))'));
    const row=data(run,`(()=>{
      const me=school().n, cl=classTable(true).find(r=>r.x.n===me), champ=G.bracket.champ;
      const games=G.results.flat(), winners=[...games,...G.postseason.map(p=>p.slice(1))];
      const teamStats=Object.values(G.rosters).flat(), my=G.players;
      return {year:G.year,team:me,wins:G.w,losses:G.l,regularWins:G.std[me][2],regularLosses:G.std[me][3],seed:G.bracket.me+1,
        champion:champ,championConference:CONF[champ],title:champ===me,conferenceWinner:G.champs[conf()]===me,
        signees:cl.n,classRank:cl.rank,fiveStars:cl.s5,fourStars:cl.s4,threeStars:cl.s3,twoStars:cl.s2,unranked:cl.s0,prestige:prestige(school()),recruitingStrength:recruitingStrength(school()),
        power:teamPower(school()),ad:G.ad,trust:G.trust,boosters:G.boost,nilRemaining:G.nil,missedGoal:G.missedGoals||0,fired:!!G.fired,
        scoutedProspects:G.rec.filter(r=>r.sc).length,
        scoutedSignees:G.rec.filter(r=>r.committedTo===me&&r.sc).length,
        signedUpside:Object.fromEntries([-1,0,1,2].map(g=>[g,G.rec.filter(r=>r.committedTo===me&&recruitGrowth(r)===g).length])),
        walkOns:my.filter(p=>p.walkOn).length,meanRosterRating:my.reduce((s,p)=>s+p.ovr,0)/my.length,
        leagueMeanRating:teamStats.reduce((s,p)=>s+p.ovr,0)/teamStats.length,
        leagueGames:winners.length,meanCombinedScore:winners.reduce((s,p)=>s+p[2]+p[3],0)/winners.length,
        leagueUndefeated:SCHOOLS.filter(t=>G.std[t.n][2]===12).length,
        leagueWalkOns:teamStats.filter(p=>p.walkOn).length,
        weeklyRecruiting:Array.from({length:12},(_,i)=>({week:i+1,
          cpu:G.rec.filter(r=>r.committedTo&&r.committedTo!==me&&r.commitPhase==='season'&&r.commitWeek===i+1).length,
          managed:G.rec.filter(r=>r.committedTo===me&&r.commitPhase==='season'&&r.commitWeek===i+1).length})),
        signingDayCommits:G.rec.filter(r=>r.committedTo&&r.commitPhase==='signing').length,
        nationalStars:RECRUIT_TIERS.map(stars=>({stars,generated:G.rec.filter(r=>r.stars===stars).length,signed:G.rec.filter(r=>r.stars===stars&&r.committedTo).length})),
        recruitingClasses:classTable(true).map(c=>({team:c.x.n,rank:c.rank,prestige:prestige(c.x),strength:recruitingStrength(c.x),signees:c.n,fiveStars:c.s5,fourStars:c.s4,threeStars:c.s3,twoStars:c.s2,unranked:c.s0,points:c.pts})),
        knownRosterStars:RECRUIT_TIERS.map(stars=>({stars,count:teamStats.filter(p=>p.stars===stars).length})),
        freshmenByStars:RECRUIT_TIERS.map(stars=>{
          const p=teamStats.filter(p=>p.stars===stars&&p.seasonsUsed===0);
          return {stars,count:p.length,avg:p.length?p.reduce((s,x)=>s+x.ovr,0)/p.length:0};
        }),
        startersByStars:RECRUIT_TIERS.map(stars=>{
          const p=SCHOOLS.flatMap(t=>POS.flatMap(pos=>starters(pos,G.rosters[t.n]))).filter(p=>p.stars===stars);
          return {stars,count:p.length,avg:p.length?p.reduce((s,x)=>s+x.ovr,0)/p.length:0,elite:p.filter(x=>x.ovr>=85).length};
        }),
        leagueStarterRatings: {avg:SCHOOLS.reduce((sum,t)=>sum+POS.flatMap(pos=>starters(pos,G.rosters[t.n])).reduce((s,p)=>s+p.ovr,0),0)/(SCHOOLS.length*POS.reduce((sum,pos)=>sum+N[pos],0))},
        unsignedProspects:G.rec.filter(r=>!r.committedTo).length,
        managedPositions:POS.map(pos=>({position:pos,target:ROSTER_SIZES[pos],count:my.filter(p=>p.pos===pos).length,
          scholarships:my.filter(p=>p.pos===pos&&!p.walkOn).length,
          signed:G.rec.filter(r=>r.committedTo===me&&r.pos===pos).length,walkOns:my.filter(p=>p.pos===pos&&p.walkOn).length})),
        portalOptions:G.portal.filter(x=>transferRoom(x)).length,
        leaguePositions:POS.map(pos=>{
          const counts=Object.values(G.rosters).map(roster=>roster.filter(p=>p.pos===pos).length),
            scholarships=Object.values(G.rosters).map(roster=>roster.filter(p=>p.pos===pos&&!p.walkOn).length), target=ROSTER_SIZES[pos];
          return {position:pos,target,walkOns:counts.reduce((s,n,i)=>s+n-scholarships[i],0),
            teamsBelowTwoDeepScholarships:scholarships.filter(n=>n<2*N[pos]).length,
            teamsWithNoScholarships:scholarships.filter(n=>!n).length,teamsAbove:counts.filter(n=>n>target).length,
            teamsBelow:counts.filter(n=>n<target).length,
            surplus:counts.reduce((s,n)=>s+Math.max(0,n-target),0),
            deficit:counts.reduce((s,n)=>s+Math.max(0,target-n),0)};
        })};
    })()`);
    assert.equal(run('G.players.filter(p=>p.seasonsUsed===0&&Number.isInteger(p.stars)).length'),row.signees);
    row.audit=data(run,`(()=>{
      const stats=Object.values(G.gameStats.teams),sum=k=>stats.reduce((n,r)=>n+r[GS[k]],0);
      const cohort=Object.values(G.rosters).flat().filter(p=>auditOpeningPlayers.has(p.id));
      const teams=SCHOOLS.map(t=>({team:t.n,p:prestige(t),r:recruitingStrength(t),w:G.std[t.n][2],playoff:G.bracket.seeds.includes(t.n),
        power:teamPower(t),roster:G.rosters[t.n].reduce((n,p)=>n+p.ovr,0)/ROSTER_LIMIT,
        staff:[headName(t),...STAFF_ROLES.map(r=>staffFor(t)[r]?.n||null)],
        ratings:[ratings(headName(t)).game,...STAFF_ROLES.map(r=>staffFor(t)[r]?.r??null)],
        changed:[headName(t),...STAFF_ROLES.map(r=>staffFor(t)[r]?.n||null)].map((n,i)=>n!==auditStaffOpening[t.n][i])}));
      const jobs=new Map();let duplicateJobs=0;
      for(const t of SCHOOLS)for(const name of [headName(t),...STAFF_ROLES.flatMap(r=>{const c=staffFor(t)[r];return c?[c.n,...(c.co||[])]:[]})]){
        if(jobs.has(name)&&jobs.get(name)!==t.n)duplicateJobs++;jobs.set(name,t.n);
      }
      return {game:auditGame,nil:auditNIL,stats:Object.fromEntries(GAME_STAT_KEYS.map(k=>[k,sum(k)])),teams,
        duplicateJobs,portalCandidates:G.portal.length,eligiblePortal:G.portal.filter(x=>transferRoom(x)).length,
        returningPlayers:cohort.length,returningGrowth:cohort.reduce((n,p)=>n+p.ovr-auditOpeningPlayers.get(p.id),0),
        elitePlayers:Object.values(G.rosters).flat().filter(p=>p.ovr>=90).length,
        ages:Array.from({length:5},(_,i)=>{const p=Object.values(G.rosters).flat().filter(p=>p.seasonsUsed===i);return {cohort:i,count:p.length,sum:p.reduce((n,x)=>n+x.ovr,0)}})};
    })()`);
    assert.equal(row.audit.game.games,row.leagueGames);
    Object.assign(row,{opening,recAP,managementAP,eventAP,eventAudit,outcomes,saveBytes:Buffer.byteLength(storage.warroom2)});
    results.push(row);
    onSeason(row);
    // Atomic per-season progress is for inspection, not resuming from a
    // partial season. Completed matrix cells can be resumed separately.
    if(config.checkpoint){
      const tmp=config.checkpoint+'.tmp';
      fs.writeFileSync(tmp,JSON.stringify({team:config.team,seed:config.seed,seasons:results},null,2)+'\n');
      fs.renameSync(tmp,config.checkpoint);
    }
    // Restore the exact season-end save, and explicitly keep the same school
    // in this experimental counterfactual if fired (record the firing above).
    g=await game({warroom2:storage.warroom2},{seed:(config.seed+year)>>>0,headless:!!config.headless});
    assert.equal(g.run('G?.year'),year);
    assert.equal(g.run('G?.done'),true);
    assert.equal(g.run('classFor(school().n).length'),row.signees);
    if(offset<config.seasons-1)g.run('next()');
  }
  return {strategy:'balanced',budgets,team:config.team,seed:config.seed,seasons:results};
}

function summarize(run) {
  const a=run.seasons, sum=k=>a.reduce((n,r)=>n+r[k],0), end=a.at(-1);
  const championships=Object.fromEntries([...new Set(a.map(r=>r.champion))].sort().map(t=>[t,a.filter(r=>r.champion===t).length]));
  return {team:run.team,strategy:run.strategy,seasons:a.length, wins:sum('wins'),losses:sum('losses'),regularWins:sum('regularWins'),
    playoffAppearances:a.filter(r=>r.seed>0).length,titles:a.filter(r=>r.title).length,conferenceFirsts:a.filter(r=>r.conferenceWinner).length,
    signees:sum('signees'),averageClassRank:sum('classRank')/a.length,fiveStars:sum('fiveStars'),fourStars:sum('fourStars'),
    firings:a.filter(r=>r.fired).length,endingPrestige:end.prestige,endingRecruiting:end.recruitingStrength,endingPower:end.power,
    averageRecruitingAP:sum('recAP')/(12*a.length),averageManagementAP:sum('managementAP')/(12*a.length),maxSaveBytes:Math.max(...a.map(r=>r.saveBytes)),
    averageLeagueWalkOns:sum('leagueWalkOns')/a.length,averageUnsignedProspects:sum('unsignedProspects')/a.length,
    championCounts:championships};
}

async function main(){
  if(process.argv.includes('--help')) {
    console.log('node scripts/balance-sim.cjs [--team "Ohio State"] [--seasons 20] [--seed 987654321] [--output report.json] [--headless true] [--checkpoint progress.json]');
    return;
  }
  const config=options(process.argv.slice(2));
  const result=await simulate(config,row=>console.error(`${config.team} balanced ${row.year}: ${row.wins}-${row.losses}, ${row.signees} signees (No. ${row.classRank}), champion ${row.champion}`));
  const runs=[{...result,summary:summarize(result)}];
  const json=JSON.stringify({method:{eventPolicy:'first affordable option',firingPolicy:'record dismissal, continue same school for controlled comparison',actionPolicy:'balanced (14 recruiting / 6 management); event AP counts toward management; regular-season only',reseed:'same starting seed, then seed+year on reload'},runs},null,2)+'\n';
  if(config.output)fs.writeFileSync(config.output,json);else process.stdout.write(json);
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={options,simulate,summarize};
