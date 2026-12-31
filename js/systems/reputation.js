// Prestige and recruiting strength calculations and offseason changes.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Seed the fictional rating from program prestige and the quality mix
      // of recorded three-to-five-star recruits, not their summed class ratings.
      // The data is rounded two-year averages, so small samples receive less
      // weight; absent or invalid evidence falls back to base prestige.
      const initialRecruitingStrength = (team, evidence=T247[team.n]) => {
        const p=team.p, [five,four,three]=Array.isArray(evidence)?evidence.slice(1,4):[];
        const valid=[five,four,three].every(n=>Number.isFinite(n)&&n>=0);
        const count=valid?five+four+three:0;
        if(!count)return Math.max(35,Math.min(99,Math.round(p)));
        const quality=70+29*Math.min(1,(1.5*five+four)/count);
        const confidence=Math.min(1,count/12);
        const adjustment=Math.max(-8,Math.min(8,.25*confidence*(quality-p)));
        return Math.max(35,Math.min(99,Math.round(p+adjustment)));
      };
      const recruitingStrength = (team) => G?.recruitStrength?.[team.n] ?? initialRecruitingStrength(team);
      const recruitingAppeal = (team) => (prestige(team) + recruitingStrength(team)) / 2;
      const recruitingStrengthLabel = (team) => {
        const delta = G?.recruitStrengthChanges?.[team.n] || 0;
        return recruitingStrength(team) + (delta ? ' (' + (delta > 0 ? '+' : '') + delta + ')' : '');
      };

      // Prestige is reputation, separate from the strength of the active lineup.
      // Change it once a season based on win rate relative to program expectations.
      function updatePrestige() {
        if (G.prestigeYear === G.year) return;
        const champs = new Set(Object.values(G.champs || {})),
          field = new Set(G.bracket?.seeds || []),
          national = G.bracket?.champ,
          previous = Object.fromEntries(SCHOOLS.map((team) => [team.n, prestige(team)]));
        G.prestigeChanges = {};
        G.prestige = Object.fromEntries(SCHOOLS.map((team) => {
          const p = previous[team.n], [, , wins, losses] = G.std[team.n],
            games = wins + losses,
            expected = Math.max(0.25, Math.min(0.80, 0.5 + (p - 65) / 100)),
            achievement = Number(champs.has(team.n)) + Number(field.has(team.n)) +
              (national === team.n ? 2 : 0),
            delta = games ? Math.round(8 * (wins / games - expected) + achievement) : 0,
            next = Math.max(35, Math.min(99, p + Math.max(-4, Math.min(4, delta))));
          G.prestigeChanges[team.n] = next - p;
          return [team.n, next];
        }));
        G.prestigeYear = G.year;
      }
      const prestigeLabel = (team) => {
        const change = G.prestigeChanges?.[team.n] || 0;
        return prestige(team) + (change ? ' (' + (change > 0 ? '+' : '') + change + ')' : '');
      };
      // Recruiting strength follows signing-day results and playoff success.
      // A deep playoff run helps the next class without replacing class quality.
      function updateRecruitingStrength() {
        if (G.recruitStrengthYear === G.year) return;
        const classes = classTable(true),
          field = new Set(G.bracket?.seeds || []),
          semifinalists = new Set((G.bracket?.r4 || []).flat()),
          national = G.bracket?.champ,
          previous = Object.fromEntries(SCHOOLS.map((team) => [team.n, recruitingStrength(team)]));
        G.recruitStrengthChanges = {};
        G.recruitStrength = Object.fromEntries(classes.map(({x: team, rank}) => {
          const old = previous[team.n],
            target = 99 - 64 * (rank - 1) / (SCHOOLS.length - 1),
            bonus = Number(field.has(team.n)) + Number(semifinalists.has(team.n)) +
              (national === team.n ? 2 : 0),
            delta = Math.max(-4, Math.min(4, Math.round((target - old) / 12 + bonus))),
            next = Math.max(35, Math.min(99, old + delta));
          G.recruitStrengthChanges[team.n] = next - old;
          return [team.n, next];
        }));
        G.recruitStrengthYear = G.year;
      }
