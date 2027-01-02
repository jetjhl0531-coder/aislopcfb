const {fresh}=require('../tests/helpers.cjs');
(async()=>{
 const {run}=await fresh('Illinois',987654321,{headless:true});
 const data=run(`JSON.stringify((()=>{
 let n=0,points=0,passing=0,rush=0,plays=0,attempts=0,complete=0,poss=0,ot=0,fumbles=0,lost=0,penalties=0,defTD=0,kickRet=0,puntRet=0,ints=0,sacks=0,fav=0,pred=0,valid=true,min=99,max=0,shutouts=0,blowouts=0;
 for(let w=1;w<=12;w++)for(const [a,b] of G.leagueSchedule[w-1]){
  const g=buildGame('regular',w,a,b,HOME_FIELD_POINTS),r=reduceGameEvents(g).teams,x=gameExtras(g),p=gamePossessions(g);
  n++;if(g.events.at(-1)[13]>4)ot++;if(g.scores.includes(0))shutouts++;if(Math.abs(g.scores[0]-g.scores[1])>=21)blowouts++;
  const odds=powerWinChance(teamPower(schoolByName(a)),teamPower(schoolByName(b)),HOME_FIELD_POINTS);
  fav+=Number((odds>=.5)===(g.scores[0]>g.scores[1]));pred+=Math.max(odds,1-odds);
  for(let i=0;i<2;i++){
   const t=r[i];points+=t[GS.points];passing+=t[GS.passYds];rush+=t[GS.rushYds]-t[GS.sackYds];attempts+=t[GS.attempts];complete+=t[GS.completions];plays+=t[GS.attempts]+t[GS.carries]+r[1-i][GS.sacks];ints+=t[GS.interceptions];sacks+=t[GS.sacks];poss+=p[i];min=Math.min(min,p[i]);max=Math.max(max,p[i]);fumbles+=x[i].fumbles;lost+=x[i].lost;penalties+=x[i].penalties;defTD+=x[i].defTD;kickRet+=x[i].kickReturnYds;puntRet+=x[i].puntReturnYds;
   if(t[GS.points]!==g.scores[i])valid=false;
  }
 }
 return {games:n,points:points/(2*n),passing:passing/(2*n),netRush:rush/(2*n),plays:plays/(2*n),completion:complete/attempts,possessions:poss/(2*n),possRange:[min,max],otRate:ot/n,ints:ints/(2*n),sacks:sacks/(2*n),fumbles:fumbles/(2*n),lost:lost/(2*n),penalties:penalties/(2*n),defTD:defTD/(2*n),kickRetYds:kickRet/(2*n),puntRetYds:puntRet/(2*n),shutouts,blowouts,favoriteWin:fav/n,expectedFavoriteWin:pred/n,valid};
 })())`);console.log(JSON.stringify(JSON.parse(data),null,2));
})().catch(e=>{console.error(e);process.exit(1)});
