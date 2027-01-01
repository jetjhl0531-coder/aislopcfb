// 24-team playoff selection and bracket advancement.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

const PLAYOFF_ROUND_NAMES = Object.freeze(['First Round','Second Round','Quarterfinals','Semifinals','National Championship']);
const playoffRoundName = round => PLAYOFF_ROUND_NAMES[round-1] || 'Playoff complete';

      // 24-team format from the 2027 season: P4 champions, best G6, 19 at-large; seeds 1-8 get byes
      // Select postseason teams and advance the playoff bracket.
      function field() {
        let all = rankedTeams(),
          P4 = ['ACC', 'Big Ten', 'Big 12', 'SEC'],
          conferences = [...new Set(Object.values(CONF))].filter((c) => c !== 'Independent'),
          champion = (c) =>
            SCHOOLS.find((x) => x.n === G.champs?.[c] && CONF[x.n] === c) || table(c)[0],
          g6 = conferences.filter((c) => !P4.includes(c)).map(champion)
            .filter(Boolean).sort((a, b) => all.indexOf(a)-all.indexOf(b))[0],
          autos = [...P4.map(champion), g6].filter(Boolean),
          atl = all.filter((x) => !autos.includes(x)).slice(0, 24 - autos.length);
        const f = all.filter((x) => autos.includes(x) || atl.includes(x));
        f.autos = autos;
        f.out = all.filter((x) => !f.includes(x)).slice(0, 4);
        return f;
      }
      function initBracket() {
        const selection=field(), f=selection.map(x=>x.n);
        G.bracket = {
          seeds: f,
          autos: selection.autos.map(x=>x.n),
          out: selection.out.map(x=>x.n),
          r1: Array.from({ length: 8 }, (_, k) => [f[23 - k], f[8 + k]]),
          r2: [],
          r3: [],
          r4: [],
          round: 1,
          me: f.indexOf(school().n),
        };
      }
      function nextPlayoffOpp() {
        if (!G.bracket) initBracket();
        let b = G.bracket,
          me = school().n;
        if (b.round === 1) {
          let m = b.r1.find((p) => p.includes(me));
          return m ? (m[0] === me ? m[1] : m[0]) : null;
        }
        let arr = [b.r1, b.r2, b.r3, b.r4, b.r5][b.round - 1] || [];
        let m = arr.find((p) => p.includes(me));
        return m ? (m[0] === me ? m[1] : m[0]) : null;
      }
      function advanceBracket(playedGame=null) {
        const b=G.bracket,me=school().n;
        const resolve=pairs=>pairs.map(([a,c])=>{
          const managed=a===me||c===me,
            game=managed&&playedGame?playedGame:buildGame("playoff",b.round,a,c),
            [x,y]=game.teams[0]===a?game.scores:[game.scores[1],game.scores[0]];
          if(G.postseason)G.postseason.push([b.round,a,c,x,y]);
          recordGame(game,managed);
          return x>y?a:c;
        });
        if (b.round === 1) {
          let w = resolve(b.r1);
          b.r2 = Array.from({ length: 8 }, (_, k) => [b.seeds[7 - k], w[k]]);
          b.round = 2;
        } else if (b.round === 2) {
          let w = resolve(b.r2);
          b.r3 = Array.from({ length: 4 }, (_, k) => [w[k], w[7 - k]]);
          b.round = 3;
        } else if (b.round === 3) {
          let w = resolve(b.r3);
          b.r4 = [
            [w[0], w[1]],
            [w[2], w[3]],
          ];
          b.round = 4;
        } else if (b.round === 4) {
          let w = resolve(b.r4);
          b.r5 = [[w[0], w[1]]];
          b.round = 5;
        } else {
          b.champ = resolve(b.r5)[0];
          b.round = 6;
        }
      }
