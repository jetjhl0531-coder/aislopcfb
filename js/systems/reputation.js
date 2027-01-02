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
      const recruitingAppeal = (team) => {
        // A small symmetric staff recruiting contribution for both CPU and
        // managed programs, without permanently inflating recruiting strength.
        const rec=G?.coachProfiles ? COORDINATOR_ROLES.map(role=>{
          const n=staffFor(team)?.[role]?.n;return n?(G.coachProfiles[n]?.rec??70):65;
        }) : [70,70];
        return (prestige(team)+recruitingStrength(team))/2+Math.max(-1.5,Math.min(1.5,((rec[0]+rec[1])/2-70)*.035+((G?.staff&&G.coachProfiles?staffFor(team)?.REC?.r??65:70)-70)*.065));
      };
      const recruitingStrengthLabel = (team) => {
        const delta = G?.recruitStrengthChanges?.[team.n] || 0;
        return recruitingStrength(team) + (delta ? ' (' + (delta > 0 ? '+' : '') + delta + ')' : '');
      };

      // Annual progress is incremental: an ordinary season moves at most
      // two points, a championship can move three. Positive growth tapers
      // near the upper end, while underperformance can still cause decline.
      function reputationStep(old,raw,champion=false) {
        const taper=raw>0?Math.min(1,Math.max(.25,(99-old)/14)):1;
        const cap=champion?3:2;
        const delta=Math.max(-2,Math.min(cap,Math.round(raw*taper)));
        return Math.max(35,Math.min(99,old+delta));
      }

      // Prestige is reputation, separate from the strength of the active lineup.
      // Change it once a season based on win rate relative to program expectations.
      function updatePrestige() {
        if (G.prestigeYear === G.year) return;
        const champs = new Set(Object.values(G.champs || {})),
          field = new Set(G.bracket?.seeds || []),
          national = G.bracket?.champ,
          semifinalists = new Set((G.bracket?.r4 || []).flat()),
          previous = Object.fromEntries(SCHOOLS.map((team) => [team.n, prestige(team)]));
        G.prestigeChanges = {};
        G.prestige = Object.fromEntries(SCHOOLS.map((team) => {
          const p = previous[team.n], [, , wins, losses] = G.std[team.n],
            games = wins + losses,
            expected = Math.max(0.25, Math.min(0.80, 0.5 + (p - 65) / 100)),
            achievement = .5*Number(champs.has(team.n)) + .35*Number(field.has(team.n)) +
              .4*Number(semifinalists.has(team.n)) + (national===team.n?1:0),
            raw = games ? 6*(wins/games-expected)+achievement : 0,
            next = reputationStep(p,raw,national===team.n);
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
        // Recruit quality per signee rather than total class volume. Small
        // classes carry less evidence; keep prestige as the longer-run anchor.
        const quality=classes.map(c=>({team:c.x.n,score:c.n?c.pts/c.n:0})),
          percentile=Object.fromEntries(quality.map(c=>[c.team,35+64*
            (quality.filter(q=>q.score<c.score).length+
              (quality.filter(q=>q.score===c.score).length-1)/2)/(quality.length-1)]));
        G.recruitStrengthChanges = {};
        G.recruitStrength = Object.fromEntries(classes.map(({x: team, n}) => {
          const old=previous[team.n], p=prestige(team),
            confidence=Math.min(1,n/15),
            target=p+.4*confidence*(percentile[team.n]-p),
            bonus=.3*Number(field.has(team.n))+.35*Number(semifinalists.has(team.n))+
              (national===team.n ? .8 : 0),
            raw=(target-old)/8+bonus,
            next=reputationStep(old,raw,national===team.n);
          G.recruitStrengthChanges[team.n] = next - old;
          return [team.n, next];
        }));
        G.recruitStrengthYear = G.year;
      }

      // One baseline and one completed-season snapshot per year for all
      // programs. Legacy careers begin tracking at their current ratings.
      function rememberReputation(phase) {
        G.reputationHistory ||= [];
        if(G.reputationHistory.some(x=>x.year===G.year&&x.phase===phase))return;
        G.reputationHistory.push({year:G.year,phase,ratings:Object.fromEntries(
          SCHOOLS.map(t=>[t.n,[prestige(t),recruitingStrength(t)]]))});
      }
