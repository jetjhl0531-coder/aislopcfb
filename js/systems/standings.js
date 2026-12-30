// Conference standings, poll snapshots, tiebreakers, and conference history.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // No conference championship games in the 24-team format. Regular-
      // season standings decide the conference representatives and history.
      function rememberConferenceWinners(year,winners,legacy=false) {
        G.conferenceHistory ||= [];
        if(!G.conferenceHistory.some(entry=>entry.year===year))
          G.conferenceHistory.push({year,winners:{...winners},legacy});
      }
      function awardConferenceLeaders() {
        if(G.champs) return;
        G.champs={};
        const standings=Object.fromEntries(Object.keys(CONF_GAMES).map(c=>[c,table(c).map(x=>x.n)]));
        G.finalStandings=standings;
        for(const c of Object.keys(CONF_GAMES).filter(c=>c!=='Independent')) {
          const winner=standings[c][0];
          G.champs[c]=winner;
          post(winner+' finishes first in the '+c+'.','National');
        }
        rememberConferenceWinners(G.year,G.champs);
      }

      const pct = (w,l) => w+l ? w/(w+l) : .5;
      function strengthOfSchedule(name) {
        if(!G.results) return .5;
        let wins=0,losses=0;
        for(const week of G.results) {
          const r=week.find(p=>p[0]===name||p[1]===name);
          if(!r) continue;
          const home=r[0]===name, opp=r[home?1:0], won=home?r[2]>r[3]:r[3]>r[2];
          let [, , w,l]=G.std[opp];
          const title=G.postseason?.find(p=>p[0]===0&&(p[1]===opp||p[2]===opp));
          if(title) {
            if(title[title[3]>title[4]?1:2]===opp) w--;else l--;
          }
          wins+=w-(won?0:1);losses+=l-(won?1:0);
        }
        return pct(wins,losses);
      }
      const score = x => prestige(x)*(G.results?.some(w=>w.length)? .2:.5) +
        (G.std[x.n][2]-G.std[x.n][3])*5+(strengthOfSchedule(x.n)-.5)*30;
      const rankedTeams = () => G.rosters&&Object.values(G.std).every(r=>r[2]+r[3]===0)?
        preseasonRanked():SCHOOLS.map(x=>[x,score(x)]).sort((a,b)=>b[1]-a[1]||a[0].n.localeCompare(b[0].n)).map(x=>x[0]);
      const poll = () => rankedTeams().slice(0,25);
      function preseasonRanked() {
        return SCHOOLS.map(team=>[team,teamPower(team)*.75+prestige(team)*.25])
          .sort((a,b)=>b[1]-a[1]||a[0].n.localeCompare(b[0].n)).map(row=>row[0]);
      }
      const preseasonPoll=()=>preseasonRanked().slice(0,25);
      function recordPoll() {
        G.pollHistory ||= {};
        G.pollHistory[Math.min(12,G.week)]=poll().map(x=>x.n);
        renderRanks=null;
      }
      const latestPollWeek = () => Math.max(-1,...Object.keys(G.pollHistory||{}).map(Number));
      let renderRanks=null;
      function pollNames(week) {
        if(week!==undefined) return G.pollHistory?.[week]||[];
        return G.pollHistory?.[latestPollWeek()] || (G.week===1&&!G.done?preseasonPoll():poll()).map(x=>x.n);
      }
      function rankOf(n,week) {
        return (week===undefined&&renderRanks?renderRanks:pollNames(week)).indexOf(n)+1;
      }

      function table(c) {
        if(G.finalStandings?.[c]) return G.finalStandings[c].map(schoolByName);
        const overall=x=>pct(...G.std[x.n].slice(2)), confPct=x=>pct(...G.std[x.n].slice(0,2));
        const teams=SCHOOLS.filter(x=>CONF[x.n]===c).sort((a,b)=>confPct(b)-confPct(a));
        const ordered=[];
        while(teams.length) {
          const first=teams.shift(), tied=[first];
          while(teams.length&&confPct(teams[0])===confPct(first)) tied.push(teams.shift());
          const names=new Set(tied.map(x=>x.n)), mini=Object.fromEntries(tied.map(x=>[x.n,0]));
          const games=(G.results||[]).flat().filter(r=>names.has(r[0])&&names.has(r[1]));
          const complete=games.length===tied.length*(tied.length-1)/2;
          if(complete) games.forEach(r=>mini[r[r[2]>r[3]?0:1]]++);
          const commonWins=Object.fromEntries(tied.map(x=>[x.n,0]));
          if(tied.length>1&&G.results) {
            const leagueResults=G.results.flat().filter(r=>conferenceGame(r[0],r[1]));
            const played=Object.fromEntries(tied.map(x=>[x.n,leagueResults.filter(r=>r[0]===x.n||r[1]===x.n)]));
            const common=SCHOOLS.filter(x=>!names.has(x.n)&&tied.every(t=>played[t.n].some(r=>r[0]===x.n||r[1]===x.n)));
            for(const t of tied) for(const o of common) {
              const r=played[t.n].find(r=>r[0]===o.n||r[1]===o.n);
              if(r[r[2]>r[3]?0:1]===t.n)commonWins[t.n]++;
            }
          }
          // Head-to-head mini-table, common conference opponents, overall
          // record, schedule strength, and finally prestige.
          tied.sort((a,b)=>mini[b.n]-mini[a.n]||commonWins[b.n]-commonWins[a.n]||overall(b)-overall(a)||
            strengthOfSchedule(b.n)-strengthOfSchedule(a.n)||prestige(b)-prestige(a)||a.n.localeCompare(b.n));
          ordered.push(...tied);
        }
        return ordered;
      }
