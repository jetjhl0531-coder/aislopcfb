// Player honors and draft awards.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function honors() {
        let out = [],
          y = G.year,
          star = G.players.filter(eligible)
            .sort((a, b) => b.ovr - a.ovr)
            .find((x) => ['QB', 'RB', 'WR'].includes(x.pos) && starts(x));
        if (star && star.ovr >= 93 && G.w >= 11) {
          G.tr.awards.push(y + ' Heisman: ' + star.n);
          out.push(star.n + ' wins the Heisman.');
        }
        let aa = G.players.filter((x) => eligible(x) && x.ovr >= 94 && starts(x));
        aa.forEach((x) => G.tr.awards.push(y + ' All-American: ' + x.n + ', ' + x.pos));
        if (aa.length) out.push(aa.length + ' All-American(s).');
        let d = G.players
          .filter((x) => eligible(x) && x.yr >= 4 && x.ovr >= 80)
          .map(
            (x) =>
              y +
              ': ' +
              x.n +
              ' ' +
              x.pos +
              ', round ' +
              Math.max(1, Math.min(7, Math.ceil((97 - x.ovr) / 2.5))) +
              ', ' +
              school().n,
          );
        G.tr.picks.push(...d);
        out.push(d.length + ' players drafted.');
        return out;
      }
