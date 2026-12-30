// Coaching ratings, staff, job market, and management actions.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Derive coach ratings and set up dynasties or new seasons.
      const ratings = (c) => {
        let h = [...c].reduce((a, x) => a + x.charCodeAt(0), 0),
          p = BASE[c] || 72;
        return { rec: cl(p + (h % 11) - 5), dev: cl(p + (h % 13) - 6), game: cl(p + (h % 7) - 3) };
      };

      const budget = () => +(prestige(school()) / 9).toFixed(1),
        spent = () => Object.values(G.staff).reduce((a, x) => a + x.c, 0),
        boost = (k, base, div) => (G.staff[k] ? Math.round((G.staff[k].r - base) / div) : 0);
      const price = (r) => +((r - 55) / 10).toFixed(1);
      // Staff administration, coaching history, awards, and job changes.
      function hireStaff(k, n, r) {
        if (spent() - (G.staff[k] ? G.staff[k].c : 0) + price(r) > budget()) return;
        G.staff[k] = { n, r, c: price(r) };
        save();
        render();
      }

      function carousel() {
        let out = [],
          rec = (x) => G.std[x.n],
          set = (x, c) => {
            let i = SCHOOLS.indexOf(x);
            G.hc[i] = x.coach = c;
          },
          used = () => SCHOOLS.map((x) => x.coach),
          coord = () =>
            pick(
              (POOL.OC + ',' + POOL.DC)
                .split(',')
                .map((e) => e.split(':')[0])
                .filter(
                  (n) => !used().includes(n) && !Object.values(G.staff).some((c) => c.n === n),
                ),
            );
        let fired = shuffle(
          SCHOOLS.filter((x) => x.n !== school().n && prestige(x) >= 58 && rec(x)[2] <= 4),
        ).slice(0, 8);
        fired.forEach((x) => {
          let old = x.coach,
            from = pick(
              SCHOOLS.filter((y) => y.n !== school().n && prestige(y) < prestige(x) - 8 && rec(y)[2] >= 9),
            ),
            n = from && Math.random() < 0.6 ? from.coach : coord();
          if (!n) return;
          if (from && n === from.coach) {
            let c = coord();
            if (!c) return;
            set(from, c);
          }
          set(x, n);
          out.push(x.n + ' fires ' + old + ', hires ' + n + '.');
        });
        Object.keys(G.staff).forEach((k) => {
          if (G.w >= 10 && Math.random() < 0.3) {
            out.push(G.staff[k].n + ' is poached from your staff.');
            delete G.staff[k];
          }
        });
        G.offers =
          G.w >= goal() + 2
            ? fired
                .filter((x) => prestige(x) >= prestige(school()) - 4)
                .slice(0, 2)
                .map((x) => x.n)
            : [];
        return out;
      }
      function takeJob(n) {
        G.hc[G.s] = G.coach;
        G.s = SCHOOLS.findIndex((x) => x.n === n);
        G.coach = school().coach;
        Object.assign(G, {
          trust: 60,
          ad: 60,
          boost: 55,
          staff: {},
          players: null,
          offers: [],
          fired: false,
          missedGoals: 0,
          year: G.year + 1,
        });
        newSeason();
        openTab('Overview');
      }

      // Resolve staff, booster, coach, and other program-management actions.
      function manage(k) {
        let cost = k === 'boost' ? 3 : 2;
        if (G.ap < cost) return;
        G.ap -= cost;
        if (k === 'coach') {
          G.trust = cl(G.trust + 9);
          say('You and ' + G.coach + ' align on the plan.');
        }
        if (k === 'ad') {
          G.ad = cl(G.ad + 6);
          say('Lunch with the AD goes well.');
        }
        if (k === 'boost') {
          let v = +(0.3 + G.boost / 100).toFixed(1);
          G.nil += v;
          G.boost = cl(G.boost + 4);
          say('Booster dinner raises ' + money(v) + '.');
        }
        if (k[0] === 'p') {
          let c = caps()[k[1]];
          c.m = cl(c.m + R(8, 15));
          say('One-on-one with ' + c.n + ' helps.');
        }
        save();
        render();
      }

      // Show coaching openings and process job offers.
      function market() {
        return shuffle(
          SCHOOLS.filter(
            (s) => s.coach !== G.coach && prestige(s) <= Math.max(72, prestige(school()) + (G.w >= 10 ? 6 : -3)),
          ),
        ).slice(0, 3);
      }
      function hire(i) {
        let s = G.cands[i];
        G.coach = s.coach;
        G.trust = 60;
        G.ad = cl(G.ad - 5);
        G.players.forEach((x) => (x.m = cl(x.m - (x.w === 3 ? 15 : 5))));
        next();
      }
