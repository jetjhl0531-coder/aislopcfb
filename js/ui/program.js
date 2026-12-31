// In-season program tab dispatch and program management screens.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Program overview and in-season management screens.
      function program() {
        if (Q) return playerProfile();
        if (tab === 'Playoff') return bracket();
        if (tab === 'League rosters') return leagueRosterPage();
        if (tab === 'Programs') return programsPage();
        if (tab === 'Schedule') return schedulePage();
        if (tab === 'Scoreboard') return scoreboardPage();
        if (tab === 'Development') return developmentPage();
        if (tab === 'Depth chart') {
          const nav='<p>'+sel('depthView',['Current','Next season'],'Depth chart')+'</p>';
          if(F.depthView==='Next season')return nav+projectedDepthPage();
          return (nav+
            `<p class="d">Bold players start. Use Move up to change the order. Team power ${Math.round(power())}, morale ${morale()}.</p><div class="grid">` +
            POS.map(
              (k) =>
                `<div class="c"><h3>${k} ${G.roster[k]} <span class="d">(${N[k]} start)</span></h3>${at(
                  k,
                )
                  .map(
                    (x, i) =>
                      `<div>${starts(x) ? '<b>' : ''}${playerLink(x)}${starts(x) ? '</b>' : ''} ${YR[x.yr]} ${x.ovr}${x.priorOvr!==undefined?' · '+playerDelta(x):''}${x.out ? ' (out ' + x.out + 'w)' : ''} ${i ? btn(`up('${x.id}')`, 'Move up') : ''}</div>`,
                  )
                  .join('')}</div>`,
            ).join('') +
            '</div>'
          );
        }
        if (tab === 'Roster') {
          let l=rosterView(G.players,F.rs,F.rosterPos);
          return (
            scholarshipSummary()+returningSummary()+sel('rs',rosterSorts,'Sort')+sel('rosterPos',['All',...POS],'Position')+
            tbl(
              ['Player', 'Pos', 'Class', 'Age', 'Seasons left', 'OVR', 'Change','Returned starter','Home', 'Role', 'Status'],
              l.map((x) => {
                let c = x.cap;
                return [
                  playerLink(x, x.n + (c ? ' (C)' : '')),
                  x.pos,
                  YR[x.yr],
                  x.age,
                  seasonsRemaining(x),
                  x.ovr,
                  playerDelta(x),x.returningStarter?'Yes':'—',
                  x.h,
                  starts(x) ? 'Starter' : 'Backup',
                  (x.walkOn?'Walk-on · ':'')+(x.out ? 'Out ' + x.out + 'w' : 'Mood ' + x.m),
                ];
              }),
            )
          );
        }
        if (tab === 'Standings') {
          let c = F.sc || conf();
          return (
            `<label>Conference <select onchange="F.sc=this.value;render()">${[
              ...new Set(Object.values(CONF)),
            ]
              .sort()
              .map((v) => `<option ${v === c ? 'selected' : ''}>${v}</option>`)
              .join('')}</select></label><h3>${c}</h3>${G.champs?.[c]?'<p>Conference winner: '+teamLink(G.champs[c])+'</p>':''}` +
            tbl(
              ['Team', 'Conf', 'Pre-playoff', 'Power', 'Prestige', 'SOS'],
              table(c).map((x) => {
                let r = G.std[x.n];
                return [teamLink(x.n), r[0] + '-' + r[1], r[2] + '-' + r[3], teamPower(x), prestigeLabel(x), Math.round(strengthOfSchedule(x.n)*100)+'%'];
              }),
            ) +
            pollPage()
          );
        }
        if (tab === 'News')
          return (
            sel('nf', ['All', 'Game', 'Recruiting', 'Injury', 'National', 'Program'], 'Show') +
            G.news
              .filter((x) => F.nf === 'All' || x.tag === F.nf)
              .map(
                (x) =>
                  `<div class="c"><b>${x.tag}</b> <span class="d">${x.w > 12 ? 'Playoff' : 'Week ' + x.w}</span><br>${x.t}</div>`,
              )
              .join('')
          );
        return '';
      }
