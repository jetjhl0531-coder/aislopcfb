// Resumable offline seven-school, five-seed dynasty experiment.
// Uses child processes with bounded parallelism; each cell has its own output.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {summarize}=require('./balance-sim.cjs');
const TEAMS=['Ohio State','Georgia','Illinois','Wisconsin','Boise State','James Madison','Kent State'];
const SEEDS=[987654321,246813579,123456789,314159265,271828182];
function options(args){
  const c={seasons:10,jobs:4,'output-dir':'balance-matrix-results'};
  for(let i=0;i<args.length;i+=2){
    const key=args[i].slice(2);
    if(!args[i].startsWith('--')||!Object.hasOwn(c,key)||args[i+1]===undefined)throw Error('Unknown argument: '+args[i]);
    c[key]=key==='output-dir'?args[i+1]:Number(args[i+1]);
  }
  if(!Number.isInteger(c.seasons)||c.seasons<1||c.seasons>100||!Number.isInteger(c.jobs)||c.jobs<1||c.jobs>12)throw Error('Invalid seasons or jobs.');
  return c;
}
function fingerprint(){
  const h=crypto.createHash('sha256');
  const root=path.resolve(__dirname,'..');
  function add(dir){for(const f of fs.readdirSync(dir).sort()){const p=path.join(dir,f);if(fs.statSync(p).isDirectory())add(p);else{h.update(path.relative(root,p));h.update(fs.readFileSync(p));}}}
  for(const dir of ['js','data','scripts'])add(path.join(root,dir));
  h.update(fs.readFileSync(path.join(root,'tests/helpers.cjs')));
  h.update(fs.readFileSync(path.join(root,'index.html')));
  return h.digest('hex');
}
function readComplete(file,team,seed,seasons){
  if(!fs.existsSync(file))return null;
  const run=JSON.parse(fs.readFileSync(file,'utf8')).runs?.[0];
  if(run?.team!==team||run.seed!==seed||run.seasons?.length!==seasons)throw Error('Invalid completed run: '+file);
  return run;
}
function atomic(file,payload){fs.writeFileSync(file+'.tmp',JSON.stringify(payload,null,2)+'\n');fs.renameSync(file+'.tmp',file);}
function summary(runs,planned,completed){
  const s=runs.flatMap(r=>r.seasons),sum=key=>s.reduce((n,r)=>n+r[key],0);
  const outcomes=key=>s.reduce((n,r)=>n+(r.outcomes?.[key]||0),0);
  const championCounts={};for(const r of s)championCounts[r.champion]=(championCounts[r.champion]||0)+1;
  return {plannedSeasons:planned,completedRuns:completed,seasons:s.length,games:sum('leagueGames'),
    averageClassRank:s.length?sum('classRank')/s.length:0,averageSignees:s.length?sum('signees')/s.length:0,
    managedFiveStars:sum('fiveStars'),managedFourStars:sum('fourStars'),managedTitles:s.filter(r=>r.title).length,
    managedPlayoffs:s.filter(r=>r.seed>0).length,firings:s.filter(r=>r.fired).length,championCounts,
    regularGames:outcomes('games'),homeWins:outcomes('homeWins'),underdogGames:outcomes('underdogGames'),upsets:outcomes('upsets'),
    strongUnderdogGames:outcomes('strongUnderdogGames'),strongUpsets:outcomes('strongUpsets'),
    runs:runs.map(r=>({...summarize(r),seed:r.seed}))};
}
async function main(){
  const c=options(process.argv.slice(2)),out=path.resolve(c['output-dir']);fs.mkdirSync(out,{recursive:true});
  const cells=SEEDS.flatMap(seed=>TEAMS.map(team=>({team,seed,id:team.toLowerCase().replaceAll(' ','-')+'-'+seed})));
  const manifest={teams:TEAMS,seeds:SEEDS,seasons:c.seasons,headless:true,fingerprint:fingerprint()};
  const mf=path.join(out,'manifest.json');
  if(fs.existsSync(mf)&&JSON.stringify(JSON.parse(fs.readFileSync(mf)))!==JSON.stringify(manifest))throw Error('Output directory belongs to a different code/config; use a fresh directory.');
  if(!fs.existsSync(mf))atomic(mf,manifest);
  const done=[], pending=[];
  for(const cell of cells){const file=path.join(out,cell.id+'.json'),r=readComplete(file,cell.team,cell.seed,c.seasons);if(r)done.push(r);else pending.push(cell);}
  const report=()=>atomic(path.join(out,'summary.json'),summary(done,cells.length*c.seasons,done.length));
  report();
  let cursor=0,failed=0;
  async function worker(){
    while(cursor<pending.length){
      const {team,seed,id}=pending[cursor++],file=path.join(out,id+'.json'),log=fs.openSync(path.join(out,id+'.log'),'w');
      const code=await new Promise(resolve=>{
        const child=spawn(process.execPath,[path.join(__dirname,'balance-sim.cjs'),'--team',team,'--seed',String(seed),'--seasons',String(c.seasons),'--headless','true','--output',file+'.tmp','--checkpoint',path.join(out,id+'.progress.json')],{stdio:['ignore','ignore',log]});
        child.on('error',()=>resolve(1));child.on('exit',n=>resolve(n??1));
      });
      fs.closeSync(log);
      if(code!==0){failed++;console.error('FAILED',id);continue;}
      const run=readComplete(file+'.tmp',team,seed,c.seasons);fs.renameSync(file+'.tmp',file);
      done.push(run);report();console.error('Completed',done.length+'/'+cells.length,id);
    }
  }
  await Promise.all(Array.from({length:c.jobs},worker));
  report();if(failed)process.exitCode=1;
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={options,summary,TEAMS,SEEDS};
