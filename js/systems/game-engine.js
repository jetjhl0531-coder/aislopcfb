// Version 2: all outcomes come from a single deterministic play-by-play
// simulation. Version-1 replays and aggregate stats remain readable.
const GAME_ENGINE_VERSION=2;
const MAX_GAME_EVENTS=1200;
const GAME_STAT_KEYS=['games','points','allowed','attempts','completions','passYds','passTD','interceptions',
  'carries','rushYds','rushTD','catches','recYds','recTD','tackles','sacks','defInt','fieldGoals','punts','sackYds'];
const GS=Object.fromEntries(GAME_STAT_KEYS.map((k,i)=>[k,i]));
const emptyGameStats=()=>GAME_STAT_KEYS.map(()=>0);
const newSeasonStats=year=>({version:GAME_ENGINE_VERSION,year,teams:{},players:{},games:{},last:null});
const gameKey=(phase,week,a,b)=>[phase,week,...[a,b].sort()].join('|');
const gameClamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function gameRandom(seed) {
  let s=2166136261;
  for(let i=0;i<seed.length;i++)s=Math.imul(s^seed.charCodeAt(i),16777619);
  return ()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296;
}
function gameUnits(roster) {
  const units=Object.fromEntries(POS.map(p=>[p,[]]));
  for(const p of roster||[])if(eligible(p)&&!p.out)units[p.pos].push(p);
  return units;
}
function gamePossessions(game){
  const counts=[0,0];
  for(let i=0;i<game.events.length;i++)if(!i||game.events[i][1]!==game.events[i-1][1])counts[game.events[i][2]]++;
  return counts;
}
// An event records the pre-play situation, actual yardage, scoring delta,
// participant IDs, ensuing opponent-side field position (or null), and period.
// For a safety, the two-point delta belongs to the defense.
const scoringSide=e=>e[8]===2&&['rush','pass','sack','kneel'].includes(e[6])?1-e[2]:e[2];
function generateGame({year,phase,week,teams,rosters,powers,homeEdge=0,salt=0}) {
  const random=gameRandom([2,year,phase,week,...teams,salt].join('|')),
    int=(a,b)=>a+Math.floor(random()*(b-a+1)),chance=p=>random()<p,
    units=rosters.map(gameUnits),events=[],participants={},scores=[0,0];
  const rating=(side,pos)=>units[side][pos][0]?.ovr||50;
  const pools=units.map(u=>Object.fromEntries(POS.map(pos=>{
    const list=u[pos].slice(0,N[pos]+(pos==='QB'?0:2));let total=0;
    return [pos,{list,weights:list.map((p,i)=>total+=(i<N[pos]?2.6:.45)*Math.max(.5,p.ovr/75)),total}];
  })));
  function player(side,pos){
    const {list,weights,total}=pools[side][pos];
    if(!list.length)return null;
    const roll=random()*total;let i=0;while(weights[i]<=roll)i++;
    const p=list[i];participants[p.id]||=[p.n,teams[side],p.pos];return p.id;
  }
  function defense(side,kind){
    const r=random();
    return player(side,kind==='sack'?(r<.72?'DL':'LB'):kind==='interception'?(r<.82?'DB':'LB'):r<.25?'DL':r<.65?'LB':'DB');
  }
  // Ratings and a modest independent game-form term influence each play.
  // Calibrate against the established logistic preview rather than roll a winner.
  const edge=(powers[0]-powers[1]+homeEdge)*.40;
  const form=()=> (random()+random()+random()+random()-2)*5;
  const quality=[edge+form(),-edge+form()];
  const passSkill=quality.map((q,s)=>q+.12*((rating(s,'QB')+rating(s,'WR'))/2-(rating(1-s,'DB')+rating(1-s,'DL'))/2));
  const rushSkill=quality.map((q,s)=>q+.12*(rating(s,'RB')*.6+rating(s,'OL')*.4-rating(1-s,'DL')));
  // Game-level tempo affects time between snaps, not a fixed possession count.
  const tempo=int(-3,3);
  let side=int(0,1),opening=side,field=25,down=1,distance=10,drive=0,elapsed=0,period=1,running=false,
    halfEnd=1800,timeouts=[3,3],ot=false;
  function emit(type,yards=0,points=0,p=null,r=null,d=null,next=null){
    const e=[elapsed,drive,side,down,distance,field,type,yards,points,p,r,d,next,period];
    events.push(e);scores[scoringSide(e)]+=points;return e;
  }
  function startPossession(s,at){side=s;field=gameClamp(at,1,99);down=1;distance=Math.min(10,100-field);running=false;drive++;}
  function transfer(e,at){
    if(ot)return true;
    e[12]=gameClamp(at,1,99);
    startPossession(1-side,e[12]);return true;
  }
  function playClock(){
    if(ot){elapsed++;return true;}
    const left=halfEnd-elapsed,margin=scores[side]-scores[1-side],
      hurry=left<150&&margin<0,drain=halfEnd===3600&&left<180&&margin>0,
      wait=running?Math.max(0,hurry?int(6,13):drain?int(28,36):int(25,36)+tempo):0;
    if(wait>=left){elapsed=halfEnd;return false;}
    const start=elapsed+wait;
    period=Math.min(4,Math.floor(start/900)+1);
    // A snap before the end of the half can finish as time expires.
    elapsed=Math.min(halfEnd,start+int(4,8));return true;
  }
  function offensePlay(){
    const other=1-side,margin=scores[side]-scores[other],left=halfEnd-elapsed,
      hurry=!ot&&left<130&&margin<0,drain=!ot&&halfEnd===3600&&left<170&&margin>0;
    if(!playClock())return true;
    // No score on a kneel; opponent timeouts are available before running out clock.
    if(!ot&&halfEnd===3600&&margin>0&&left<=Math.max(0,4-down)*36&&timeouts[other]===0&&field>2){
      const e=emit('kneel',-1,0,player(side,'QB'));field--;down++;distance++;
      running=true;if(down===5)return transfer(e,100-field);return false;
    }
    const go=down===4&&(ot?field<65||distance<=2:
      (halfEnd===3600&&left<240&&margin<0&&(margin< -3||field<60))||
      (field>=49&&distance<=2&&chance(.48)));
    const kick=down===4&&!go&&field>=59 ||
      !ot&&left<=12&&field>=60&&(halfEnd===1800||margin<=0&&margin>=-3);
    if(kick){
      const yards=117-field,prob=gameClamp(.96-(Math.max(0,yards-28)*.014)-Math.max(0,yards-43)*.019,.2,.98),
        made=chance(prob),e=emit(made?'fg':'missFG',0,made?3:0);
      return transfer(e,made?25:Math.max(20,100-field));
    }
    if(down===4&&!go){
      if(ot){emit('downs');return true;}
      const net=int(32,49),land=field+net,e=emit('punt',0);
      return transfer(e,land>=100?20:100-land);
    }
    const pass=chance(gameClamp(.41+(distance>=8?.135:distance<=2?-.17:0)+(hurry?.20:drain?-.20:0),.12,.88));
    let type,p,r=null,d=null,gain=0;
    if(pass){
      p=player(side,'QB');const q=passSkill[side],roll=random();
      const sack=gameClamp(.060-q*.0018,.025,.115),interception=gameClamp(.024-q*.0011,.008,.060);
      if(roll<sack){type='sack';gain=-int(3,10);d=defense(other,'sack');}
      else if(roll<sack+interception){
        const e=emit('interception',0,0,p,null,defense(other,'interception'));
        const landing=gameClamp(field+int(3,30)-int(0,14),1,100);
        return transfer(e,landing===100?20:100-landing);
      }else{
        const complete=gameClamp(.659+q*.005-distance*.002,.43,.82);
        r=player(side,'WR');
        if(chance(complete)){
          type='pass';const deep=random();
          gain=(deep<.55?int(2,11):deep<.90?int(12,24):int(25,57))+Math.round(q*.09);
          gain=Math.max(0,gain);d=defense(other,'tackle');
        }else type='incomplete';
      }
    }else{
      type='rush';p=player(side,chance(.10)?'QB':'RB');
      const roll=random(),q=rushSkill[side];
      gain=(roll<.20?int(-3,1):roll<.75?int(2,6):roll<.94?int(7,14):int(14,35))+Math.round(q*.09);
      d=defense(other,'tackle');
    }
    gain=gameClamp(gain,-field,100-field);
    const touchdown=field+gain===100,safety=field+gain===0;
    let points=0;
    if(touchdown){
      // PAT/2pt remains a bundled scoring delta. Second OT requires two.
      const two=ot&&period===6||!ot&&halfEnd===3600&&left<300&&(margin===-8||margin===-5);
      points=6+(two?(chance(.47)?2:0):(chance(.965)?1:0));d=null;
    }else if(safety)points=2;
    const e=emit(type,gain,points,p,r,d);
    if(touchdown||safety)return transfer(e,touchdown?25:35);
    field+=gain;
    if(gain>=distance){down=1;distance=Math.min(10,100-field);}
    else{down++;distance-=gain;}
    if(down===5)return transfer(e,100-field);
    running=type!=='incomplete';
    // Simplified late-half clock stoppages and defensive timeouts.
    if(!ot&&halfEnd-elapsed<=120&&gain>=e[4])running=false;
    if(!ot&&halfEnd===3600&&halfEnd-elapsed<=120&&scores[side]>scores[other]&&running&&timeouts[other]>0){
      timeouts[other]--;running=false;
    }
    return false;
  }
  for(let half=0;half<2;half++){
    if(half){halfEnd=3600;elapsed=1800;period=3;timeouts=[3,3];startPossession(1-opening,25);}
    while(elapsed<halfEnd)offensePlay();
  }
  // Equal-possession college overtime: first two rounds from the opponent 25;
  // round two requires a two-point try. Later rounds alternate two-point tries.
  // OT has no running game clock; elapsed is a monotonically increasing replay index.
  for(let round=1;scores[0]===scores[1];round++){
    if(round>100)throw Error('Overtime exceeded replay safety bound');
    ot=true;period=4+round;const first=(opening+round)%2;
    for(const s of [first,1-first]){
      startPossession(s,round<=2?75:97);
      if(round<=2){while(!offensePlay()){}}
      else{elapsed++;emit('twoPoint',0,chance(gameClamp(.47+quality[s]*.01,.3,.65))?2:0);}
    }
  }
  return {version:2,year,phase,week,teams,scores,participants,events};
}
// Pure reducer: chronological scoring and box scores share one source of truth.
function reduceGameEvents(game) {
  const teams=game.teams.map(()=>emptyGameStats()), players={};
  for(const id of Object.keys(game.participants)) {players[id]=emptyGameStats();players[id][GS.games]=1;}
  for(const t of teams)t[GS.games]=1;
  const add=(side,id,k,value=1)=>{teams[side][GS[k]]+=value;if(id)players[id][GS[k]]+=value;};
  for(const [, ,side,,, ,type,yards,points,p,r,d] of game.events) {
    const other=1-side;
    const scoring=points===2&&["rush","pass","sack","kneel"].includes(type)?other:side;
    teams[scoring][GS.points]+=points;teams[1-scoring][GS.allowed]+=points;
    if(type==='pass'||type==='incomplete'||type==='interception')add(side,p,'attempts');
    if(type==='pass'){
      add(side,p,'completions');add(side,p,'passYds',yards);
      add(side,r,'catches');add(side,r,'recYds',yards);
      if(points>=6){add(side,p,'passTD');add(side,r,'recTD');}
    }
    if(type==='rush'||type==='kneel'){add(side,p,'carries');add(side,p,'rushYds',yards);if(points>=6)add(side,p,'rushTD');}
    if(type==='interception'){add(side,p,'interceptions');add(other,d,'defInt');}
    if(type==='sack'){add(other,d,'sacks');add(side,p,'sackYds',-yards);}
    if((type==='pass'||type==='rush')&&points<6||type==='sack')add(other,d,'tackles');
    if(type==='fg')add(side,null,'fieldGoals');
    if(type==='punt')add(side,null,'punts');
  }
  return {teams,players};
}
function buildGame(phase,week,a,b,homeEdge=0,powers=null,salt=G.gameSeed??0) {
  const roster=n=>n===school().n?G.players:G.rosters[n];
  return generateGame({year:G.year,phase,week,teams:[a,b],rosters:[roster(a),roster(b)],
    powers:powers||[teamPower(schoolByName(a)),teamPower(schoolByName(b))],homeEdge,salt});
}
function recordGame(game,managed=false) {
  const key=gameKey(game.phase,game.week,...game.teams);
  const stats=G.gameStats ||= newSeasonStats(G.year);
  if(Object.hasOwn(stats.games,key))return null;
  stats.version=GAME_ENGINE_VERSION;
  const box=reduceGameEvents(game), accumulate=(row,values)=>values.forEach((v,i)=>row[i]+=v);
  for(let i=0;i<2;i++)accumulate(stats.teams[game.teams[i]] ||= emptyGameStats(),box.teams[i]);
  for(const [id,values] of Object.entries(box.players)){
    const row=stats.players[id] ||= [...game.participants[id],emptyGameStats()];
    accumulate(row[3],values);
  }
  stats.games[key]=game.teams[0]<game.teams[1]?game.scores:[game.scores[1],game.scores[0]];
  if(managed)stats.last=game;
  return box;
}

// Replay adapter: frame zero is kickoff; frame N has consumed N events.
// The clock and score are derived from the existing timeline, not from RNG.
function gameFrame(game,count=0) {
  const index=Math.max(0,Math.min(game.events.length,Math.trunc(count)||0)),score=[0,0];
  for(let i=0;i<index;i++)score[scoringSide(game.events[i])]+=game.events[i][8];
  const finished=index===game.events.length, last=index?game.events[index-1]:null,
    elapsed=last?.[0]||0,quarter=last?.[13]||Math.min(4,1+Math.floor(elapsed/900)),
    clock=quarter>4?null:finished?0:Math.max(0,quarter*900-elapsed);
  return {index,score,quarter,clock,finished,next:game.events[index]||null};
}
// Optional so older saves remain valid; no retroactive statistics are invented.
function validSeasonStats(s,year) {
  const row=v=>Array.isArray(v)&&v.length===GAME_STAT_KEYS.length&&v.every((n,i)=>isInt(n,[GS.rushYds,GS.passYds,GS.recYds].includes(i)?-1000000:0,1000000)),
    id=v=>typeof v==='string'&&/^player-[1-9][0-9]*$/.test(v),
    pair=v=>Array.isArray(v)&&v.length===2&&v.every(n=>isInt(n,0,200)),
    meta=v=>Array.isArray(v)&&v.length===3&&isText(v[0])&&isTeam(v[1])&&POS.includes(v[2]);
  if(!isRecord(s)||![1,GAME_ENGINE_VERSION].includes(s.version)||s.year!==year||
    !isRecord(s.teams)||!Object.entries(s.teams).every(([n,v])=>isTeam(n)&&row(v))||
    !isRecord(s.players)||Object.keys(s.players).length>SCHOOLS.length*ROSTER_LIMIT*2||
    !Object.entries(s.players).every(([k,v])=>id(k)&&Array.isArray(v)&&v.length===4&&meta(v.slice(0,3))&&row(v[3]))||
    !isRecord(s.games)||Object.keys(s.games).length>SCHOOLS.length*12/2+23||
    !Object.entries(s.games).every(([k,v])=>{const [phase,w,a,b,...rest]=k.split('|');
      return !rest.length&&['regular','playoff'].includes(phase)&&isInt(+w,1,phase==='regular'?12:5)&&isTeam(a)&&isTeam(b)&&a<b&&pair(v);}))return false;
  const g=s.last;
  if(g===null)return true;
  if(!isRecord(g)||![1,GAME_ENGINE_VERSION].includes(g.version)||g.year!==year||!['regular','playoff'].includes(g.phase)||
    !isInt(g.week,1,g.phase==='regular'?12:5)||!Array.isArray(g.teams)||g.teams.length!==2||
    !g.teams.every(isTeam)||g.teams[0]===g.teams[1]||!pair(g.scores)||!isRecord(g.participants)||
    !Object.entries(g.participants).every(([k,v])=>id(k)&&meta(v)&&g.teams.includes(v[1]))||
    !Array.isArray(g.events)||!g.events.length||g.events.length>MAX_GAME_EVENTS)return false;
  const legacy=g.version===1;
  const valid=g.events.every((e,i)=>Array.isArray(e)&&e.length===(legacy?12:14)&&isInt(e[0],0,legacy?3599:5000)&&(!i||e[0]>g.events[i-1][0])&&
    isInt(e[1],0,legacy?27:MAX_GAME_EVENTS)&&isInt(e[2],0,1)&&isInt(e[3],1,4)&&isInt(e[4],1,100)&&isInt(e[5],1,99)&&
    ['pass','rush','incomplete','sack','interception','fg','punt',...legacy?[]:['missFG','kneel','downs','twoPoint']].includes(e[6])&&isInt(e[7],-99,99)&&
    (legacy?[0,3,6,7,8]:[0,2,3,6,7,8]).includes(e[8])&&e.slice(9,12).every(p=>p===null||Object.hasOwn(g.participants,p))&&
    (legacy||(e[12]===null||isInt(e[12],1,99))&&isInt(e[13],1,104)));
  return valid&&gameFrame(g,g.events.length).score.every((n,i)=>n===g.scores[i])&&Object.hasOwn(s.games,gameKey(g.phase,g.week,...g.teams));
}
