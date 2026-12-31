// Conference-aware scheduling, home/away balance, and schedule validation.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Generate a single league calendar. Conference targets follow the game's
      // 2027 alignment, including seven Pac-12 games and no independent league games.
      const CONF_GAMES = {'SEC':9, 'Big Ten':9, 'Big 12':9, 'ACC':9, 'American':8,
        'CUSA':8, 'MAC':8, 'Mountain West':8, 'Pac-12':7, 'Sun Belt':8, 'Independent':0};
      const schoolsByName = new Map(SCHOOLS.map(team=>[team.n,team]));
      const schoolByName = name => schoolsByName.get(name);
      const matchupKey = (a,b) => [a,b].sort().join('|');
      const conferenceGame = (a,b) => CONF[a] !== 'Independent' && CONF[a] === CONF[b];
      function circleRounds(names) {
        const n = names.length + names.length % 2, ring = Array(n).fill(null), used = new Set();
        let k = 0;
        // First round contains every protected intra-conference rivalry.
        for (const a of shuffle([...names])) {
          const b = RIV[a];
          if (names.includes(b) && !used.has(a) && !used.has(b)) {
            ring[k] = a; ring[n-1-k] = b; k++; used.add(a); used.add(b);
          }
        }
        const rest = shuffle(names.filter((a) => !used.has(a)));
        for (let i=k; i<n-k; i++) ring[i] = rest.pop() || null;
        return Array.from({length:n-1}, () => {
          const pairs = [];
          for(let i=0;i<n/2;i++) if(ring[i] && ring[n-1-i]) pairs.push([ring[i],ring[n-1-i]]);
          ring.splice(1,0,ring.pop());
          return pairs;
        });
      }
      // Backtracking with most-constrained-team first avoids duplicate games.
      function matchTeams(names, allowed, prefer) {
        let budget = 18000;
        function search(left) {
          if (!left.length) return [];
          if (--budget < 0) return null;
          let a, options;
          for(const x of left) {
            const choices = left.filter(y => y !== x && allowed(x,y));
            if (!choices.length) return null;
            if(!options || choices.length < options.length) {a=x;options=choices;}
            if(options.length===1) break;
          }
          options = shuffle(options);
          if(prefer) options = options.map(b=>[b,prefer(a,b)+Math.random()*18]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
          for(const b of options) {
            const result=search(left.filter(x=>x!==a&&x!==b));
            if(result) return [[a,b],...result];
            if(budget<0) break;
          }
          return null;
        }
        return search(shuffle([...names]));
      }
      function makeSchedule() {
        const names = SCHOOLS.map(x=>x.n), previous=new Set((G?.leagueSchedule||[]).flat().map(p=>matchupKey(...p)));
        const teamMap=Object.fromEntries(SCHOOLS.map(x=>[x.n,x]));
        for(let attempt=0;attempt<50;attempt++) {
          const weeks=Array.from({length:12},()=>[]), used=new Set();
          const add=(w,p)=>{weeks[w].push(p);used.add(matchupKey(...p));};
          for(const [a,b] of Object.entries(RIV)) if(a<b && !conferenceGame(a,b)) add(0,[a,b]);
          let conferenceComplete=true;
          for(const [c,target] of Object.entries(CONF_GAMES)) {
            if(!target) continue;
            const teams=names.filter(n=>CONF[n]===c), rounds=circleRounds(teams).slice(0,target);
            // Stagger open conference dates so nonconference teams have partners.
            const dates=target===9?[11,3,4,5,6,7,8,9,10]:
              target===8?[11,4,5,6,7,8,9,10]:[11,4,6,7,8,9,10];
            if(c==='Mountain West') dates[2]=3; // share the Pac-12's open week
            rounds.forEach((pairs,i)=>pairs.forEach(p=>add(dates[i],p)));
            // Odd membership creates one bye per round. Pair those schools on an
            // earlier open date to bring MAC to eight and ACC to eight or nine.
            if(teams.length%2) {
              const short=teams.filter(n=>rounds.filter(r=>r.some(p=>p.includes(n))).length<target);
              let extra=null;
              for(const drop of (short.length%2?shuffle([...short]):[null])) {
                extra=matchTeams(short.filter(n=>n!==drop),(a,b)=>!used.has(matchupKey(a,b)));
                if(extra) break;
              }
              if(!extra){conferenceComplete=false;break;}
              extra.forEach(p=>add(2,p));
            }
          }
          // Confirm league rounds were all installed before attempting OOC games.
          if(!conferenceComplete) continue;
          let valid=true;
          for(const w of [11,5,3,4,6,7,8,9,10,2,0,1]) {
            const occupied=new Set(weeks[w].flat()), free=names.filter(n=>!occupied.has(n));
            const pairs=matchTeams(free,(a,b)=>!conferenceGame(a,b)&&!used.has(matchupKey(a,b)),
              (a,b)=>Math.abs(prestige(teamMap[a])-prestige(teamMap[b]))*.6+
                (REGION_BY_STATE[HOME[a]]===REGION_BY_STATE[HOME[b]]?0:6)+(previous.has(matchupKey(a,b))?12:0));
            if(!pairs){valid=false;break;}
            pairs.forEach(p=>add(w,p));
          }
          if(!valid) continue;
          // Pair conference edges with each other at every vertex and likewise
          // nonconference edges. If both groups are odd, pair their last edges.
          // Orient the resulting closed walks: exactly 6 home/away overall and
          // conference home/away counts differ by at most one.
          const adj=Object.fromEntries(names.map(n=>[n,[]])), edges=[];
          weeks.forEach((games,w)=>games.forEach(([a,b],i)=>{
            const edge={a,b,w,i,done:false,next:{}};edges.push(edge);adj[a].push(edge);adj[b].push(edge);
          }));
          for(const n of names) {
            const league=shuffle(adj[n].filter(e=>conferenceGame(e.a,e.b)));
            const nonleague=shuffle(adj[n].filter(e=>!conferenceGame(e.a,e.b)));
            const list=[...league,...nonleague];
            for(let k=0;k<list.length;k+=2) {
              list[k].next[n]=list[k+1];list[k+1].next[n]=list[k];
            }
          }
          for(const first of edges) {
            let edge=first,a=first.a;
            while(!edge.done) {
              edge.done=true;
              const b=edge.a===a?edge.b:edge.a;
              weeks[edge.w][edge.i]=[a,b];edge=edge.next[b];a=b;
            }
          }
          return weeks;
        }
        throw new Error('Unable to build a complete conference schedule.');
      }
      function scheduledGame(name, week=G.week) {
        return G.leagueSchedule?.[week-1]?.find(p=>p.includes(name));
      }
      function scheduleValid(g) {
        if(g.leagueSchedule===undefined) return g.results===undefined;
        const names=SCHOOLS.map(x=>x.n), used=new Set(), homes=Object.fromEntries(names.map(n=>[n,0])),
          confCounts=Object.fromEntries(names.map(n=>[n,[0,0]]));
        if(!Array.isArray(g.leagueSchedule)||g.leagueSchedule.length!==12||!Array.isArray(g.results)||g.results.length!==12) return false;
        for(let w=0;w<12;w++) {
          const games=g.leagueSchedule[w], results=g.results[w];
          if(!Array.isArray(games)||games.length!==names.length/2||!Array.isArray(results)) return false;
          const seen=new Set();
          for(const pair of games) {
            if(!Array.isArray(pair)||pair.length!==2) return false;
            const [a,b]=pair, key=matchupKey(a,b);
            if(a===b||!isTeam(a)||!isTeam(b)||seen.has(a)||seen.has(b)||used.has(key)) return false;
            seen.add(a);seen.add(b);used.add(key);homes[a]++;
            if(conferenceGame(a,b)){confCounts[a][0]++;confCounts[b][1]++;}
          }
          const me=names[g.s], matchup=games.find(p=>p.includes(me));
          if(!matchup||matchup.find(n=>n!==me)!==g.sched[w]) return false;
          if(results.length!==((w+1<g.week||g.done)?games.length:0)) return false;
          const recorded=new Set();
          for(const r of results) {
            if(!Array.isArray(r)||r.length!==4) return false;
            const [a,b,x,y]=r,key=matchupKey(a,b);
            if(recorded.has(key)||!games.some(p=>p[0]===a&&p[1]===b)||!isInt(x,0,200)||!isInt(y,0,200)||x===y) return false;
            recorded.add(key);
          }
        }
        return names.every(n=>{
          const [h,a]=confCounts[n], target=CONF_GAMES[CONF[n]], count=h+a;
          return homes[n]===6&&Math.abs(h-a)<=1&&
            (count===target||(CONF[n]==='ACC'&&count===target-1))&&
            (!RIV[n]||used.has(matchupKey(n,RIV[n])));
        });
      }
