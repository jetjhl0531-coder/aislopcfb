// Home, dashboard, navigation, active game, and season review rendering.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function go(x) {
        scr = x;
        if (x === 'game') tab = 'Overview';
        P = null;
        render();
        scrollTo(0, 0);
      }
      // Home screen, dynasty tabs, and overview dashboard.
      function homePage() {
        let live = G && !G.fired;
        app.innerHTML = `<header style="${live ? paint(school()) : 'background:var(--ink);color:var(--bg)'};padding:28px 18px;border-radius:6px;border-bottom:8px double"><h1 style="font-size:52px;margin:0">War Room</h1><p>College football GM. Build the roster, keep the building together, win it all.</p></header><p>${live ? btn("go('game')", 'Continue: ' + school().n + ' ' + G.year + ', ' + G.w + '-' + G.l, 0, 'main') : ''}${btn("go('pick')", 'New dynasty', 0, live ? '' : 'main')}${btn('exportSave()', 'Export save', !G)} ${btn('pickImport()', 'Import save')} ${themePicker()}</p>${saveMsg ? '<p class="d">' + saveMsg + '</p>' : ''}${live ? '<p class="d">Starting a new dynasty replaces this one and its career history.</p>' : ''}
<h2>How to play</h2><div class="grid">${[
          [
            'Recruit',
            'Add players to your board, call them, offer a scholarship, then pitch and host visits.',
          ],
          ['Manage people', 'Keep your coach, captains, boosters and athletic director on side.'],
          [
            'Set the lineup',
            'Move players up the depth chart. Your starters decide your strength.',
          ],
          [
            'Play the season',
            'Play week by week, earn one of 24 playoff spots, then reload for next year.',
          ],
        ]
          .map(([t, d]) => `<div class="c"><h3>${t}</h3>${d}</div>`)
          .join('')}</div>${G && G.hist.length ? '<h2>Career</h2>' + G.hist.join('<br>') : ''}`;
      }
      function openTab(t) {
        let recruitingViews = {
          Rankings: 'All recruits',
          Suggested: 'Suggested',
          'My board': 'My board',
        };
        if (recruitingViews[t]) {
          tab = 'Recruiting';
          F.recruitingView = recruitingViews[t];
        } else tab = t;
        P = null;
        Q = null;
        render();
        scrollTo(0, 0);
      }
      function overview() {
        let classes=classTable(), my=classes.find(c=>c.x.n===school().n),
          board = G.rec.filter((r) => r.t),
          won = G.rec.filter((r) => r.st === 'won').length,
          me = school().n,
          r = G.std[me],
          c = conf(),
          place = table(c).findIndex((x) => x.n === me) + 1,
          rank = rankOf(me),
          qb = starters('QB')[0],
          best = [...G.players].sort((a, b) => b.ovr - a.ovr)[0],
          hurt = G.players.filter((x) => x.out).length,
          sad = [...caps()].sort((a, b) => a.m - b.m)[0];
        return (
          returningSummary()+'<div class="grid">' +
          [
            [
              'Recruiting',
              G.rec.length + ' recruits; board ' + board.length + '/' + BOARD_LIMIT + '.',
              won + ' committed; ' + G.rec.filter((x) => x.of).length + ' of 40 active offers.',
            ],
            [
              'Class rankings',
              my.n ? 'Your class: No. ' + my.rank + ' of ' + SCHOOLS.length + (G.done ? '.' : ' (current commitments).') : 'Your class: Not ranked (no commits).',
              my.pts + ' points; top class: ' + (classes[0].n ? classes[0].x.n : 'None yet') + '.',
            ],
            [
              'Relationships',
              'Coach trust ' + G.trust + ', AD ' + G.ad + ', boosters ' + G.boost + '.',
              'Lowest captain mood: ' + sad.n + ' (' + sad.m + ').',
            ],
            [
              'Locker room',
              G.players.filter((x) => x.m < 35).length + ' players at risk of transferring.',
              'Team morale ' + morale() + '.',
            ],
            [
              'Depth chart',
              'Team power ' + Math.round(power()) + ', morale ' + morale() + '.',
              qb ? 'Starting QB: ' + qb.n + ' (' + qb.ovr + ').' : 'No healthy starting QB.',
            ],
            [
              'Roster',
              G.players.length + ' players, ' + hurt + ' injured.',
              'Best player: ' + best.n + ', ' + best.pos + ' ' + best.ovr + '.',
            ],
            [
              'Standings',
              r[0] + '-' + r[1] + ' in conference play.',
              (c === 'Independent' ? 'Independent' : 'No. ' + place + ' in the ' + c) +
                ', ' +
                (rank ? 'ranked No. ' + rank : 'unranked') +
                '.',
            ],
            [
              'Playoff',
              ((k) =>
                k < 0
                  ? 'Projected out of the 24-team field.'
                  : 'Projected No. ' + (k + 1) + ' seed.')(field().findIndex((x) => x.n === me)),
              'Updates every week.',
            ],
            [
              'Staff',
              Object.keys(G.staff).length + ' of 3 jobs filled.',
              '$' + (budget() - spent()).toFixed(1) + 'M staff budget open.',
            ],
            ['Trophies', G.tr.nat + ' national titles.', 'Conference winners and career history.'],
            ['Scoreboard', 'League-wide weekly scores.', 'View schedules and playoff results.'],
            ['Development', 'Latest offseason rating changes.', 'See returning starters.'],
            [
              'News',
              G.news.length + ' stories this season.',
              G.news[0] ? G.news[0].t : 'Nothing yet.',
            ],
          ]
            .map(
              ([t, a, b]) =>
                `<div class="c"><h3>${t}</h3><p>${a}<br><span class="d">${b}</span></p>${btn(`openTab('${t}')`, 'Open ' + t.toLowerCase())}</div>`,
            )
            .join('') +
          '</div>'
        );
      }

      // Route the active screen and render its current game state.
      function render() {
        applyTheme();
        renderRanks=null;
        if(simMode) {
          app.innerHTML='<h2>Simulating '+school().n+' · '+G.year+'</h2><p>'+
            (G.done?'Finalizing season':G.week<=12?'Week '+G.week:'Playoff round '+G.bracket.round)+' · '+G.w+'–'+G.l+'</p>'+
            btn('simStop=true;render()',simStop?'Stopping…':'Stop after current game',simStop);
          return;
        }
        if (scr === 'home') return homePage();
        if (scr === 'pick' || !G) {
          app.innerHTML =
            btn("go('home')", 'Home') + themePicker()+
            '<h1>Choose your program</h1><p>You are the new GM. You run recruiting, keep the coach, captains, boosters and AD on your side, and decide who leads the team. Coach names are real. Players, ratings and events are fictional.</p>' +
            sel('sort', ['name', 'conference', 'prestige', 'recruiting strength', 'state'], 'Sort by') +
            sel('conf', ['All', ...[...new Set(Object.values(CONF))].sort()], 'Conference') +
            '<input placeholder="Search school or coach" aria-label="Search school or coach" oninput="find(this.value)"><div class="grid">' +
            SCHOOLS.map((s, i) => [s, i])
              .filter(([s]) => F.conf === 'All' || CONF[s.n] === F.conf)
              .sort(
                ([a], [b]) =>
                  (F.sort === 'conference'
                    ? CONF[a.n].localeCompare(CONF[b.n])
                    : F.sort === 'prestige'
                      ? b.p - a.p
                      : F.sort === 'recruiting strength'
                        ? initialRecruitingStrength(b) - initialRecruitingStrength(a)
                        : F.sort === 'state'
                          ? HOME[a.n].localeCompare(HOME[b.n])
                          : 0) || a.n.localeCompare(b.n),
              )
              .map(
                ([s, i]) =>
                  `<button style="${paint(s)}" data-q="${(s.n + ' ' + s.coach).toLowerCase()}" onclick="start(${i})"><b>${s.n}</b><br>${s.coach}<br>${CONF[s.n]}, ${HOME[s.n]}, prestige ${s.p}<br>Recruiting strength ${initialRecruitingStrength(s)}</button>`,
              )
              .join('') +
            '</div>';
          return;
        }
        renderRanks=pollNames();
        let c = ratings(G.coach),
          h = `<header style="${paint(school())};padding:2px 14px;border-radius:6px;border-bottom:8px double"><h1>${rankOf(school().n)?'#'+rankOf(school().n)+' ':''}${school().n} ${G.year}: ${G.w}-${G.l}</h1></header><div class="row">${themePicker()}</div><p>Program prestige ${prestigeLabel(school())} · Recruiting strength ${recruitingStrengthLabel(school())} · Team power ${power()}<br>Head coach ${G.coach}. Recruiting ${c.rec}, development ${c.dev}, game day ${c.game}.</p>`;
        if (G.done) {
          h += `<h2>Season review</h2>${G.report.map((t) => '<p>' + t + '</p>').join('')}<p>AD confidence: ${G.ad}</p>`;
          h +=
            btn("rev='Summary';render()", 'Summary') +
            ['Portal', 'Staff', 'Classes', 'Trophies', 'Programs', 'Schedule', 'Scoreboard', 'Development']
              .map((t) => btn(`rev='${t}';render()`, t, 0, rev === t ? 'on' : ''))
              .join('');
          if (rev !== 'Summary') {
            app.innerHTML =
              btn("go('home')", 'Home') +
              h +
              (rev === 'Portal' ? portalPage() : rev === 'Staff' ? staffPage() : rev === 'Classes' ? classPage() : rev === 'Programs' ? programsPage() : rev === 'Schedule' ? schedulePage() : rev === 'Scoreboard' ? scoreboardPage() : rev === 'Development' ? developmentPage() : trophies());
            return;
          }
          if (G.offers && G.offers.length)
            h +=
              '<h3>Job offers</h3>' +
              G.offers.map((n) => btn(`takeJob('${esc(n)}')`, 'Become GM at ' + n)).join('');
          if (G.fired)
            h +=
              '<h3>The AD has let you go.</h3>' +
              btn("go('pick')", 'Start a new career', 0, 'main');
          else
            h +=
              btn('next()', 'Keep ' + G.coach, 0, 'main') +
              '<h3>Or make a coaching change</h3>' +
              G.cands
                .map((s, i) => {
                  let q = ratings(s.coach);
                  return btn(
                    `hire(${i})`,
                    `Hire ${s.coach} from ${s.n} (rec ${q.rec}, dev ${q.dev}, game ${q.game})`,
                  );
                })
                .join('');
          app.innerHTML = btn("go('home')", 'Home') + h + '<h3>Career</h3>' + G.hist.join('<br>');
          return;
        }
        h += `<div class="row"><b>${G.week > 12 ? 'Playoff round ' + G.bracket.round + ' vs ' + nextPlayoffOpp() : 'Week ' + G.week + (scheduledGame(school().n)?.[1]===school().n?' at ':' vs ') + G.sched[G.week - 1]}</b><span>Actions ${G.ap}/20</span><span>NIL ${money(G.nil)}</span><span>Goal ${goal()} wins</span>${btn('play()', 'Play game', G.event, 'main')}</div>`;
        h+=gamePreview()+ '<p>'+ (G.week<=12?btn("requestSim('regular')",'Sim regular season'): '')+
          btn("requestSim('season')",'Sim to season end')+' <label><input type="checkbox" '+(F.simRecruit?'checked':'')+' onchange="F.simRecruit=this.checked;render()"> Auto recruit (up to 14 AP/week)</label></p>';
        if (G.event)
          h += `<div class="c"><h3>Decision needed</h3><p>${G.event.t}</p>${G.event.o.map((o, i) => btn(`choose(${i})`, o[0], (o[1].nil < 0 && G.nil < -o[1].nil) || (o[1].ap < 0 && G.ap < -o[1].ap))).join('')}</div>`;
        h +=
          '<p>' +
          [
            'Overview',
            'Recruiting',
            'Class rankings',
            'Locker room',
            'Relationships',
            'Depth chart',
            'Roster',
            'League rosters',
            'Programs',
            'Standings',
            'Schedule',
            'Scoreboard',
            'Development',
            'Playoff',
            'Staff',
            'Trophies',
            'News',
          ]
            .map((t) => btn(`tab='${t}';P=null;Q=null;render()`, t, 0, t === tab ? 'on' : ''))
            .join('') +
          '</p>';
        if (tab === 'Recruiting') h += recruiting();
        if (tab === 'Relationships') {
          let card = (t, v, k, l, cost, note) =>
            `<div class="c"><b>${t}</b> ${v}${bar(v)}<p class="d">${note}</p>${btn(`manage('${k}')`, l + ' (' + cost + ')', G.ap < cost)}</div>`;
          h +=
            '<div class="grid">' +
            card(
              'Trust with ' + G.coach,
              G.trust,
              'coach',
              'Strategy meeting',
              2,
              'Drives visits and game day. Below 30, he leaves.',
            ) +
            card(
              'AD confidence',
              G.ad,
              'ad',
              'Lunch',
              2,
              'Repeated missed goals and confidence below 20 can cost your job; elite programs may act sooner.',
            ) +
            card('Boosters', G.boost, 'boost', 'Dinner', 3, 'Raises NIL money now and next year.') +
            caps()
              .map((p, i) =>
                card(
                  p.n + ', ' + p.pos + ' captain',
                  p.m,
                  'p' + i,
                  'Meet',
                  2,
                  "Below 35 at season's end, eligible returners transfer.",
                ),
              )
              .join('') +
            '</div>';
        }
        h +=
          tab === 'Staff'
            ? staffPage()
            : tab === 'Class rankings'
              ? classPage()
              : tab === 'Trophies'
                ? trophies()
              : tab === 'Overview'
                ? overview()
                : tab === 'Locker room'
                  ? locker()
                  : program();
        if (tab !== 'News' && tab !== 'Overview')
          h += '<h3>Latest</h3>' + G.log.slice(0, 3).map(line=>line.includes(': W ')?'<span class="result-win">'+line+'</span>':line.includes(': L ')?'<span class="result-loss">'+line+'</span>':line).join('<br>');
        h += '<p>' + btn("go('home')", 'Home') + '</p>';
        app.innerHTML = h;
        document.documentElement.style.setProperty('--blue', school().col);
      }
