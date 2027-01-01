// Versioned, deterministic game timeline. Fast simulation and a future watch
// screen consume the same events, never independently roll player box scores.
// The existing power model selects the score first; this engine constructs the
// possessions that realize it. It is not yet an interactive play-calling model.
const GAME_ENGINE_VERSION = 1;
// Shared serialized event schema: older 24-drive replays still load unchanged.
// A half has 8–14 alternating possessions, giving 8–14 per team per game.
const MAX_HALF_POSSESSIONS=14, MAX_GAME_POSSESSIONS=MAX_HALF_POSSESSIONS*2;
function gamePossessions(game) {
  const counts=[0,0];
  for(let i=0;i<game.events.length;i++)
    if(!i||game.events[i][1]!==game.events[i-1][1])counts[game.events[i][2]]++;
  return counts;
}
const GAME_STAT_KEYS = ['games','points','allowed','attempts','completions','passYds','passTD','interceptions',
  'carries','rushYds','rushTD','catches','recYds','recTD','tackles','sacks','defInt','fieldGoals','punts','sackYds'];
const GS = Object.fromEntries(GAME_STAT_KEYS.map((k,i)=>[k,i]));
const emptyGameStats = ()=>GAME_STAT_KEYS.map(()=>0);
const newSeasonStats = year=>({version:GAME_ENGINE_VERSION,year,teams:{},players:{},games:{},last:null});
const footballScore = n=>n===4?3:n===5?6:n;
const gameKey = (phase,week,a,b)=>[phase,week,...[a,b].sort()].join('|');
function gameRandom(seed) {
  let s=2166136261;
  for(let i=0;i<seed.length;i++) s=Math.imul(s^seed.charCodeAt(i),16777619);
  return ()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296;
}
// Prefer conventional touchdowns + field goals, using missed PAT/two-point
// conversions only as needed. Each score is realizable by a football drive.
function scoringDrives(score) {
  let best=null,cost=Infinity;
  for(let a=0;a<=Math.floor(score/7);a++)
    for(let b=0;b<=Math.floor((score-a*7)/6);b++)
      for(let c=0;c<=Math.floor((score-a*7-b*6)/8);c++) {
        const rest=score-a*7-b*6-c*8;
        if(rest%3)continue;
        const f=rest/3, value=(b+c)*2.6+c*.15+f*.85+Math.max(0,f-3)*3;
        if(value<cost) {cost=value;best=[...Array(a).fill(7),...Array(b).fill(6),...Array(c).fill(8),...Array(f).fill(3)];}
      }
  if(!best)throw Error('Unrepresentable football score: '+score);
  return best;
}
// The roster is already ordered by the user's depth chart. Healthy players
// only; no replacement player statistics are invented if a unit is empty.
function gameUnits(roster) {
  const units=Object.fromEntries(POS.map(p=>[p,[]]));
  for(const p of roster||[]) if(eligible(p)&&!p.out)units[p.pos].push(p);
  return units;
}
function generateGame({year,phase,week,teams,scores,rosters}) {
  const random=gameRandom([GAME_ENGINE_VERSION,year,phase,week,...teams,...scores].join('|')),
    int=(a,b)=>a+Math.floor(random()*(b-a+1)),
    chance=p=>random()<p,
    units=rosters.map(gameUnits), events=[], participants={};
  const rating=(side,pos)=>units[side][pos][0]?.ovr||50;
  // A participant snapshot belongs to this game, not the mutable live roster.
  function player(side,pos) {
    const list=units[side][pos];
    if(!list.length)return null;
    const n=Math.min(list.length,N[pos]+(pos==='QB'?0:2));
    let total=0;const weights=[];
    for(let i=0;i<n;i++){total+=(i<N[pos]?2.6:.45)*Math.max(.5,list[i].ovr/75);weights.push(total);}
    const roll=random()*total,p=list[weights.findIndex(w=>w>roll)];
    participants[p.id] ||= [p.n,teams[side],p.pos];
    return p.id;
  }
  function defense(side,kind) {
    const r=random();
    return player(side,kind==='sack'?(r<.72?'DL':'LB'):kind==='interception'?(r<.82?'DB':'LB'):r<.25?'DL':r<.65?'LB':'DB');
  }
  // Sample pace independently for each half. The sum of two uniform draws
  // concentrates games near 11 possessions per team, with slower/faster tails.
  // The team receiving the opening kickoff kicks off the second half.
  const halfCounts=[0,1].map(()=>8+int(0,3)+int(0,3)),
    openingSide=int(0,1), possessions=[[],[]], order=[];
  halfCounts.forEach((count,half)=>{
    for(let i=0;i<count;i++){
      const side=(openingSide+half+i)%2;
      order.push({half,side});
      possessions[side].push(order.length-1);
    }
  });
  const plan=scores.map((score,side)=>{
    const list=scoringDrives(score),count=possessions[side].length;
    if(list.length>count)throw Error('Score requires more scoring drives than available possessions');
    while(list.length<count)list.push(0);
    for(let i=list.length-1;i>0;i--){const j=int(0,i);[list[i],list[j]]=[list[j],list[i]];}
    return list;
  });
  const next=[0,0];
  // Drives may cross quarter boundaries, but never halftime. The clock is
  // assigned after each half's plays are known, using variable play durations.
  // Each possession still begins at an abstracted kick/return field position.
  for(let drive=0;drive<order.length;drive++) {
    const {side}=order[drive], other=1-side,
      points=plan[side][next[side]++], fieldStart=int(20,35);
    let field=fieldStart, down=1, distance=10, plays=0;
    const target=points>=6?100:points===3?int(68,82):Math.min(65,field+int(0,29)),
      passQuality=(rating(side,'QB')+rating(side,'WR'))/2,
      coverage=(rating(other,'DB')+rating(other,'DL'))/2,
      rushQuality=rating(side,'RB')*.6+rating(side,'OL')*.4-rating(other,'DL');
    const emit=(type,yards=0,scored=0,p=null,r=null,d=null)=>{
      ++plays;
      events.push([0,drive,side,down,distance,field,type,yards,scored,p,r,d]);
      field+=yards;
      if(yards>=distance){down=1;distance=Math.min(10,100-field);}
      else {down++;distance-=yards;}
    };
    // Generate downs toward the planned outcome. A scoring drive avoids a
    // failed third down; a non-scoring drive can end on downs, a punt or INT.
    while(field<target&&plays<13&&down<=3) {
      const remaining=target-field,
        pass=chance(.53+Math.max(-.07,Math.min(.07,(passQuality-coverage)/170))),
        forced=points>0&&down===3,
        gain=Math.min(remaining,forced?Math.max(distance,int(5,16)):
          pass?int(3,20):Math.max(1,int(1,8)+Math.round(rushQuality/18)));
      if(!forced&&pass&&chance(.055)) {
        // Keep sack field position within bounds.
        emit('sack',-Math.min(field-1,int(3,9)),0,player(side,'QB'),null,defense(other,'sack'));
      } else if(!forced&&pass&&chance(Math.max(.12,Math.min(.42,.29-(passQuality-coverage)/110)))) {
        emit('incomplete',0,0,player(side,'QB'),player(side,'WR'));
      } else {
        const td=field+gain===100;
        emit(pass?'pass':'rush',gain,td?points:0,
          player(side,pass?'QB':'RB'),pass?player(side,'WR'):null,td?null:defense(other,'tackle'));
      }
      if(field===100)break;
    }
    if(field===100)continue;
    // If an unusually long scoring drive hit the play cap, close with a
    // legal explosive play rather than allow score/stat disagreement.
    if(points>=6) {
      const pass=chance(.6);
      emit(pass?'pass':'rush',100-field,points,player(side,pass?'QB':'RB'),pass?player(side,'WR'):null);
    } else if(points===3) {
      if(field<target)emit('pass',target-field,0,player(side,'QB'),player(side,'WR'),defense(other,'tackle'));
      emit('fg',0,3);
    } else {
      if(chance(.18))emit('interception',0,0,player(side,'QB'),null,defense(other,'interception'));
      else {
        // Stalled drives mix short completions, stuffed runs and incompletions
        // rather than always manufacturing three consecutive incompletions.
        while(down<4&&plays<16) {
          const gain=Math.max(0,Math.min(distance-1,int(0,4)));
          if(chance(.45))emit('rush',gain,0,player(side,'RB'),null,defense(other,'tackle'));
          else if(chance(.58))emit('pass',gain,0,player(side,'QB'),player(side,'WR'),defense(other,'tackle'));
          else emit('incomplete',0,0,player(side,'QB'),player(side,'WR'));
        }
        emit('punt');
      }
    }
  }
  // Running-clock plays usually consume more of the game clock than
  // incompletions, kicks and changes of possession. Fit those relative
  // durations into each regulation half without skipping/overlapping events.
  // This is a pace abstraction, not yet a true snap-by-snap clock scheduler.
  const split=events.findIndex(e=>e[1]>=halfCounts[0]);
  for(const [half,first,end] of [[0,0,split],[1,split,events.length]]) {
    const weights=[];
    let total=0;
    for(let i=first;i<end;i++){
      const type=events[i][6],weight=['pass','rush','sack'].includes(type)?int(22,40):
        type==='incomplete'?int(4,9):int(6,15);
      weights.push(weight);total+=weight;
    }
    let cumulative=0,previous=half*1800;
    for(let i=first;i<end;i++){
      cumulative+=weights[i-first];
      // Leave at least one second for each succeeding event, even in a
      // very fast game, and never exceed the current half's last second.
      const last=half*1800+1799-(end-1-i),
        elapsed=half*1800+Math.floor(1799*cumulative/total);
      events[i][0]=Math.min(last,Math.max(previous+1,elapsed));
      previous=events[i][0];
    }
  }
  return {version:GAME_ENGINE_VERSION,year,phase,week,teams,scores,participants,events};
}
// Pure reducer: chronological scoring and box scores share one source of truth.
function reduceGameEvents(game) {
  const teams=game.teams.map(()=>emptyGameStats()), players={};
  for(const id of Object.keys(game.participants)) {players[id]=emptyGameStats();players[id][GS.games]=1;}
  for(const t of teams)t[GS.games]=1;
  const add=(side,id,k,value=1)=>{teams[side][GS[k]]+=value;if(id)players[id][GS[k]]+=value;};
  for(const [, ,side,,, ,type,yards,points,p,r,d] of game.events) {
    const other=1-side;
    teams[side][GS.points]+=points;teams[other][GS.allowed]+=points;
    if(type==='pass'||type==='incomplete'||type==='interception')add(side,p,'attempts');
    if(type==='pass'){
      add(side,p,'completions');add(side,p,'passYds',yards);
      add(side,r,'catches');add(side,r,'recYds',yards);
      if(points){add(side,p,'passTD');add(side,r,'recTD');}
    }
    if(type==='rush'){add(side,p,'carries');add(side,p,'rushYds',yards);if(points)add(side,p,'rushTD');}
    if(type==='interception'){add(side,p,'interceptions');add(other,d,'defInt');}
    if(type==='sack'){add(other,d,'sacks');add(side,p,'sackYds',-yards);}
    if((type==='pass'||type==='rush')&&!points||type==='sack')add(other,d,'tackles');
    if(type==='fg')add(side,null,'fieldGoals');
    if(type==='punt')add(side,null,'punts');
  }
  return {teams,players};
}
function buildGame(phase,week,a,b,x,y) {
  const roster=n=>n===school().n?G.players:G.rosters[n];
  return generateGame({year:G.year,phase,week,teams:[a,b],scores:[x,y],rosters:[roster(a),roster(b)]});
}
function recordGame(game,managed=false) {
  const key=gameKey(game.phase,game.week,...game.teams);
  const stats=G.gameStats ||= newSeasonStats(G.year);
  if(Object.hasOwn(stats.games,key))return null;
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
  for(let i=0;i<index;i++)score[game.events[i][2]]+=game.events[i][8];
  const finished=index===game.events.length, elapsed=finished?3600:index?game.events[index-1][0]:0,
    quarter=Math.min(4,1+Math.floor(elapsed/900)),
    clock=finished?0:900-elapsed%900;
  return {index,score,quarter,clock,finished,next:game.events[index]||null};
}
// Optional so older saves remain valid; no retroactive statistics are invented.
function validSeasonStats(s,year) {
  const row=v=>Array.isArray(v)&&v.length===GAME_STAT_KEYS.length&&v.every(n=>isInt(n,0,1000000)),
    id=v=>typeof v==='string'&&/^player-[1-9][0-9]*$/.test(v),
    pair=v=>Array.isArray(v)&&v.length===2&&v.every(n=>isInt(n,0,200)),
    meta=v=>Array.isArray(v)&&v.length===3&&isText(v[0])&&isTeam(v[1])&&POS.includes(v[2]);
  if(!isRecord(s)||s.version!==GAME_ENGINE_VERSION||s.year!==year||
    !isRecord(s.teams)||!Object.entries(s.teams).every(([n,v])=>isTeam(n)&&row(v))||
    !isRecord(s.players)||Object.keys(s.players).length>SCHOOLS.length*ROSTER_LIMIT*2||
    !Object.entries(s.players).every(([k,v])=>id(k)&&Array.isArray(v)&&v.length===4&&meta(v.slice(0,3))&&row(v[3]))||
    !isRecord(s.games)||Object.keys(s.games).length>SCHOOLS.length*12/2+23||
    !Object.entries(s.games).every(([k,v])=>{const [phase,w,a,b,...rest]=k.split('|');
      return !rest.length&&['regular','playoff'].includes(phase)&&isInt(+w,1,phase==='regular'?12:5)&&isTeam(a)&&isTeam(b)&&a<b&&pair(v);}))return false;
  const g=s.last;
  if(g===null)return true;
  if(!isRecord(g)||g.version!==GAME_ENGINE_VERSION||g.year!==year||!['regular','playoff'].includes(g.phase)||
    !isInt(g.week,1,g.phase==='regular'?12:5)||!Array.isArray(g.teams)||g.teams.length!==2||
    !g.teams.every(isTeam)||g.teams[0]===g.teams[1]||!pair(g.scores)||!isRecord(g.participants)||
    !Object.entries(g.participants).every(([k,v])=>id(k)&&meta(v)&&g.teams.includes(v[1]))||
    !Array.isArray(g.events)||!g.events.length||g.events.length>MAX_GAME_POSSESSIONS*17)return false;
  const valid=g.events.every((e,i)=>Array.isArray(e)&&e.length===12&&isInt(e[0],0,3599)&&(!i||e[0]>g.events[i-1][0])&&
    isInt(e[1],0,MAX_GAME_POSSESSIONS-1)&&isInt(e[2],0,1)&&isInt(e[3],1,4)&&isInt(e[4],1,100)&&isInt(e[5],1,99)&&
    ['pass','rush','incomplete','sack','interception','fg','punt'].includes(e[6])&&isInt(e[7],-99,99)&&
    [0,3,6,7,8].includes(e[8])&&e.slice(9).every(p=>p===null||Object.hasOwn(g.participants,p)));
  return valid&&gameFrame(g,g.events.length).score.every((n,i)=>n===g.scores[i])&&Object.hasOwn(s.games,gameKey(g.phase,g.week,...g.teams));
}
