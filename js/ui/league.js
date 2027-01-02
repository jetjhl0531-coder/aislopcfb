// National poll, programs, schedules, scoreboard, preview, and playoff screens.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function pollMovement(n) {
        const w=latestPollWeek(), prev=G.pollHistory?.[w-1];
        if(!prev) return '—';
        const old=prev.indexOf(n)+1,now=rankOf(n);
        return old?changeLabel(old-now):'<span class="change-up">NEW</span>';
      }
      function pollPage() {
        const w=latestPollWeek(),names=pollNames(),prev=G.pollHistory?.[w-1]||[];
        const dropped=prev.filter(n=>!names.includes(n));
        return '<h3>'+(w===0||w<0&&G.week===1?'Preseason Top 25':'Top 25'+(w>=0?' · After week '+w:''))+'</h3>'+
          tbl(['#','Team','Change','Pre-playoff','Power','Prestige'],names.map((n,i)=>[
            i+1,teamLink(n,false),pollMovement(n),G.std[n][2]+'-'+G.std[n][3],teamPower(schoolByName(n)),prestigeLabel(schoolByName(n))]))+
          (dropped.length?'<p>Dropped out: '+dropped.map(n=>teamLink(n,false)).join(', ')+'</p>':'');
      }


      function bracket() {
        let f = field();
        if(G.bracket) {
          const autos=G.bracket.autos?.map(schoolByName)||f.autos,out=G.bracket.out?.map(schoolByName)||f.out;
          f=G.bracket.seeds.map(schoolByName);f.autos=autos;f.out=out;
        }
        let me = f.findIndex((x) => x.n === school().n),
          tm = (i) => 'Seed ' + (i + 1) + ': ' + teamLink(f[i].n),
          info = (x, i) => [
            i + 1,
            teamLink(x.n),
            G.std[x.n][2] + '-' + G.std[x.n][3],
            CONF[x.n],
            f.autos.includes(x) ? 'Automatic' : 'At-large',
          ];
        return (
          `<h2>${G.bracket ? 'Playoff field' : 'Projected playoff, if the season ended today'}</h2><p>${me < 0 ? school().n + ' is out of the field.' : school().n + ' is the No. ' + (me + 1) + ' seed' + (me < 8 ? ' with a first-round bye.' : '.')}</p><p class="d">Four power-conference standings winners, the top other conference winner and 19 at-large teams qualify. No conference championship games.</p><h3>${playoffRoundName(1)} matchups</h3><div class="grid">${Array.from({ length: 8 }, (_, k) => `<div class="c">${tm(23 - k)} vs ${tm(8 + k)}<br><span class="d">Winner plays ${tm(7 - k)}</span></div>`).join('')}</div><h3>Seeds</h3>` +
          tbl(['Seed', 'Team', 'Record', 'Conf', 'Bid'], f.map(info)) +
          '<p>First four out: ' +
          f.out.map((x) => teamLink(x.n)).join(', ') +
          '.</p>'
        );
      }
      function programViews() {
        return '<p>'+['Programs','Conference strength','Program trajectory'].map(v=>btn("F.programView='"+v+"';render()",v,false,F.programView===v?'on':'')).join('')+'</p>';
      }
      function conferenceStrengthRows() {
        const groups=Object.fromEntries(Object.keys(CONF_GAMES).map(c=>[c,{conference:c,teams:0,power:0,prestige:0,recruiting:0,wins:0,losses:0,ranked:0}]));
        const ranked=new Set(pollNames());
        for(const t of SCHOOLS){
          const row=groups[CONF[t.n]];
          row.teams++;row.power+=teamPower(t);row.prestige+=prestige(t);row.recruiting+=recruitingStrength(t);row.ranked+=Number(ranked.has(t.n));
        }
        for(const [h,a,hs,as] of (G.results||[]).flat()){
          if(CONF[h]===CONF[a])continue;
          groups[CONF[h]][hs>as?'wins':'losses']++;
          groups[CONF[a]][as>hs?'wins':'losses']++;
        }
        return Object.values(groups).filter(r=>r.teams).map(r=>({...r,power:r.power/r.teams,prestige:r.prestige/r.teams,recruiting:r.recruiting/r.teams}))
          .sort((a,b)=>b.power-a.power||a.conference.localeCompare(b.conference));
      }
      function conferenceStrengthPage() {
        return '<h2>Conference strength rankings</h2><p class="d">Ranked by average current team power. Nonconference records use played regular-season games; independent schools are grouped separately.</p>'+
          tbl(['#','Conference','Schools','Avg power','Avg prestige','Avg recruiting strength','Nonconf. W–L','Top 25'],conferenceStrengthRows().map((r,i)=>[
            i+1,r.conference==='Independent'?'Independents':r.conference,r.teams,r.power.toFixed(1),r.prestige.toFixed(1),r.recruiting.toFixed(1),r.wins+'–'+r.losses,r.ranked
          ]));
      }
      function trajectoryPage() {
        const team=schoolByName(F.trajectoryTeam)||school();
        if(F.trajectoryTeam!==team.n)F.trajectoryTeam=team.n;
        const results=(G.seasonHistory||[]).filter(e=>e.teams[team.n]).map(e=>({year:e.year,row:e.teams[team.n]}));
        const history=(G.reputationHistory||[]).filter(e=>e.ratings[team.n]),
          values=history.map(e=>({label:e.year+(e.phase==='baseline'?' baseline':' end'),p:e.ratings[team.n][0],r:e.ratings[team.n][1]}));
        return '<h2>Program trajectory</h2>'+sel('trajectoryTeam',SCHOOLS.map(t=>t.n).sort(),'School')+
          '<p>'+teamLink(team.n)+' · Prestige '+prestige(team)+' · Recruiting strength '+recruitingStrength(team)+'</p>'+
          '<p class="d">Recorded ratings since tracking began. Annual values reflect completed offseason adjustments, not fictional historical estimates. Bars use a 0–100 scale.</p>'+
          (values.length?'<div class="trajectory">'+values.map(v=>'<div class="trajectory-year"><b>'+v.label+'</b><div class="trajectory-row"><span>Prestige</span>'+bar(v.p)+'<b>'+v.p+'</b></div><div class="trajectory-row"><span>Recruiting</span>'+bar(v.r,'trajectory-recruit')+'<b>'+v.r+'</b></div></div>').join('')+'</div>':'<p>No recorded history yet.</p>')+seasonResultChart(results);
      }
      function seasonResultChart(results) {
        return '<h3>Season results</h3><p class="d">Completed seasons tracked after this update. Recruiting rank is lower-is-better; no commitments are unranked.</p>'+
          (results.length?'<div class="history-results">'+results.map(({year,row:[w,l,rank,playoff]})=>
            '<div class="history-result"><b>'+year+'</b><span>'+w+'–'+l+'</span><div class="history-winbar" aria-label="'+w+' wins and '+l+' losses"><i style="width:'+100*w/Math.max(1,w+l)+'%"></i></div><span class="history-class">'+(rank?'Class #'+rank:'Unranked')+(rank?'<i style="width:'+100*(SCHOOLS.length+1-rank)/SCHOOLS.length+'%"></i>':'')+'</span><span class="'+(playoff?'result-win':'d')+'">'+(playoff?'Playoff':'Missed')+'</span></div>').join('')+
          '</div><p>'+results.filter(r=>r.row[3]).length+' playoff appearances in '+results.length+' tracked seasons.</p>':'<p>Season results will appear after your next completed season.</p>');
      }
      function programsPage() {
        if(F.programView==='Conference strength')return programViews()+conferenceStrengthPage();
        if(F.programView==='Program trajectory')return programViews()+trajectoryPage();
        F.programSort ||= 'prestige';
        const teams = SCHOOLS.map((team) => ({team, power: teamPower(team)})),
          value = (row) => F.programSort === 'power' ? row.power :
            F.programSort === 'recruiting strength' ? recruitingStrength(row.team) : prestige(row.team);
        teams.sort((a, b) => value(b) - value(a) || a.team.n.localeCompare(b.team.n));
        return programViews()+'<h2>Program rankings</h2><p class="d">Prestige tracks program results. Recruiting strength tracks class quality and playoff success. Both change each offseason. Power reflects the current healthy lineup and coaching.</p>' +
          sel('programSort', ['prestige', 'recruiting strength', 'power'], 'Sort by') +
          tbl(['#', 'Program', 'Conference', 'Prestige', 'Recruiting strength', 'Power'], teams.map(({team, power}, i) =>
            [i + 1, teamLink(team.n), CONF[team.n], prestigeLabel(team), recruitingStrengthLabel(team), power]));
      }

      function schedulePage() {
        const name=F.scheduleTeam||school().n, team=schoolByName(name), [cw,cl,w,l]=G.std[name];
        const postseason=(G.postseason||[]).filter(r=>r[1]===name||r[2]===name);
        const playoff=postseason.filter(r=>r[0]>0);
        const won=r=>r[1]===name?r[3]>r[4]:r[4]>r[3];
        const pw=playoff.filter(won).length, pl=playoff.length-pw;
        const heading='<h2>'+rankedName(name)+' · '+G.year+'</h2>'+sel('scheduleTeam',SCHOOLS.map(x=>x.n).sort(),'Team')+
          '<p><b>Overall '+(w+pw)+'–'+(l+pl)+'</b> · '+CONF[name]+(CONF[name]==='Independent'?'':' '+cw+'–'+cl+' · No. '+(table(CONF[name]).findIndex(x=>x.n===name)+1)+' in conference')+
          ' · Prestige '+prestigeLabel(team)+' · Recruiting strength '+recruitingStrengthLabel(team)+'</p>'+
          '<p>Head coach: '+(name===school().n?G.coach:team.coach)+' · OC: '+coordinatorName(team,'OC')+(staffFor(team).OC?' ('+staffFor(team).OC.r+')':'')+' · DC: '+coordinatorName(team,'DC')+(staffFor(team).DC?' ('+staffFor(team).DC.r+')':'')+' · Recruiting coordinator: '+coordinatorName(team,'REC')+(staffFor(team).REC?' ('+staffFor(team).REC.r+')':'')+'</p>';
        if(!G.leagueSchedule) return heading+'<p>Full league schedules will become available next season.</p>'+
          (name===school().n?tbl(['Week','Opponent'],G.sched.map((n,i)=>[i+1,teamLink(n)])):'');
        const rows=G.leagueSchedule.map((week,i)=>{
          const [h,a]=week.find(p=>p.includes(name)), home=h===name, opp=home?a:h;
          const result=G.results[i].find(r=>r[0]===h&&r[1]===a);
          const my=result?.[home?2:3], their=result?.[home?3:2];
          return [i+1,home?'Home':'Away',teamLink(opp),CONF[opp],conferenceGame(name,opp)?'Conference':'Nonconference',result?(my>their?'W ':'L ')+my+'–'+their:'Upcoming'];
        });
        const regular=rows.filter(r=>r[5].startsWith('W ')).length, losses=rows.filter(r=>r[5].startsWith('L ')).length;
        const postRows=postseason.map(r=>{
          const home=r[1]===name, opp=r[home?2:1], my=r[home?3:4], their=r[home?4:3];
          return [r[0]===0?'Legacy conference title':playoffRoundName(r[0]),teamLink(opp),(my>their?'W ':'L ')+my+'–'+their];
        });
        return heading+'<h3>Regular-season record: '+regular+'–'+losses+'</h3><p>'+
          rows.filter(r=>r[4]==='Conference').length+' conference games · 6 home / 6 away · Opponent win rate '+Math.round(strengthOfSchedule(name)*100)+'%</p>'+
          tbl(['Week','Site','Opponent','Conference','Game','Result'],rows.map(row=>[...row.slice(0,5),coloredResult(row[5])]))+
          (postRows.length?'<h3>Postseason</h3>'+tbl(['Round','Opponent','Result'],postRows.map(row=>[...row.slice(0,2),coloredResult(row[2])])):'');
      }
      const coloredResult=text=>text.startsWith('W ')?'<span class="result-win">'+text+'</span>':
        text.startsWith('L ')?'<span class="result-loss">'+text+'</span>':text;
      function scoreboardPage() {
        if(!G.leagueSchedule) return '<h2>National scoreboard</h2><p>League-wide results become available next season for this legacy save.</p>';
        const last=G.results.reduce((n,games,i)=>games.length?i+1:n,0);
        const latestPost=Math.max(0,...(G.postseason||[]).map(r=>r[0]));
        const options=['Latest',...Array.from({length:12},(_,i)=>'Week '+(i+1)),
          ...((G.postseason||[]).some(r=>r[0]===0)?['Legacy title games']:[]),
          ...PLAYOFF_ROUND_NAMES];
        let selection=F.scoreWeek==='Latest'?(latestPost?playoffRoundName(latestPost):'Week '+Math.max(1,last)):F.scoreWeek;
        let regular=selection.startsWith('Week '), w=regular?Number(selection.slice(5)):
          selection==='Legacy title games'?0:PLAYOFF_ROUND_NAMES.indexOf(selection)+1;
        let games=regular?G.leagueSchedule[w-1].map(([h,a])=>G.results[w-1].find(r=>r[0]===h&&r[1]===a)||[h,a,null,null]):
          (G.postseason||[]).filter(r=>r[0]===w).map(r=>r.slice(1));
        const rankWeek=regular?w-1:12;
        const filters=['All','Ranked games','Conference games',...Object.keys(CONF_GAMES)];
        games=games.filter(([h,a])=>F.scoreFilter==='All'||
          (F.scoreFilter==='Ranked games'?(rankOf(h,rankWeek)||rankOf(a,rankWeek)):
          F.scoreFilter==='Conference games'?(regular&&conferenceGame(h,a)):(CONF[h]===F.scoreFilter||CONF[a]===F.scoreFilter)));
        const status=(n,other)=>n===null?'—':'<span class="'+(n>other?'result-win':'result-loss')+'">'+n+'</span>';
        return '<h2>National scoreboard</h2>'+sel('scoreWeek',options,'Week / round')+sel('scoreFilter',filters,'Games')+
          '<h3>'+selection+'</h3><p class="d">Rankings shown at kickoff, when available. '+games.length+' games.</p>'+
          (games.length?tbl([regular?'Away':'Team','Score',regular?'Home':'Opponent','Score','Status'],games.map(([h,a,hs,as])=>
            regular?[teamLink(a,true,rankWeek),status(as,hs),teamLink(h,true,rankWeek),status(hs,as),hs===null?'Upcoming':'Final']:
            [teamLink(h,true,rankWeek),status(hs,as),teamLink(a,true,rankWeek),status(as,hs),'Final'])):'<p>No matching games yet.</p>');
      }
      function gamePreview() {
        const po=G.week>12, name=po?nextPlayoffOpp():G.sched[G.week-1],opp=schoolByName(name);
        if(!opp) return '';
        const fixture=scheduledGame(school().n),home=!po&&(fixture?fixture[0]===school().n:G.week%2);
        const chance=winChance(school(),opp,po?0:home?HOME_FIELD_POINTS:-HOME_FIELD_POINTS), r=G.std[name];
        const playoff=(G.postseason||[]).filter(x=>x[0]>0&&(x[1]===name||x[2]===name));
        const pw=playoff.filter(x=>x[x[3]>x[4]?1:2]===name).length;
        return '<div class="c preview"><div class="row"><b>'+ (po?playoffRoundName(G.bracket.round)+' · Neutral site':
          (home?'Home':'Away')+' · '+(conferenceGame(school().n,name)?'Conference':'Nonconference'))+'</b><span>Win probability estimate <b>'+Math.round(chance*100)+'%</b></span></div>'+
          '<div class="row"><span>'+teamLink(school().n)+' · '+G.w+'–'+G.l+' · Power '+power()+'</span><span>'+
          teamLink(name)+' · '+(r[2]+pw)+'–'+(r[3]+playoff.length-pw)+' · Power '+teamPower(opp)+'</span></div>'+bar(chance*100)+'</div>';
      }
