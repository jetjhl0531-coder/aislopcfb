// Repeatable diagnostic benchmark (not a timing assertion or a real-browser benchmark).
const {performance}=require('node:perf_hooks');
const {fresh}=require('../tests/helpers.cjs');
const {balancedWeek}=require('./balance-policy.cjs');
async function main(){
  const team=process.argv[2]||'Illinois', seed=Number(process.argv[3]||987654321);
  const {run,storage}=await fresh(team,seed);
  const measure=(fn,n=1)=>{
    fn();
    const samples=[];
    for(let i=0;i<n;i++){const t=performance.now();fn();samples.push(performance.now()-t);}
    samples.sort((a,b)=>a-b);return +samples[Math.floor(samples.length/2)].toFixed(2);
  };
  const timings={
    finalClassRankings:measure(()=>run('classTable(true)'),15),
    allSchoolPower:measure(()=>run('SCHOOLS.map(teamPower)'),15),
    fullSave:measure(()=>run('serializeSave(G)'),9),
    recruitingSave:measure(()=>run('save(true)'),9)
  };
  const weekly=[],start=performance.now();
  while(!run('G.done')){
    if(run('G.event'))run('choose(G.event.o.findIndex(([,e])=>G.nil+(e.nil||0)>=0&&G.ap+(e.ap||0)>=0))');
    if(run('G.week<=12'))balancedWeek(run);
    const week=run('G.week'), t=performance.now();run('play()');
    weekly.push({week,elapsedMs:+(performance.now()-t).toFixed(2),commits:run('G.rec.filter(r=>r.committedTo).length')});
    if(week===10)timings.lateSeasonPoll=measure(()=>run('rankedTeams()'),15);
  }
  timings.season=+(performance.now()-start).toFixed(2);
  console.log(JSON.stringify({team,seed,timings,weekly,saveBytes:Buffer.byteLength(storage.warroom2)},null,2));
}
main().catch(err=>{console.error(err);process.exitCode=1;});
