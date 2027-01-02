// Win odds, game results, weekly simulation, news, and injuries.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      const rosterMorale = (roster) => {
        let active = roster.filter(eligible);
        return active.length ? cl(active.reduce((a, x) => a + x.m, 0) / active.length) : 0;
      };
      const morale = () => rosterMorale(G.players);
      // Named coordinators have identity-based game and development ratings.
      // For a vacancy the head coach covers it with a small efficiency penalty.
      const coordinatorRating = (team,role,coach=ratings(team.n===school().n?G.coach:team.coach)) => {
        const c=staffFor(team)?.[role];
        return c ? c.r : Math.max(55,proxyCoordinatorRating(coach)-4);
      };
      const coordinatorDevelopment = (team,role) =>
        Math.max(0,Math.min(1,Math.round(((G.coachProfiles?.[staffFor(team)?.[role]?.n]?.dev??coordinatorRating(team,role))-75)/15)));
      const HOME_FIELD_POINTS=2.5, WIN_VARIANCE=9;
      function teamPowerBreakdown(team) {
        const managed=team.n===school().n, roster=managed?G.players:G.rosters?.[team.n];
        if(!Array.isArray(roster))return {power:prestige(team)};
        const coach=ratings(managed?G.coach:team.coach);
        // Lineup slots, rather than giving the seven position groups equal
        // weight; QB counts three times. The next unit matters for depth.
        const units=Object.fromEntries(POS.map(pos=>[pos,{count:0,starter:0,depth:0}]));
        let moodSum=0,activeCount=0;
        for(const player of roster) {
          if(!eligible(player))continue;
          moodSum+=player.m;activeCount++;
          if(player.out)continue;
          const unit=units[player.pos], n=N[player.pos];
          if(unit.count<n)unit.starter+=player.ovr;
          else if(unit.count<2*n)unit.depth+=player.ovr;
          unit.count++;
        }
        let starterSum=0,depthSum=0,weight=0;
        for(const pos of POS) {
          const n=N[pos],w=pos==='QB'?3:n,unit=units[pos];
          starterSum+=w*((unit.starter+Math.max(0,n-unit.count)*50)/n);
          depthSum+=w*((unit.depth+Math.max(0,n-Math.max(0,unit.count-n))*50)/n);
          weight+=w;
        }
        const starters=starterSum/weight, depth=depthSum/weight,
          rosterRating=.82*starters+.18*depth,
          coordinator=(coordinatorRating(team,'OC',coach)+coordinatorRating(team,'DC',coach))/2,
          staffEffect=(coordinator-70)*.08,
          moraleEffect=((activeCount?cl(moodSum/activeCount):0)-65)*.06,
          trustEffect=((managed?G.trust:70)-70)*.04;
        return {starters,depth,rosterRating,coach:coach.game,coordinator,staffEffect,moraleEffect,trustEffect,
          power:cl(.8*rosterRating+.2*coach.game+staffEffect+moraleEffect+trustEffect)};
      }
      const teamPower=team=>teamPowerBreakdown(team).power;
      const power = () => teamPower(school());
      const powerWinChance=(a,b,homeEdge=0)=>1/(1+Math.exp(-(a-b+homeEdge)/WIN_VARIANCE));
      const winChance = (a,b,homeEdge=0)=>powerWinChance(teamPower(a),teamPower(b),homeEdge);
      const beat = (a, b, homeEdge = 0) => Math.random() < winChance(a, b, homeEdge);

      // Simulate regular-season results and generate recaps, news, and injuries.
      function mark(t, win, isConf) {
        let r = G.std[t];
        r[win ? 2 : 3]++;
        if (isConf) r[win ? 0 : 1]++;
      }
      function around(opp) {
        const others = SCHOOLS.filter((x) => x.n !== school().n && x.n !== opp.n),
          upsets = [], leftovers = [];
        function game(a, b) {
          const aPower = teamPower(a), bPower = teamPower(b),
            chance = powerWinChance(aPower,bPower,HOME_FIELD_POINTS),
            match=buildGame("regular",G.week,a.n,b.n,HOME_FIELD_POINTS,[aPower,bPower]),
            aWon=match.scores[0]>match.scores[1], win = aWon ? a : b, lose = aWon ? b : a,
            isConf = CONF[a.n] !== 'Independent' && CONF[a.n] === CONF[b.n];
          mark(win.n, true, isConf);
          mark(lose.n, false, isConf);
          if(G.leagueSchedule) G.results[G.week-1].push([a.n,b.n,...match.scores]);
          recordGame(match);
          moods(aWon,a,chance);moods(!aWon,b,1-chance);
          const gap = aWon ? bPower - aPower : aPower - bPower;
          if (gap > 9) upsets.push([gap, win.n, lose.n]);
        }
        if(G.leagueSchedule) {
          for(const [a,b] of G.leagueSchedule[G.week-1]) if(a!==school().n&&b!==school().n) game(schoolByName(a),schoolByName(b));
        } else if (G.week >= 5) {
          [...new Set(Object.values(CONF))].forEach((c) => {
            const teams = shuffle(others.filter((x) => CONF[x.n] === c));
            if (c === 'Independent') return leftovers.push(...teams);
            while (teams.length > 1) game(teams.pop(), teams.pop());
            leftovers.push(...teams);
          });
        } else leftovers.push(...others);
        // Cross-conference games fill open dates; a single unmatched team has a bye.
        shuffle(leftovers);
        while (leftovers.length > 1) {
          const a = leftovers.pop(), index = leftovers.findIndex((b) => CONF[b.n] !== CONF[a.n]);
          const b = index < 0 ? leftovers.pop() : leftovers.splice(index, 1)[0];
          game(a, b);
        }
        upsets.sort((a, b) => b[0] - a[0]).slice(0, 2)
          .forEach((u) => post('Upset: ' + u[1] + ' knocks off ' + u[2] + '.', 'National'));
      }

      function post(t, tag) {
        G.news.unshift({ w: G.week, t, tag });
        G.news.length = Math.min(G.news.length, 80);
      }
      function recap(win, a, b, opp, game) {
        game ||= buildGame('regular',G.week,school().n,opp.n);
        [a,b]=game.scores;win=a>b;
        const box=reduceGameEvents(game),lines=[];
        const leaders=(pos,stat)=>Object.entries(box.players)
          .filter(([id,row])=>game.participants[id][1]===school().n&&pos.includes(game.participants[id][2])&&row[GS[stat]]>0)
          .sort((a,b)=>b[1][GS[stat]]-a[1][GS[stat]])[0];
        for(const [pos,stat,verb] of [[['QB'],'passYds',' threw for '],[['RB'],'rushYds',' ran for '],
          [['WR'],'catches',' had '],[['DL','LB','DB'],'tackles',' made ']]) {
          const top=leaders(pos,stat);
          if(top)lines.push(game.participants[top[0]][0]+verb+top[1][GS[stat]]+
            (stat==='catches'?' catches':stat==='tackles'?' tackles':' yards'));
        }
        post((win?school().n+' beats ':school().n+' falls to ')+opp.n+' '+a+'-'+b+
          '.'+(lines.length?' '+lines.join(', ')+'.':''),'Game');
      }
      function injuries() {
        function tick(roster, managed) {
          roster.filter(eligible).forEach((x) => {
            if (x.out) {
              if (!--x.out && managed) post(x.n + ' (' + x.pos + ') is cleared to return.', 'Injury');
            } else if (Math.random() < 0.012) {
              x.out = R(1, 3);
              if (managed) post(
                x.n + ' (' + x.pos + ') is out ' + x.out + ' week' + (x.out > 1 ? 's' : '') + '.',
                'Injury',
              );
            }
          });
        }
        tick(G.players, true);
        SCHOOLS.filter((team) => team.n !== school().n &&
          (G.week <= 13 || G.bracket?.seeds.includes(team.n)))
          .forEach((team) => tick(G.rosters[team.n], false));
        rate();
      }
      function weekNews() {
        const t = recordPoll();
        const i = t.findIndex((x) => x.n === school().n);
        post(
          'Poll: ' +
            t[0].n +
            ' is No. 1. ' +
            (i < 0 ? school().n + ' is unranked.' : school().n + ' is No. ' + (i + 1) + '.'),
          'National',
        );
        post(table(conf())[0].n + ' leads the ' + conf() + '.', 'National');
        if (G.week === 6 || G.week === 10) {
          let ct = classTable(), m = ct.find((r) => r.x.n === school().n);
          post('Class rankings: ' + ct[0].x.n + ' leads the current class rankings (' + ct[0].pts + ' points). ' + school().n + (m.n ? ' is No. ' + m.rank : ' has no commitments yet') + '.', 'Recruiting');
        }
      }

      let simMode=null,simStop=false,simProgress={done:0,total:1};
      async function simulateGames(mode, autoRecruit=false) {
        if(simMode||watchState||G.done) return;
        simMode=mode;simStop=false;simProgress={done:0,total:Math.max(1,Math.max(0,13-G.week)+(mode==='regular'?0:G.week<=12?5:Math.max(0,6-(G.bracket?.round||1))))};render();
        let lastRecruitWeek=0;
        try {
          for(let guard=0;guard<25&&!G.done&&!simStop&&(mode!=='regular'||G.week<=12);guard++) {
            if(G.event) {
              const choice=G.event.o.findIndex(([,e])=>G.nil+(e.nil||0)>=0&&G.ap+(e.ap||0)>=0);
              if(choice<0) break;
              choose(choice);
            }
            if(autoRecruit&&G.week<=12&&G.week!==lastRecruitWeek){lastRecruitWeek=G.week;simulateAutoRecruit();}
            const beforeGames=G.w+G.l;play();
            simProgress.done=Math.min(simProgress.total,simProgress.done+G.w+G.l-beforeGames);if(G.done)simProgress.total=simProgress.done;render();
            await new Promise(resolve=>setTimeout(resolve,0));
          }
        } finally {simMode=null;render();}
      }
      function requestSim(mode) {
        if(confirm('Simulate '+(mode==='regular'?'the remaining regular season':'the rest of the season')+
          '? Events use the first affordable choice. '+(F.simRecruit?'Auto recruiting may spend up to 14 actions per regular-season week, using NIL as needed.':'No extra recruiting actions.')+' No automatic personnel actions.')) simulateGames(mode,F.simRecruit);
      }
      // Preparation is deterministic and has no recruiting, result or RNG side effects.
      function prepareManagedGame(){
        const po=G.week>12,oppName=po?nextPlayoffOpp():G.sched[G.week-1],opp=schoolByName(oppName);
        if(!opp)return null;
        const fixture=scheduledGame(school().n),home=!po&&(fixture?fixture[0]===school().n:G.week%2),
          edge=po?0:home?HOME_FIELD_POINTS:-HOME_FIELD_POINTS,
          powers=[teamPower(school()),teamPower(opp)],chance=powerWinChance(...powers,edge),
          game=buildGame(po?'playoff':'regular',po?G.bracket.round:G.week,school().n,opp.n,edge,powers);
        return {po,opp,fixture,home,chance,game};
      }
      function ensurePlayableRoster(){
        if(!G.players.some(x=>!eligible(x)))return true;
        G.players=completeRoster(G.players.filter(eligible),school());
        G.rosters[school().n]=G.players;rate();captains();save();render();return false;
      }
      function play(prepared=null) {
        if(G.done||G.event||watchState||!ensurePlayableRoster())return;
        const match=prepared||prepareManagedGame();
        if(!match)return;
        const {po,opp,fixture,home,chance,game:managedGame}=match;
        if(managedGame.year!==G.year||managedGame.week!==(po?G.bracket.round:G.week)||
           managedGame.teams[0]!==school().n||managedGame.teams[1]!==opp.n||
           Object.hasOwn(G.gameStats?.games||{},gameKey(managedGame.phase,managedGame.week,...managedGame.teams)))return;
        const [a,b]=managedGame.scores,win=a>b;
        recordGame(managedGame,true);
        win ? G.w++ : G.l++;
        let lg = !po && conf() !== 'Independent' && CONF[opp.n] === conf();
        if (!po) {
          mark(school().n, win, lg);
          mark(opp.n, !win, lg);
          if(fixture) G.results[G.week-1].push([...fixture,home?a:b,home?b:a]);
          around(opp);
          moods(!win,opp,1-chance);
        }
        if (opp.n === RIV[school().n]) G.tr.riv[win ? 0 : 1]++;
        recap(win,a,b,opp,managedGame);
        say(
          (po ? playoffRoundName(G.bracket.round)+': ' : 'Week ' + G.week + ': ') +
            (win ? 'W ' : 'L ') +
            (a + '-' + b) +
            ' vs ' +
            opp.n,
          'Game',
        );
        G.ad = cl(G.ad + (win ? 2+(1-chance)*3 : -(1+chance*3)));
        G.boost = cl(G.boost + (win ? 2 : -3));
        moods(win,school(),chance);
        if(!po)simulateRecruitingWeek(win);
        if(!po)G.rec.forEach((r) => {
          if (r.st) return;
          if (r.t && !r.ni && !r.st && G.week > 6 && r.them > r.me + 30 && Math.random() < 0.3) {
            r.ni = 1;
            say(r.n + ' tells you he is no longer interested.', 'Recruiting');
          }
          if (readyForHumanCommit(r) && humanCanCommit(r)) {
            commitRecruit(r, school().n);
            say(r.n + ' verbally commits to you!');
          }
        });
        if(!po) {
          const count=assignCpuRecruits(true);
          if(count) post(count+' recruits committed to other programs this week.','Recruiting');
        }
        recordClassPoll();
        if (po) {
          advanceBracket(managedGame);
          if (!win) return finish();
          G.po++;
          if (G.bracket.round > 5) {
            G.champ = true;
            return finish();
          }
        } else if (G.week === 12) {
          awardConferenceLeaders();
          weekNews();
          let k = field().findIndex((x) => x.n === school().n);
          initBracket();
          if (k < 0) return finish();
          if (k < 8) advanceBracket();
          G.rounds = k < 8 ? 4 : 5;
          post(
            school().n +
              ' makes the playoff as the No. ' +
              (k + 1) +
              ' seed' +
              (k < 8 ? ' with a first-round bye.' : '.'),
            'National',
          );
        }
        if (!po && G.week!==12) weekNews();
        G.week++;
        injuries();
        G.ap = 20;
        G.event = Math.random() < 0.6 ? events() : null;
        save();
        render();
      }
