// Compact first statistics view, backed entirely by persisted game events.
function statisticsPage() {
  const s=G.gameStats;
  if(!s||!Object.keys(s.games).length)return '<h2>Statistics</h2><p>Statistics will appear after your next game. Games played before the engine update are not reconstructed.</p>';
  const latest=s.last, format=(r,k)=>r[GS[k]], teamRows=Object.entries(s.teams)
    .sort((a,b)=>b[1][GS.points]/b[1][GS.games]-a[1][GS.points]/a[1][GS.games]);
  let out='<h2>'+G.year+' statistics</h2><p class="d">'+Object.keys(s.games).length+' recorded games · includes playoffs · earlier saves may contain partial season totals</p>';
  if(latest) {
    const box=reduceGameEvents(latest),possessions=gamePossessions(latest),extras=gameExtras(latest);
    out+='<h3>Last game'+(latest.phase==='playoff'?' · '+playoffRoundName(latest.week):'')+': '+latest.teams.map((t,i)=>t+' '+latest.scores[i]).join(' – ')+(latest.events.some(e=>e[13]>4)?' (OT)':'')+'</h3>'+
      tbl(['Team','Possessions','Pass yards','Net rush yards','TD','INT thrown','Fumbles lost','Penalties','Sacks','FG'],latest.teams.map((t,i)=>{
        const r=box.teams[i];return [teamLink(t),possessions[i],format(r,'passYds'),format(r,'rushYds')-format(r,'sackYds'),format(r,'passTD')+format(r,'rushTD'),format(r,'interceptions'),latest.version>=3?extras[i].lost:'—',latest.version>=3?extras[i].penalties:'—',format(r,'sacks'),format(r,'fieldGoals')];
      }));
    out+='<details><summary>Player box score</summary>'+tbl(['Player','Team','Pos','Pass yds','Rush yds','Rec yds','TD','Tackles','Sacks','INT'],Object.entries(box.players)
      .map(([id,r])=>[...latest.participants[id],format(r,'passYds'),format(r,'rushYds'),format(r,'recYds'),format(r,'passTD')+format(r,'rushTD')+format(r,'recTD'),format(r,'tackles'),format(r,'sacks'),format(r,'defInt')]))+'</details>';
  }
  const options={'Passing yards':'passYds','Rushing yards':'rushYds','Receiving yards':'recYds','Passing touchdowns':'passTD','Rushing touchdowns':'rushTD','Receiving touchdowns':'recTD','Tackles':'tackles','Sacks':'sacks','Interceptions':'defInt'};
  F.statCategory ||= 'Passing yards';F.statTeam ||= 'All';
  const key=options[F.statCategory]||'passYds',rows=Object.values(s.players)
    .filter(r=>(F.statTeam==='All'||r[1]===F.statTeam)&&r[3][GS[key]]>0)
    .sort((a,b)=>b[3][GS[key]]-a[3][GS[key]]).slice(0,25);
  return out+'<h3>Player leaders</h3>'+sel('statCategory',Object.keys(options),'Statistic')+
    sel('statTeam',['All',...SCHOOLS.map(t=>t.n).sort()],'School')+
    tbl(['Player','Team','Pos','GP',F.statCategory],rows.map(([n,t,p,r])=>[n,teamLink(t),p,r[GS.games],r[GS[key]]]))+
    '<details><summary>Team season statistics</summary>'+tbl(['Team','GP','Points/game','Allowed/game','Pass yds/game','Net rush yds/game'],teamRows.map(([t,r])=>{
      const avg=k=>(r[GS[k]]/r[GS.games]).toFixed(1);return [teamLink(t),r[GS.games],avg('points'),avg('allowed'),avg('passYds'),((r[GS.rushYds]-r[GS.sackYds])/r[GS.games]).toFixed(1)];
    }))+'</details>';
}
