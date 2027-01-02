// Career initialization, season setup and offseason orchestration.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function start(i) {
        scr = 'game';
        tab = 'Overview';
        SCHOOLS.forEach((x, k) => (x.coach = ORIG[k]));
        let p = SCHOOLS[i].p;
        F.trajectoryTeam='';F.programView='Programs';F.simRecruit=false;
        G = {
          s: i,
          coach: SCHOOLS[i].coach,
          year: 2027,
          roster: {},
          rosters: {},
          trust: 60,
          ad: 60,
          boost: 55,
          nil: 0,
          log: [],
          hist: [],
        };
        seedCoordinatorStaff(true);
        POS.forEach((k) => (G.roster[k] = cl(p + R(-9, 5))));
        newSeason();
      }
      function newSeason() {
        G.champs = null;
        G.bracket = null;
        delete G.finalStandings;
        init();
        let p = prestige(school());
        Object.assign(G, {
          week: 1,
          w: 0,
          l: 0,
          po: 0,
          done: false,
          event: null,
          lastEventType: null,
          eventWeeks: {},
          ap: 20,
          nil: +(p / 7 + G.boost / 20).toFixed(1),
        });
        G.leagueSchedule = makeSchedule();
        G.sched = G.leagueSchedule.map((week) => week.find((game) => game.includes(school().n)).find((n) => n !== school().n));
        G.results = Array.from({length: 12}, () => []);
        G.postseason = [];
        G.gameStats = newSeasonStats(G.year);
        G.gameSeed = Math.floor(Math.random()*4294967296);
        G.pollHistory = {};
        G.classRankHistory = {0:[]};
        F.classView='Rankings';F.historyWeek='Latest';F.historyTeam='All';F.crTeam='';F.depthView='Current';F.pg=0;F.recOpen=null;F.compareRecruits=[];F.comparePlayers=[];P=null;Q=null;
        G.fired = false;
        G.std = Object.fromEntries(SCHOOLS.map((x) => [x.n, [0, 0, 0, 0]]));
        G.news = [];
        G.sc = 0;
        F.sc = '';
        F.scheduleTeam = school().n;
        F.scoreWeek = 'Latest';
        ensureLeagueRosters();
        rate();
        captains();
        G.seasonGoal = seasonExpectation();
        G.pollHistory[0] = preseasonPoll().map(x=>x.n);
        G.rec = makeRecruits();
        G.log = ['Season ' + G.year + ' opens. The AD expects ' + goal() + ' wins.'];
        save();
        render();
      }

      // Shared calculations for season goals, team strength, and activity logs.
      const goal = () => G.seasonGoal ?? Math.max(2, Math.round(2 + (prestige(school()) - 35) / 9));
      function seasonExpectation() {
        const expected = G.leagueSchedule.reduce((sum, week) => {
          const [h, a] = week.find((pair) => pair.includes(school().n));
          return sum + winChance(school(), schoolByName(h === school().n ? a : h), h === school().n ? HOME_FIELD_POINTS : -HOME_FIELD_POINTS);
        }, 0);
        return Math.max(2, Math.min(11, Math.round(expected * .75 + (2 + (prestige(school()) - 35) / 9) * .25)));
      }

      function init() {
        if (!G) return;
        G.roster = G.roster || {};
        G.staff = G.staff || {};
        G.prestige = Object.fromEntries(SCHOOLS.map((team) => [team.n, prestige(team)]));
        G.prestigeChanges = G.prestigeChanges || {};
        G.recruitStrength = Object.fromEntries(SCHOOLS.map((team) => [team.n, recruitingStrength(team)]));
        G.recruitStrengthChanges = G.recruitStrengthChanges || {};
        if(!G.reputationHistory?.length)rememberReputation(G.done?'end':'baseline');
        G.hc = G.hc || {};
        G.tr = G.tr || { nat: 0, conf: [], awards: [], picks: [], riv: [0, 0] };
        SCHOOLS.forEach((x, i) => (x.coach = i===G.s?G.coach:(G.hc[i] || ORIG[i])));
        seedCoordinatorStaff();
        ensureLeagueRosters();
        for(const r of G.rec||[])if(r.st==='lost')r.of=0;
        rate();
        if(G.champs&&(G.done||G.week>12)) rememberConferenceWinners(G.year,G.champs,true);
      }

      function rememberSeasonResults() {
        G.seasonHistory ||= [];
        if(G.seasonHistory.some(e=>e.year===G.year))return;
        const ranks=new Map(classTable(true).map(row=>[row.x.n,row.n?row.rank:0])),
          playoff=new Set(G.bracket?.seeds||[]), totals=Object.fromEntries(SCHOOLS.map(t=>[t.n,[G.std[t.n][2],G.std[t.n][3],ranks.get(t.n),Number(playoff.has(t.n))]]));
        for(const [round,a,b,x,y] of G.postseason||[])if(round>0){totals[a][x>y?0:1]++;totals[b][y>x?0:1]++;}
        G.seasonHistory.push({year:G.year,teams:totals});
      }
      // Finalize a season, assign signees, and prepare the next year.
      function finish() {
        if (G.done) return;
        // Complete the national bracket even when the user misses the field or loses.
        if (!G.champs && G.week>=12) awardConferenceLeaders();
        if (!G.bracket) initBracket();
        while (G.bracket.round < 6) advanceBracket();
        let c = ratings(G.coach);
        G.done = true;
        G.event = null;
        G.lastEventType = null;
        G.eventWeeks = {};
        // Prioritize position shortages when closing out remaining offers.
        const initialNeeds=positionNeeds();
        G.rec.filter(signingDayEligible)
          .sort((a,b)=>Number(initialNeeds[b.pos].urgent)-Number(initialNeeds[a.pos].urgent)||
            initialNeeds[b.pos].need-initialNeeds[a.pos].need||b.rt-a.rt)
          .forEach(r=>{if(humanCanCommit(r))commitRecruit(r,school().n);});
        assignCpuRecruits();
        let signed = G.rec.filter((r) => r.st === 'won'),
          classLine = recordClass();
        let signingsBySchool = Object.fromEntries(SCHOOLS.map((team) => [team.n, []]));
        G.rec.forEach((r) => {
          if (r.committedTo && signingsBySchool[r.committedTo])
            signingsBySchool[r.committedTo].push(r);
        });
        let hon = honors(),
          left = [],
          grads = 0, replacedWalkOns=0;
        SCHOOLS.forEach((team) => {
          let teamSigned = signingsBySchool[team.n],
            dev = team.n === school().n ? c.dev : ratings(team.coach).dev,
            [players, transfers, graduates, replaced] = offseason(
              G.rosters[team.n] || [],
              teamSigned,
              dev,
              team,
            );
          G.rosters[team.n] = players;
          if (team.n === school().n) {
            left = transfers;
            grads = graduates;
            replacedWalkOns=replaced;
          }
        });
        G.players = G.rosters[school().n];
        rate();
        captains();
        if (G.champ) G.tr.nat++;
        let moves = carousel();
        makePortal();
        const regularWins=G.results?G.results.flat().filter(r=>(r[0]===school().n&&r[2]>r[3])||(r[1]===school().n&&r[3]>r[2])).length:Math.min(G.w,12);
        let diff = regularWins - goal();
        G.missedGoals=diff < -1 ? (G.missedGoals||0)+1 : 0;
        G.ad = cl(G.ad + diff * 3 + (G.champ ? 30 : 0));
        updatePrestige();
        updateRecruitingStrength();
        rememberReputation('end');
        rememberSeasonResults();
        G.hist.push(
          G.year +
            ' ' +
            school().n +
            ': ' +
            G.w +
            '-' +
            G.l +
            (G.champ ? ', national champions' : '') +
            ', ' +
            signed.length +
            ' signees',
        );
        G.report = [
          'National champion: ' + G.bracket.champ + '.',
          'Program prestige: ' + prestigeLabel(school()) + '.',
          'Recruiting strength: ' + recruitingStrengthLabel(school()) + '.',
          grads + ' players exhausted eligibility.',
          replacedWalkOns+' returning walk-ons released as scholarship players filled their places.',
          'Regular-season goal: ' + goal() + ' wins; achieved ' + regularWins + '.',
          conf() === 'Independent' ? '' : (G.champs?.[conf()]||table(conf())[0].n) + ' finished atop the ' + conf() + '.',
          'You signed ' +
            signed.length +
            ' recruits (' +
            signed.filter((r) => r.stars > 3).length +
            ' with four or more stars).',
          left.length ? 'Transferred out: ' + left.join(', ') + '.' : 'Nobody transferred.',
        ];
        if (G.trust < 30) {
          let old = G.coach;
          const candidate=market()[0];
          if(candidate){const extra=[];if(appointHeadCoach(school(),candidate.coach,new Set(),extra)){
            coordinatorCarousel(new Set([candidate.coach]),extra);moves.push(...extra);recordCoachMoves(extra);
          }}
          G.trust = 55;
          G.report.push(
            old +
              ' walked after the relationship broke down. ' +
              G.coach +
              ' is your new head coach.',
          );
        }
        G.report.push(classLine, ...hon, ...moves);
        for(const move of moves)post(move,'Program');
        post(classLine,'Recruiting');
        post('National champion: '+G.bracket.champ+'.','National');
        G.champ = false;
        G.fired = G.ad < 20 && (G.missedGoals>=2 || (prestige(school())>=80 && G.ad<15));
        G.cands = market();
        save();
        render();
      }

      function next() {
        rev = 'Summary';
        G.year++;
        newSeason();
      }
