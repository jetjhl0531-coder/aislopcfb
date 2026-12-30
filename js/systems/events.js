// Weekly program events and event decisions.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Present random program events and apply the selected consequences.
      function events() {
        let c = caps()[R(0, 3)],
          q = pick(G.rec.filter((r) => !r.st && r.t)) || G.rec[40],
          co = G.coach;
        return pick([
          {
            t: c.n + ', your ' + c.pos + ' captain, is unhappy with his NIL deal.',
            o: [
              ['Pay $0.8M', { nil: -0.8, cap: 18 }],
              ['Hold the line', { cap: -16, boost: 3 }],
            ],
          },
          {
            t: 'Head coach ' + co + ' wants final say on this class. You were hired to run it.',
            o: [
              ['Give up some control', { trust: 14, ad: -6 }],
              ['Keep control', { trust: -13, ad: 5 }],
            ],
          },
          {
            t: 'A major booster wants a voice in the depth chart.',
            o: [
              ['Hear him out', { nil: 1.2, trust: -12, cap: -5 }],
              ['Refuse politely', { boost: -12, trust: 9 }],
            ],
          },
          {
            t: 'Two starters got into it at practice and the locker room is split.',
            o: [
              ['Let the captains handle it', { cap: R(-12, 12) }],
              ['Call a team meeting', { ap: -3, cap: 7 }],
            ],
          },
          {
            t: 'The AD asks you to trim NIL spending.',
            o: [
              ['Return $0.7M', { nil: -0.7, ad: 10 }],
              ['Argue for the budget', { ad: -9, trust: 6 }],
            ],
          },
          {
            t: 'The family of ' + q.n + ' (' + q.pos + ') wants extra attention this week.',
            o: [
              ['Make the trip', { ap: -3, rid: G.rec.indexOf(q), r: 15 }],
              ['Send your regrets', { rid: G.rec.indexOf(q), r: -10 }],
            ],
          },
        ]);
      }
      // Resolve event choices, run games, and advance the season.
      function choose(i) {
        let e = G.event.o[i][1];
        G.nil = Math.max(0, +(G.nil + (e.nil || 0)).toFixed(1));
        G.ap = Math.max(0, G.ap + (e.ap || 0));
        ['trust', 'ad', 'boost'].forEach((k) => (G[k] = cl(G[k] + (e[k] || 0))));
        if (e.cap) caps().forEach((c) => (c.m = cl(c.m + e.cap)));
        if (e.r) G.rec[e.rid].me = cl(G.rec[e.rid].me + e.r);
        G.event = null;
        save();
        render();
      }
