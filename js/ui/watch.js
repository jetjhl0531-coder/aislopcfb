// Playback is a transient UI session: one prepared match, no dynasty changes
// until Continue dynasty. Reloading returns to the pregame save.
let watchState=null,watchTimer=null,watchGeneration=0;
function watchStopTimer(){
  watchGeneration++;
  if(typeof clearTimeout==='function'&&watchTimer!==null)clearTimeout(watchTimer);
  watchTimer=null;
}
function watchStart(){
  if(!G||G.done||G.event||simMode||watchState||!ensurePlayableRoster())return;
  const match=prepareManagedGame();
  if(!match)return;
  watchState={match,origin:G,index:0,paused:true,speed:2};
  render();scrollTo(0,0);
}
function watchSchedule(){
  watchStopTimer();
  const w=watchState;
  if(!w||w.paused||w.index>=w.match.game.events.length)return;
  const token=watchGeneration;
  watchTimer=setTimeout(()=>{
    if(watchState!==w||token!==watchGeneration)return;
    watchTimer=null;watchAdvance(false);
  },Math.max(75,850/w.speed));
}
function watchAdvance(manual=true){
  const w=watchState;if(!w)return;
  if(manual){w.paused=true;watchStopTimer();}
  w.index=Math.min(w.index+1,w.match.game.events.length);
  if(w.index===w.match.game.events.length)w.paused=true;
  render();watchSchedule();
}
function watchToggle(){
  if(!watchState||watchState.index>=watchState.match.game.events.length)return;
  watchState.paused=!watchState.paused;render();watchSchedule();
}
function watchSpeed(value){
  if(!watchState||![1,2,4,8].includes(+value))return;
  watchState.speed=+value;render();watchSchedule();
}
function watchSkip(){
  if(!watchState)return;
  watchStopTimer();watchState.index=watchState.match.game.events.length;watchState.paused=true;render();
}
function watchLeave(){
  watchStopTimer();watchState=null;render();
}
function watchCommit(){
  const w=watchState;
  if(!w||w.index!==w.match.game.events.length||w.origin!==G||G.done||G.event)return;
  watchStopTimer();watchState=null;play(w.match);
}
const watchEscape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const watchTime=seconds=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
const watchPeriod=p=>p<=4?'Q'+p:'OT '+(p-4);
const watchSpot=(game,s,field)=>field===50?'50':game.teams[field<50?s:1-s]+' '+Math.min(field,100-field);
function watchDescribe(game,e){
  const [,,s,down,dist,field,type,yards,points,p,r,d,next,period,m={}]=e,
    name=id=>watchEscape(game.participants[id]?.[0]||'Unattributed player'),
    team=watchEscape(game.teams[s]),other=watchEscape(game.teams[1-s]);
  let text=type==='kickoff'?(m.kickReturnYds?team+' returns the kickoff '+m.kickReturnYds+' yards.':team+' starts after a touchback.'):
    type==='penalty'?watchEscape(game.teams[m.penaltySide])+' — '+m.penalty+' ('+Math.abs(yards)+' yd).'+(m.autoFirst?' Automatic first down.':''):
    type==='pass'?name(p)+' completes to '+name(r)+' for '+yards+' yd.':
    type==='incomplete'?name(p)+(m.spike?' spikes the ball.':' throws incomplete.'):
    type==='rush'?name(p)+' rushes for '+yards+' yd.':
    type==='sack'?name(d)+' sacks '+name(p)+' for '+Math.abs(yards)+' yd lost.':
    type==='interception'?name(d)+' intercepts '+name(p)+'; '+(m.returnYds||0)+' yd return.':
    type==='punt'?team+' punts'+(m.puntYds?' '+m.puntYds+' yd':'')+'. '+(m.returnYds?other+' returns '+m.returnYds+' yd.':''):
    type==='fg'?team+' makes a '+(117-field)+'-yard field goal.':
    type==='missFG'?team+' misses a '+(117-field)+'-yard field goal.':
    type==='kneel'?name(p)+' kneels.':
    type==='twoPoint'?team+(points?' converts':' fails')+' the two-point try.':team+' turns it over on downs.';
  if(m.fumble)text+=' Fumble — '+(m.lost?other+' recovers'+(m.returnYds?' and returns '+m.returnYds+' yd':'')+'.':'offense recovers.');
  if(m.defTD)text+=' Defensive touchdown for '+other+'!'+(points===7?' PAT good.':'');
  else if(points>=6)text+=' Touchdown!'+(points===7?' PAT good.':points===8?' Two-point conversion good.':' Conversion failed.');
  else if(points===2&&type!=='twoPoint')text+=' Safety!';
  if(m.outOfBounds)text+=' Out of bounds; clock stopped.';
  if(m.timeout!==undefined)text+=' Timeout '+watchEscape(game.teams[m.timeout])+'.';
  if(m.kickoff)text+=' '+(m.kickReturnYds?'Kickoff returned '+m.kickReturnYds+' yd.':'Kickoff touchback.');
  if(next!==null)text+=' Next ball: '+watchEscape(watchSpot(game,m.defTD?s:1-s,next))+'.';
  return text;
}
// Geometry comes entirely from already-consumed timeline events. A fresh
// first down, scoring play or change of possession clears the previous set.
function watchSeries(game,frame){
  const next=frame.next;
  if(!next||next[6]==='kickoff'||next[6]==='twoPoint')return [];
  let series=[];
  for(let i=0;i<frame.index;i++){
    const e=game.events[i],m=e[14]||{};
    if(e[1]!==next[1]||e[2]!==next[2])continue;
    if(e[6]==='kickoff'){series=[];continue;}
    if(e[12]!==null||e[8]||m.lost||m.autoFirst||e[7]>=e[4]&&['rush','pass','penalty'].includes(e[6])){series=[];continue;}
    if(!['rush','pass','incomplete','sack','kneel','penalty'].includes(e[6]))continue;
    const from=e[2]===0?e[5]:100-e[5],to=gameClamp(from+(e[2]===0?1:-1)*e[7],0,100);
    series.push({from,to,down:e[3],yards:e[7],penalty:e[6]==='penalty',side:e[2]});
  }
  return series.slice(-5);
}
const watchFieldPct=spot=>8.333+spot*.83333;
function watchSeriesLines(game,frame){
  const series=watchSeries(game,frame);
  return series.map((p,i)=>{
    const left=watchFieldPct(Math.min(p.from,p.to)),width=Math.max(.8,Math.abs(p.to-p.from)*.83333),
      label=(p.penalty?'Penalty':p.down+(p.down===1?'st':p.down===2?'nd':p.down===3?'rd':'th'))+' '+(p.yards>0?'+':'')+p.yards+' yd';
    return '<span class="watch-play-line '+(p.penalty?'penalty':p.yards>0?'gain':p.yards<0?'loss':'zero')+(p.to>=p.from?' forward':' reverse')+'" style="left:'+left+'%;width:'+width+'%;top:'+(30+i*(55/Math.max(1,series.length)))+'%" aria-label="'+label+'"><span>'+label+'</span></span>';
  }).join('');
}
function watchField(game,frame){
  const e=frame.next;
  const spot=e?(e[2]===0?e[5]:100-e[5]):50,target=e?gameClamp(spot+(e[2]===0?1:-1)*e[4],0,100):50,
    left=8.333+spot*.83333,line=8.333+target*.83333;
  return '<div class="watch-field" role="img" aria-label="'+(e?watchEscape(game.teams[e[2]]+' ball at '+watchSpot(game,e[2],e[5])):'Game over')+(watchSeries(game,frame).length?' · '+watchSeries(game,frame).map(p=>(p.penalty?'penalty':'down '+p.down)+', '+p.yards+' yards').join('; '):'')+'">'+
    game.teams.map((t,i)=>'<span class="watch-end end-'+i+'" style="'+paint(schoolByName(t))+'">'+watchEscape(t)+'</span>').join('')+
    Array.from({length:9},(_,i)=>'<span class="watch-yard" style="left:'+(8.333+(i+1)*8.3333)+'%">'+Math.min(i+1,9-i)*10+'</span>').join('')+
    watchSeriesLines(game,frame)+(e?'<span class="watch-first" style="left:'+line+'%"></span><span class="watch-ball" style="left:'+left+'%"><span>'+(e[2]===0?'▶':'◀')+'</span></span>':'')+'</div>';
}
function watchPage(){
  const w=watchState,g=w.match.game,f=gameFrame(g,w.index),last=g.events[w.index-1],next=f.next,finished=f.finished;
  const slice=g.events.slice(0,w.index),partial={...g,events:slice,participants:Object.fromEntries([...new Set(slice.flatMap(e=>e.slice(9,12)).filter(Boolean))].map(id=>[id,g.participants[id]]))},
    box=reduceGameEvents(partial),extras=gameExtras(partial),poss=gamePossessions(partial);
  const scores=g.teams.map((t,i)=>'<div class="watch-team"><span class="watch-team-mark" style="'+paint(schoolByName(t))+'"></span><div><strong>'+watchEscape(t)+'</strong><span>'+ (i===0?'Your team':'Opponent')+'</span></div><b>'+f.score[i]+'</b></div>');
  const situation=finished?'Final':next?watchEscape(g.teams[next[2]])+' '+(next[6]==='kickoff'?'receiving kickoff':(next[3]+(next[3]===1?'st':next[3]===2?'nd':next[3]===3?'rd':'th')+' & '+(next[4]===100-next[5]?'Goal':next[4])+' · '+watchSpot(g,next[2],next[5]))):'Kickoff';
  const latest=last?watchDescribe(g,last):'Ready for kickoff.';
  const controls=finished?btn('watchCommit()','Continue dynasty',false,'main'):
    btn('watchToggle()',w.paused?'Play':'Pause',false,'main')+btn('watchAdvance()','Next play',false)+
    '<label>Speed <select onchange="watchSpeed(this.value)">'+[1,2,4,8].map(n=>'<option value="'+n+'" '+(n===w.speed?'selected':'')+'>'+n+'×</option>').join('')+'</select></label>'+btn('watchSkip()','Skip to final',false);
  const metrics=[['Possessions',...poss],['Passing yds',...box.teams.map(r=>r[GS.passYds])],['Net rushing yds',...box.teams.map(r=>r[GS.rushYds]-r[GS.sackYds])],
    ['Turnovers',...box.teams.map((r,i)=>r[GS.interceptions]+extras[i].lost)],['Sacks',...box.teams.map(r=>r[GS.sacks])],['Penalties',...extras.map(r=>r.penalties+' / '+r.penaltyYds+' yd')]];
  const leaders=Object.entries(box.players).map(([id,r])=>{
    const [name,team,pos]=g.participants[id];const lines=[];
    if(r[GS.attempts])lines.push(r[GS.completions]+'/'+r[GS.attempts]+' · '+r[GS.passYds]+' pass yd');
    if(r[GS.carries])lines.push(r[GS.carries]+' car · '+r[GS.rushYds]+' rush yd');
    if(r[GS.catches])lines.push(r[GS.catches]+' rec · '+r[GS.recYds]+' yd');
    if(r[GS.tackles])lines.push(r[GS.tackles]+' tackles');
    if(r[GS.sacks])lines.push(r[GS.sacks]+' sacks');
    if(r[GS.defInt])lines.push(r[GS.defInt]+' INT');
    const td=r[GS.passTD]+r[GS.rushTD]+r[GS.recTD];if(td)lines.push(td+' TD');
    return {name,team,pos,lines,rank:r[GS.passYds]+r[GS.rushYds]+r[GS.recYds]+r[GS.tackles]*10+td*20+r[GS.sacks]*30+r[GS.defInt]*35};
  }).filter(r=>r.lines.length).sort((a,b)=>b.rank-a.rank);
  const drives=[];
  for(const e of slice){
    if(!drives.length||drives.at(-1).id!==e[1])drives.push({id:e[1],side:e[2],events:[]});
    drives.at(-1).events.push(e);
  }
  const completed=drives.filter(d=>finished||next?.[1]!==d.id).slice(-5).reverse();
  const driveRows=completed.map(d=>{
    const end=d.events.at(-1),m=end[14]||{},plays=d.events.filter(e=>['rush','pass','incomplete','sack','interception','kneel'].includes(e[6])),
      yards=plays.reduce((n,e)=>n+e[7],0),outcome=m.defTD?'Defensive TD':m.lost?'Fumble lost':end[8]>=6?'Touchdown':end[8]===2?'Safety / conversion':end[6]==='fg'?'Field goal':end[6]==='missFG'?'Missed field goal':end[6]==='punt'?'Punt':end[6]==='interception'?'Interception':end[12]!==null?'Turnover on downs':'End of period';
    return '<li><span>'+watchPeriod(end[13])+'</span><div><b>'+watchEscape(g.teams[d.side])+'</b> · '+plays.length+' plays, '+yards+' yd · '+outcome+'</div></li>';
  }).join('');
  const list=events=>events.length?events.map(e=>'<li><span>'+watchPeriod(e[13])+' · '+(e[13]>4?'—':watchTime(Math.max(0,e[13]*900-e[0])))+'</span><div>'+watchDescribe(g,e)+'</div></li>').join(''):'<li>No plays yet.</li>';
  return '<div class="watch-shell"><header class="watch-header"><span>'+(g.phase==='playoff'?playoffRoundName(g.week):'Week '+g.week)+' · '+g.year+'</span>'+btn('watchLeave()','Return without saving',false)+'</header>'+
    '<section class="watch-scoreboard">'+scores[0]+'<div class="watch-clock"><b>'+(finished?(f.quarter>4?'Final / OT':'Final'):watchPeriod(f.quarter))+'</b><strong>'+(f.clock===null?'—':watchTime(f.clock))+'</strong></div>'+scores[1]+'</section>'+
    '<section class="c watch-game"><div class="watch-situation"><b>'+situation+'</b><span>'+w.index+' / '+g.events.length+' events</span></div>'+watchField(g,f)+
    '<div class="watch-call" aria-live="polite">'+latest+'</div><div class="watch-controls">'+controls+'</div><p class="d watch-note">The result is saved only when you select Continue dynasty. Returning or reloading restarts the game from kickoff.</p></section>'+
    '<div class="watch-grid"><section class="c"><h3>Team statistics</h3><table class="watch-stat-table"><thead><tr><th>'+watchEscape(g.teams[0])+'</th><th>Statistic</th><th>'+watchEscape(g.teams[1])+'</th></tr></thead><tbody>'+metrics.map(([k,a,b])=>'<tr><td>'+a+'</td><th>'+k+'</th><td>'+b+'</td></tr>').join('')+'</tbody></table></section>'+
    '<section class="c"><h3>Play-by-play</h3><ol class="watch-feed">'+list(slice.slice(-7).reverse())+'</ol></section>'+
    '<section class="c"><h3>Player leaders</h3><div class="watch-leaders">'+g.teams.map(t=>'<div><b>'+watchEscape(t)+'</b>'+leaders.filter(r=>r.team===t).slice(0,4).map(r=>'<p><strong>'+watchEscape(r.name)+' · '+r.pos+'</strong><span>'+r.lines.join(' · ')+'</span></p>').join('')+'</div>').join('')+'</div></section>'+
    '<section class="c"><h3>Scoring summary</h3><ol class="watch-feed">'+list(slice.filter(e=>e[8]).slice(-7).reverse())+'</ol></section><section class="c watch-drive-panel"><h3>Completed drives</h3><ol class="watch-feed">'+(driveRows||'<li>No completed drives yet.</li>')+'</ol></section></div></div>';
}
