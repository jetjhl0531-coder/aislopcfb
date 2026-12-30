// Offseason transfer portal and player acquisition.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Generate transfer-portal players and resolve recruiting pitches.
      function makePortal() {
        G.tp = 8;
        G.portal = Array.from({ length: 24 }, () => {
          let p = prestige(school()),
            yr = R(2, 5);
          return {
            n: name(),
            pos: pick(POS),
            yr,
            age: 17 + yr,
            seasonsUsed: yr - 1,
            approvedWaiverSeasons: 0,
            ovr: Math.min(96, R(p - 12, p + 6)),
            w: R(0, 3),
            from: pick(near().slice(0, 40)).n,
            h: pick(BAG).c,
            s: '',
          };
        }).sort((a, b) => b.ovr - a.ovr);
      }
      const transferRoom = (x) =>
        G.players.length < ROSTER_LIMIT ||
        G.players.some((p) => p.walkOn && eligible(p) && p.ovr < x.ovr);
      function pitch(i, k) {
        let x = G.portal[i];
        if (!G.tp || x.s || !transferRoom(x)) return;
        G.tp--;
        let ch = (k === x.w ? 0.7 : 0.15) + (prestige(school()) - x.ovr) / 60 + boost('REC', 65, 100);
        if (Math.random() < ch) {
          x.s = 'Signed';
          if (G.players.length >= ROSTER_LIMIT) {
            let cut = G.players
              .map((p, i) => [p, i])
              .filter(([p]) => p.walkOn && p.ovr < x.ovr)
              .sort((a, b) => a[0].ovr - b[0].ovr)[0];
            if (!cut) {
              x.s = 'No roster spot';
              save();
              return render();
            }
            G.players.splice(cut[1], 1);
          }
          G.players.push({
            id: playerId(),
            n: x.n,
            pos: x.pos,
            yr: x.yr,
            age: x.age,
            seasonsUsed: x.seasonsUsed,
            approvedWaiverSeasons: x.approvedWaiverSeasons,
            ovr: x.ovr,
            h: x.h,
            w: x.w,
            m: 72,
            out: 0,
            known: 1,
          });
          G.players.sort((a, b) => b.ovr - a.ovr);
          rate();
          captains();
        } else x.s = 'Said no';
        save();
        render();
      }
