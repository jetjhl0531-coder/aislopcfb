// Roster and player screens, locker room, and returning starter summaries.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function talkTo(i) {
        Q = G.players[i].id;
        render();
        scrollTo(0, 0);
      }
      function playerLink(x, label = x.n) {
        return btn(`viewPlayer('${x.id}')`, label, 0, 'player-link');
      }
      function viewPlayer(id) {
        Q = id;
        render();
        scrollTo(0, 0);
      }
      // Player cards read the same persisted per-ID totals as league statistics.
      // Do not show fabricated zeros for old saves or players with no appearances.
      function playerSeasonStats(x,teamName=school().n) {
        const stats=G.gameStats, entry=stats?.year===G.year?stats.players[x.id]:null,
          row=entry?.[1]===teamName&&entry[2]===x.pos?entry[3]:null,
          title='<section class="player-season-stats"><h3>'+G.year+' season stats</h3>',
          note='<small class="d">Recorded appearances only; includes playoffs.</small>';
        if(x.pos==='OL')return title+'<p class="d">Individual blocking statistics are not tracked yet.'+
          (row?' Recorded appearances: '+row[GS.games]+'.':'')+'</p></section>';
        if(!row)return title+'<p class="d">No recorded appearances this season yet.</p></section>';
        const v=k=>row[GS[k]], avg=(a,b)=>v(b)?(v(a)/v(b)).toFixed(1):'—',
          stat=(label,key,value=v(key))=>[label,key,value];
        let items=[];
        if(x.pos==='QB')items=[
          stat('Completions / attempts','completions',v('completions')+'/'+v('attempts')),
          stat('Completion %','completionPct',v('attempts')?(100*v('completions')/v('attempts')).toFixed(1)+'%':'—'),
          stat('Pass yards','passYds'),stat('Pass TD','passTD'),stat('INT thrown','interceptions'),
          stat('Rush yards','rushYds'),stat('Rush TD','rushTD')];
        else if(x.pos==='RB')items=[
          stat('Carries','carries'),stat('Rush yards','rushYds'),stat('Yards / carry','yardsPerCarry',avg('rushYds','carries')),
          stat('Rush TD','rushTD'),stat('Receptions','catches'),stat('Rec yards','recYds'),stat('Rec TD','recTD')];
        else if(x.pos==='WR')items=[
          stat('Receptions','catches'),stat('Rec yards','recYds'),stat('Yards / catch','yardsPerCatch',avg('recYds','catches')),stat('Rec TD','recTD'),
          ...(v('carries')?[stat('Carries','carries'),stat('Rush yards','rushYds'),stat('Rush TD','rushTD')]:[])];
        else items=[stat('Tackles','tackles'),stat('Sacks','sacks'),stat('Interceptions','defInt')];
        return title+note+'<dl class="player-stat-grid">'+[stat('GP','games'),...items].map(([label,key,value])=>
          '<div><dt>'+label+'</dt><dd data-player-stat="'+key+'">'+value+'</dd></div>').join('')+'</dl></section>';
      }

      function locker() {
        let x = Q && G.players.find((p) => p.id === Q);
        if (x) {
          let b = (t, l, c, no) =>
            btn(`talk('${t}')`, l + ' (' + c + ')', no || G.ap < c || (x.d || {})[t] === G.week);
          return (
            btn('Q=null;render()', 'Back to locker room') +
            `<div class="c"><h2>${x.n}${x.cap ? ' (captain)' : ''}</h2><p>${x.pos}, ${YR[x.yr]}, ${x.ovr} overall, age ${x.age}, ${seasonsRemaining(x)} eligibility season${seasonsRemaining(x) === 1 ? '' : 's'} left, from ${x.h}. ${starts(x) ? 'Starter' : 'Backup'}.<br>Cares most about: <b>${x.known ? WANT[x.w] : 'unknown, meet with him'}</b>${x.nil ? '<br>Has a new NIL deal.' : ''}${x.prom ? '<br>Promised a start by week ' + x.prom + '.' : ''}</p>${playerSeasonStats(x)}Mood ${x.m}${bar(x.m, x.m < 35 ? 'r' : '')}<p>${x.m < 35 ? 'Transfer risk: he ' + WHY[x.w] + '.' : x.m < 50 ? 'He is restless.' : 'He is settled.'}</p>
${b('meet', 'One-on-one', 1)}${b('nil', 'NIL raise $0.4M', 1, x.nil || G.nil < 0.4)}${b('play', 'Promise a start', 1, starts(x) || x.prom)}${b('plan', 'Share the title plan', 1)}${b('coach', 'Sit down with coach', 2)}<p>${x.last || ''}</p></div>`
          );
        }
        return (
          '<p class="d">Unhappiest first. Players under 35 at season\'s end transfer. Bench time, losing and unmet wants drag mood down.</p><div class="grid">' +
          G.players
            .map((p, i) => [p, i])
            .sort((a, b) => a[0].m - b[0].m)
            .map(
              ([p, i]) =>
                `<div class="c ${p.m < 35 ? 'lost' : ''}" style="opacity:1"><b>${p.n}</b> ${p.pos} ${YR[p.yr]} ${p.ovr}<div class="d">${starts(p) ? 'Starter' : 'Backup'}${p.known ? ', wants ' + WANT[p.w] : ''}${p.m < 35 ? ', transfer risk' : ''}</div>Mood ${p.m}${bar(p.m, p.m < 35 ? 'r' : '')}${btn(`talkTo(${i})`, 'Talk')}</div>`,
            )
            .join('') +
          '</div>'
        );
      }

      const rosterSorts=['position','overall','age (youngest)','age (oldest)','class','progression'];
      function rosterView(roster,sort,pos) {
        const l=roster.filter(x=>eligible(x)&&(pos==='All'||x.pos===pos));
        const delta=x=>x.priorOvr===undefined?-101:x.ovr-x.priorOvr;
        if(sort==='overall') l.sort((a,b)=>b.ovr-a.ovr||a.n.localeCompare(b.n));
        else if(sort==='age (youngest)') l.sort((a,b)=>a.age-b.age||b.ovr-a.ovr);
        else if(sort==='age (oldest)') l.sort((a,b)=>b.age-a.age||b.ovr-a.ovr);
        else if(sort==='class') l.sort((a,b)=>b.yr-a.yr||b.ovr-a.ovr);
        else if(sort==='progression') l.sort((a,b)=>delta(b)-delta(a)||b.ovr-a.ovr);
        else l.sort((a,b)=>POS.indexOf(a.pos)-POS.indexOf(b.pos)||b.ovr-a.ovr);
        return l;
      }
      const playerDelta=x=>x.priorOvr===undefined?'—':changeLabel(x.ovr-x.priorOvr);
      function scholarshipSummary(roster=G.players) {
        const walkOns=roster.filter(p=>p.walkOn).length;
        return '<p><b>'+ (roster.length-walkOns) +' scholarship players</b> · '+walkOns+' walk-ons</p>'+
          tbl(['Position','Scholarship','Walk-ons','Target'],POS.map(pos=>[
            pos,roster.filter(p=>p.pos===pos&&!p.walkOn).length,roster.filter(p=>p.pos===pos&&p.walkOn).length,ROSTER_SIZES[pos]
          ]));
      }
      function returningSummary(roster=G.players) {
        if(!roster.some(x=>x.priorOvr!==undefined)) return '<p class="d">Returning-starter data becomes available after your first completed season.</p>';
        const returning=roster.filter(x=>x.returningStarter);
        return '<p><b>'+returning.length+' returning starters</b> of '+POS.reduce((sum,pos)=>sum+N[pos],0)+' lineup spots · '+
          POS.map(pos=>pos+' '+returning.filter(x=>x.pos===pos).length+'/'+N[pos]).join(' · ')+'</p>';
      }
      function developmentPage() {
        const returning=rosterView(G.players,'progression','All').filter(x=>x.priorOvr!==undefined);
        const gains=returning.filter(p=>p.ovr>p.priorOvr), avg=returning.length?returning.reduce((n,p)=>n+p.ovr-p.priorOvr,0)/returning.length:0;
        return '<h2>Offseason development</h2>'+returningSummary()+
          (returning.length?'<p><b>'+gains.length+' improved</b> of '+returning.length+' tracked returners · Average change '+(avg>0?'+':'')+avg.toFixed(1)+' OVR</p>':'')+
          '<p class="d">Rating changes compare each returning player with their rating before the latest offseason. Returning starters are the healthy starters on last season’s final depth chart.</p>'+
          (returning.length?tbl(['Player','Pos','Prior OVR','New OVR','Change','Returning starter'],returning.map(x=>[x.n,x.pos,x.priorOvr,x.ovr,playerDelta(x),x.returningStarter?'Yes':'No'])):'<p>No offseason development recorded yet.</p>');
      }
      // League-wide roster browsing and player-profile screens.
      function leagueRosterPage() {
        let teamName = SCHOOLS.some((x) => x.n === F.team) ? F.team : school().n,
          teamRoster = G.rosters[teamName] || [],
          team = SCHOOLS.find((x) => x.n === teamName);
        return (
          `<label>School <select onchange="F.team=this.value;render()">${SCHOOLS.map((x) => `<option value="${x.n}" ${x.n === teamName ? 'selected' : ''}>${x.n}</option>`).join('')}</select></label>` +
          `<p>${teamLink(teamName)}: prestige ${prestigeLabel(team)} · recruiting strength ${recruitingStrengthLabel(team)} · team power ${teamPower(team)} · ${teamRoster.length} players (105-player maximum). Fictional roster; eligibility reflects each player's age and seasons used.</p>` +
          scholarshipSummary(teamRoster)+returningSummary(teamRoster)+sel('leagueSort',rosterSorts,'Sort')+sel('leaguePos',['All',...POS],'Position')+
          tbl(
            ['Player', 'Pos', 'Class', 'Age', 'Seasons left', 'OVR', 'Change','Returned starter','Home', 'Status'],
            rosterView(teamRoster,F.leagueSort,F.leaguePos).map((x) => [
              playerLink(x),
              x.pos,
              YR[x.yr],
              x.age,
              seasonsRemaining(x),
              x.ovr,
              playerDelta(x),x.returningStarter?'Yes':'—',
              x.h,
              (x.walkOn?'Walk-on · ':'')+(x.out ? 'Out ' + x.out + 'w' : 'Eligible'),
            ]),
          )
        );
      }
      function togglePlayerCompare(id) {
        const name=tab==='League rosters'&&schoolByName(F.team)?F.team:school().n,
          key=name+'|'+id;
        F.comparePlayers=F.comparePlayers.includes(key)?F.comparePlayers.filter(k=>k!==key):[...F.comparePlayers.slice(-1),key];render();
      }
      function playerCompareButton(x,name=school().n) {
        const selected=F.comparePlayers.includes(name+'|'+x.id);
        return btn("togglePlayerCompare('"+x.id+"')",selected?'Selected':'Compare',false,selected?'on':'');
      }
      function playerComparison() {
        const rows=F.comparePlayers.map(key=>{
          const [name,id]=key.split('|'),p=G.rosters[name]?.find(x=>x.id===id);
          return p?{name,p}:null;
        }).filter(Boolean);
        if(!rows.length)return '';
        return '<section class="compare-panel"><div class="row"><h3>Compare players</h3>'+btn('F.comparePlayers=[];render()','Clear')+'</div>'+
          (rows.length===1?'<p>Open another player profile and select Compare.</p>':tbl(['Attribute',...rows.map(r=>r.p.n)],[
            ['School',...rows.map(r=>r.name)],['Position',...rows.map(r=>r.p.pos)],['Overall',...rows.map(r=>r.p.ovr)],['Age',...rows.map(r=>r.p.age)],['Eligibility',...rows.map(r=>seasonsRemaining(r.p))],['Mood',...rows.map(r=>r.p.m)],['Status',...rows.map(r=>r.p.out?'Injured':'Available')],['Upside',...rows.map(r=>Number.isInteger(r.p.growth)?['limited','solid','high','star'][r.p.growth+1]:'Unknown')]
          ]))+'</section>';
      }
      function depthField() {
        const lines=[['Offense',['WR','OL']],['Backfield',['QB','RB']],['Defense',['DL','LB','DB']]];
        return '<div class="depth-field" aria-label="Current depth chart by field position">'+lines.map(([label,positions])=>
          '<section class="field-line"><h3>'+label+'</h3><div class="field-positions">'+positions.map(pos=>{
            const players=at(pos),healthy=starters(pos);
            return '<div class="position-unit"><h4>'+pos+' · '+N[pos]+' starters</h4>'+
              healthy.map(p=>'<div class="field-player"><b>'+playerLink(p)+'</b> '+p.ovr+'</div>').join('')+
              Array.from({length:Math.max(0,N[pos]-healthy.length)},()=>'<div class="field-player d">No healthy starter</div>').join('')+
              '<details><summary>Depth & order ('+players.length+')</summary>'+players.map((p,i)=>'<div class="field-backup">'+playerLink(p)+' '+p.ovr+(p.out?' · Out '+p.out+'w':'')+(i?btn("up('"+p.id+"')",'Move up'):'')+'</div>').join('')+'</details></div>';
          }).join('')+'</div></section>').join('')+'</div>';
      }
      function playerProfile() {
        let teamName =
            tab === 'League rosters' && SCHOOLS.some((x) => x.n === F.team) ? F.team : school().n,
          roster = G.rosters[teamName] || [],
          x = roster.find((p) => p.id === Q);
        if (!x)
          return btn('Q=null;render()', 'Back') + '<p>This player is no longer on this roster.</p>';
        let role = starts(x, roster) ? 'Starter' : 'Backup',
          remaining = seasonsRemaining(x),
          status = !eligible(x)
            ? 'Out of eligibility'
            : x.out
              ? 'Injured: ' + x.out + ' week' + (x.out === 1 ? '' : 's')
              : 'Eligible to play';
        return (
          btn('Q=null;render()', 'Back to ' + tab.toLowerCase()) + playerCompareButton(x,teamName) +
          `<div class="c"><h2>${x.n}${x.cap ? ' (captain)' : ''}</h2><p>${teamName}<br>${x.pos}, ${YR[x.yr]}, ${x.ovr} overall · ${role}${x.walkOn?' · Walk-on':''}${x.priorOvr!==undefined?' · Last offseason '+playerDelta(x):''}${x.returningStarter?' · Returning starter':''}<br>Age ${x.age} · ${remaining} eligibility season${remaining === 1 ? '' : 's'} remaining<br>Hometown: ${x.h}<br>${Number.isInteger(x.stars)?'High-school recruit: '+starLabel(x.stars)+'<br>':''}${Number.isInteger(x.growth)?'Development upside: '+['limited','solid','high','star'][x.growth+1]+'<br>':''}${status}</p>${playerSeasonStats(x,teamName)}<p>Seasons used: ${x.seasonsUsed}${x.approvedWaiverSeasons ? ' · Approved waiver seasons: ' + x.approvedWaiverSeasons : ''}<br>Mood: ${x.m}${x.m < 35 ? ' · Transfer risk' : x.m < 50 ? ' · Restless' : ''}<br>Priority: ${x.known ? WANT[x.w] : 'Unknown'}${x.nil ? '<br>Has a new NIL deal.' : ''}${x.prom ? '<br>Promised a start by week ' + x.prom + '.' : ''}</p>${teamName === school().n ? btn("tab='Locker room';render()", 'Open locker room') : ''}</div>`
        );
      }

      // Use the same eligible-returner and scholarship/position rules as
      // recruiting. No random rolls, no mutation, no hidden recruit upside.
      function projectedDepth() {
        const returning=G.players.filter(p=>canReturn(p)&&p.m>=35),
          commits=classFor(school().n),
          scholarship=returning.filter(p=>!p.walkOn),
          walkOns=returning.filter(p=>p.walkOn),
          kept=retainWalkOns([...scholarship,...commits],walkOns);
        return Object.fromEntries(POS.map(pos=>{
          const candidates=[
            ...scholarship.filter(p=>p.pos===pos).map(p=>({name:p.n,id:p.id,source:'Returning',ovr:Math.round(projectedPlayerRating(p))})),
            ...kept.filter(p=>p.pos===pos).map(p=>({name:p.n,id:p.id,source:'Returning walk-on',ovr:Math.round(projectedPlayerRating(p))})),
            ...commits.filter(r=>r.pos===pos).map(r=>({name:r.n,source:'Commit',ovr:!r.stars&&!r.sc?null:Math.round(publicRecruitRating(r))}))
          ].sort((a,b)=>(b.ovr??0)-(a.ovr??0)||a.name.localeCompare(b.name));
          return [pos,candidates];
        }));
      }
      function projectedDepthPage() {
        const depth=projectedDepth();
        return '<h2>Projected '+(G.year+1)+' depth chart</h2><p class="d">Eligible returners and current commits only; excludes players likely to transfer, unsigned recruits and future portal additions. Ratings are estimates, not guaranteed offseason development. Unscouted unranked commits have no public rating.</p>'+
          '<div class="grid">'+POS.map(pos=>{
            const rows=depth[pos], shortage=Math.max(0,2*N[pos]-rows.length);
            return '<div class="c"><h3>'+pos+' · '+rows.length+'/'+ROSTER_SIZES[pos]+'</h3><p>'+
              (shortage?'<span class="result-loss">'+shortage+' short of two-deep</span>':'Two-deep covered')+'</p>'+
              tbl(['Player','Source','Est. OVR'],rows.slice(0,2*N[pos]).map((p,i)=>[(i<N[pos]?'<b>':'')+(p.id?playerLink({id:p.id,n:p.name}):p.name)+(i<N[pos]?'</b>':''),p.source,p.ovr??'Unknown']))+
              (rows.length>2*N[pos]?'<p class="d">'+(rows.length-2*N[pos])+' additional depth players</p>':'')+'</div>';
          }).join('')+'</div>';
      }
