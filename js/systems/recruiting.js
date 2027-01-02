// Recruit generation, rankings, commitments, class limits, and recruiting actions.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Alias sampling preserves the school weights without building repeated-school arrays.
      function weightedPicker(items, weightOf) {
        let weights = items.map(weightOf),
          total = weights.reduce((sum, weight) => sum + weight, 0);
        if (
          !items.length ||
          weights.some((weight) => !Number.isInteger(weight) || weight < 0) ||
          total <= 0
        )
          throw new Error('Invalid recruiting weights.');
        let probability = weights.map((weight) => (weight * items.length) / total),
          alias = items.map((_, i) => i),
          small = [],
          large = [];
        probability.forEach((weight, i) => (weight < 1 ? small : large).push(i));
        while (small.length && large.length) {
          let low = small.pop(),
            high = large.pop();
          alias[low] = high;
          probability[high] += probability[low] - 1;
          (probability[high] < 1 ? small : large).push(high);
        }
        [...small, ...large].forEach((i) => (probability[i] = 1));
        return () => {
          let sample = Math.random() * items.length,
            column = Math.floor(sample),
            fraction = sample - column;
          return items[fraction < probability[column] ? column : alias[column]];
        };
      }
      // The same appeal model drives the projected class, initial rivals, and
      // final CPU decisions. Elite talent is scarce; no school is permanently excluded.
      const RECRUIT_TIERS = [5, 4, 3, 2, 0];
      const starLabel = stars => stars ? '★'.repeat(stars) : 'Unranked';
      const recruitTarget = {5:90, 4:79, 3:58, 2:45, 0:35};
      const recruitRatingRange = {5:[980,999], 4:[890,979], 3:[830,889], 2:[700,829], 0:[600,699]};
      function recruitFit(team, stars, historical=false) {
        // New 2027 assistants should not retroactively recruit historical roster cohorts.
        const a = historical?(prestige(team)+recruitingStrength(team))/2:recruitingAppeal(team);
        if (stars === 5) return (a - 90) / 5.5;
        if (stars === 4) return (a - 80) / 8;
        if (stars === 3) return -Math.abs(a - 69) / 23;
        return -Math.abs(a - (stars === 2 ? 50 : 40)) / 18;
      }
      function recruitingProjection() {
        const supply = {5:0,4:0,3:0,2:0,0:0};
        for(const r of G?.rec || []) supply[r.stars]++;
        if(!G?.rec?.length) Object.assign(supply,{5:34,4:380,3:2050,2:800,0:236});
        return {supply, totals: Object.fromEntries(RECRUIT_TIERS.map(k=>[k,
          SCHOOLS.reduce((sum,t)=>sum+Math.exp(recruitFit(t,k)),0)]))};
      }
      function recruitingWeights(team, {supply,totals}=recruitingProjection()) {
        const weights = RECRUIT_TIERS.map(k => supply[k] * Math.exp(recruitFit(team,k)) / totals[k]);
        const total = weights.reduce((a,b)=>a+b,0);
        return weights.map(v=>v*Math.min(1,25/Math.max(1,total)));
      }
      // Preserve the dynamic vacancy-based pool and vary tiers between seasons.
      function recruitStarQuotas(count) {
        const five=R(...STAR_COUNTS.five), four=R(...STAR_COUNTS.four),
          three=R(...STAR_COUNTS.three), remaining=count-five-four-three,
          two=Math.round(remaining*STAR_COUNTS.twoShare);
        return {5:five,4:four,3:three,2:two,0:remaining-two};
      }
      // Class size follows total available scholarships before commitments,
      // not last year's signing class. Allow a surplus of prospects so
      // schools compete and some recruits can remain unsigned.
      function nationalClassDemand() {
        return SCHOOLS.reduce((sum, team) => sum +
          Math.max(0, Math.min(25, ROSTER_LIMIT - expectedReturners(G.rosters[team.n]))), 0);
      }
      function recruitPoolSize(demand = nationalClassDemand()) {
        return Math.min(MAX_RECRUIT_POOL, Math.max(3000, Math.ceil(demand * 1.2)));
      }

      // Allocate the national pool by projected vacancies, with a baseline
      // roster-share component to keep every position represented. Largest
      // remainder rounding preserves the exact requested class size.
      function nationalPositionDemand() {
        const demand = Object.fromEntries(POS.map(pos => [pos, 0]));
        SCHOOLS.forEach(team => {
          const needs = positionNeeds(team.n, false);
          POS.forEach(pos => demand[pos] += needs[pos].need);
        });
        return demand;
      }
      function recruitPositionQuotas(count, demand = nationalPositionDemand()) {
        const total = POS.reduce((sum, pos) => sum + demand[pos], 0);
        const shares = POS.map(pos => {
          const baseline = ROSTER_SIZES[pos] / ROSTER_LIMIT;
          const exact = count * (total ? 0.75 * demand[pos] / total + 0.25 * baseline : baseline);
          return {pos, number: Math.floor(exact), remainder: exact - Math.floor(exact)};
        });
        const remaining = count - shares.reduce((sum, x) => sum + x.number, 0);
        shares.sort((a,b) => b.remainder - a.remainder || POS.indexOf(a.pos) - POS.indexOf(b.pos));
        for (let i=0; i<remaining; i++) shares[i].number++;
        return Object.fromEntries(shares.map(x => [x.pos, x.number]));
      }

      // Generate fictional prospects with rival weights from current recruiting strength.
      function makeRecruits() {
        let me = school(),
          count = recruitPoolSize(),
          quotas = recruitPositionQuotas(count),
          positions = shuffle(POS.flatMap(pos => Array(quotas[pos]).fill(pos))),
          starQuotas = recruitStarQuotas(count),
          starList = RECRUIT_TIERS.flatMap(k=>Array(starQuotas[k]).fill(k)),
          rivals = SCHOOLS.filter((x) => x !== me),
          rivalPickers = Object.fromEntries(RECRUIT_TIERS.map(k=>[k,
            weightedPicker(rivals, x=>Math.max(1,Math.round(10000*Math.exp(recruitFit(x,k)))))
          ]));
        let list = Array.from({ length: count }, (_, i) => {
          let stars = starList[i],
            g = pick(BAG),
            rv = rivalPickers[stars](),
            home = HOME[me.n] === g.c;
          return {
            n: name(),
            pos: positions[i],
            age: R(18, 19),
            stars,
            rt: R(...recruitRatingRange[stars]),
            h: g.c,
            city: pick(g.t),
            want: R(0, 3),
            known: false,
            t: 0,
            me: cl(38 + (recruitingAppeal(me) - recruitTarget[stars]) * 0.65 + R(-9, 9) + (home ? 14 : 0)),
            them: cl(48 + (recruitingAppeal(rv) - recruitTarget[stars]) * 0.35 + R(-8, 8)),
            rv: rv.n,
            ask: +(Math.max(0, stars - 2) ** 2 * 0.25 + 0.15).toFixed(1),
            paid: false,
            st: '',
            of: 0,
            ni:
              Math.random() <
              Math.max(
                0.04,
                Math.min(
                  0.93,
                  (recruitTarget[stars] - recruitingAppeal(me) - (home ? 12 : 0)) / 26 + 0.08,
                ),
              )
                ? 1
                : 0,
          };
        }).sort((a, b) => b.rt - a.rt);
        let pr = {},
          sr = {};
        list.forEach((r, i) => {
          r.nr = i + 1;
          r.pr = pr[r.pos] = (pr[r.pos] || 0) + 1;
          r.sr = sr[r.h] = (sr[r.h] || 0) + 1;
        });
        return list;
      }

      // Summarize career achievements and recorded program trophies.
      // Recruiting class rankings: every school's commits for the current class, scored by rating.

      const classPts = (r) => +(Math.pow(Math.max(1, (r.rt - 800) / 10), 1.6) / 6).toFixed(1),
        classFor = (team) => G.rec.filter((r) => r.committedTo === team);
      // A scoped index avoids scanning the full national pool once per school.
      // Rebuild at each calculation boundary; direct edits, loads and new seasons
      // cannot leave a stale cache behind.
      function recruitCommitIndex() {
        const index = new Map();
        for (const r of G.rec || []) if (r.committedTo) {
          if (!index.has(r.committedTo)) index.set(r.committedTo, []);
          index.get(r.committedTo).push(r);
        }
        return index;
      }
      function classTable(final = G.done) {
        const index = recruitCommitIndex();
        const rows = SCHOOLS.map((x, idx) => {
          const list = index.get(x.n) || [], counts = {5:0,4:0,3:0,2:0,0:0};
          let rating = 0, points = 0;
          for (const r of list) { counts[r.stars]++; rating += r.rt; points += classPts(r); }
          return {x, idx, n:list.length, s5:counts[5], s4:counts[4], s3:counts[3], s2:counts[2], s0:counts[0],
            avg:list.length ? Math.round(rating/list.length) : 0, pts:+points.toFixed(1)};
        });
        rows.sort((a,b)=>b.pts-a.pts||b.n-a.n||a.x.n.localeCompare(b.x.n));
        rows.forEach((r,i)=>r.rank=i+1);
        rows.final=!!final;
        return rows;
      }
      // Store only ranked, committed school names, in rank order. This is
      // small, saveable, and captures actual weekly movement without projections.
      function recordClassPoll() {
        G.classRankHistory ||= {};
        G.classRankHistory[G.week]=classTable(false).filter(c=>c.n>0).map(c=>c.x.n);
      }
      function priorClassPoll() {
        const weeks=Object.keys(G.classRankHistory||{}).map(Number).sort((a,b)=>a-b);
        const previous=weeks.at(G.done?-1:-2);
        return previous===undefined?null:G.classRankHistory[previous];
      }
      function toggleWatch(i) {
        if(!G||G.done||!G.rec[i])return;
        const r=G.rec[i];r.watch=r.watch?0:1;
        save(true);render();
      }
      // Refresh only inactive targets; preserve unoffered manual targets,
      // active offers and our commitments when multi-week auto recruiting.
      function simulateAutoRecruit() {
        if(G.done||G.week>12||G.ap<=0)return 0;
        const before=G.ap, view=F.recruitingView;
        for(const r of G.rec)if(r.t&&r.st!=='won'&&(r.st||r.ni))r.t=0;
        autoBoard();
        F.recruitingView=view;
        autoPlan(Math.min(14,G.ap));
        return before-G.ap;
      }
      const myClass = () => classTable().find((r) => r.x.n === school().n);
      function recordClass() {
        let t = classTable(true), m = t.find((r) => r.x.n === school().n);
        G.tr.classes = G.tr.classes || [];
        G.tr.classes.push(G.year + ': No. ' + m.rank + ' class, ' + m.n + ' signees (' + m.s5 + ' five-star, ' + m.s4 + ' four-star), ' + m.pts + ' points. Best: ' + t[0].x.n + '.');
        return 'Your recruiting class ranked No. ' + m.rank + ' of ' + t.length + ' (' + m.pts + ' points). ' + t[0].x.n + ' had the top class.';
      }

      const hash = (r, k) =>
        [...(r.n + r.city + r.nr + k)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      // Mix the identity hash to avoid correlated team-name suffix scores.
      function mixRecruitHash(h) {
        h=Math.imul(h^(h>>>16),0x7feb352d);
        h=Math.imul(h^(h>>>15),0x846ca68b);
        return ((h^(h>>>16))>>>0)+0.5;
      }
      const recruitRoll = (r,k) => mixRecruitHash(hash(r,k));
      const pot = (r) => Math.floor(recruitRoll(r, 'p') / 4294967296 * 9),
        second = (r) => (r.want + 1 + (hash(r, 'w') % 3)) % 4;

      // Recommend prospects, enforce the board cap, and fill open spots.
      const boardCount = () => G.rec.filter((r) => r.t).length;
      // Preserve the raw headcount gap separately from the quality and succession
      // indicators so national prospect supply and CPU signing limits stay accurate.
      const projectedPlayerRating = p => Math.min(99, p.ovr + Math.max(0, 2 + (p.growth || 0)));
      const publicRecruitRating = r => {
        const [lo,hi]=freshmanRange[r.stars], [min,max]=recruitRatingRange[r.stars];
        return lo+(hi-lo)*Math.max(0,Math.min(1,(r.rt-min)/(max-min)));
      };
      const positionAllowance = pos => ROSTER_SIZES[pos] <= 7 ? 1 : 2;
      function positionNeeds(teamName = school().n, includeCommits = true, index = null) {
        const returning = Object.fromEntries(POS.map(pos => [pos, []])),
          commits = Object.fromEntries(POS.map(pos => [pos, []])),
          walkOns = Object.fromEntries(POS.map(pos=>[pos,0])),
          team=schoolByName(teamName),
          targetRating=team ? Math.max(62,Math.round(rosterAnchor(prestige(team))-2)) : 62;
        (G.rosters[teamName] || []).forEach(x => {
          if (canReturn(x) && x.m >= 35) {if(x.walkOn)walkOns[x.pos]++;else returning[x.pos].push(x);}
        });
        if (includeCommits) (index ? index.get(teamName) || [] : classFor(teamName)).forEach(r => commits[r.pos].push(r));
        return Object.fromEntries(POS.map(pos => {
          const returningCount=returning[pos].length, committedCount=commits[pos].length,
            projected=returningCount+committedCount, need=Math.max(0,ROSTER_SIZES[pos]-projected),
            ratings=returning[pos].map(projectedPlayerRating).concat(commits[pos].map(publicRecruitRating)).sort((a,b)=>b-a),
            starterFloor=Math.round(ratings[N[pos]-1] || 50),
            qualityGap=Math.max(0,targetRating-starterFloor),
            // After next season, these projected returners still have eligibility.
            longerTerm=returning[pos].filter(p=>seasonsRemaining(p)>2).length+committedCount,
            successionGap=Math.max(0,2*N[pos]-longerTerm),
            critical=Math.max(0,2*N[pos]-projected),
            urgent=critical>0 || need>=Math.ceil(ROSTER_SIZES[pos]*.4) || (need>0 && qualityGap>=10);
          return [pos,{returning:returningCount,walkOns:walkOns[pos],commits:committedCount,projected,need,urgent,critical,
            starterFloor,targetRating,qualityGap,longerTerm,successionGap,
            maxProjected:ROSTER_SIZES[pos]+positionAllowance(pos)}];
        }));
      }
      // Upside is public only after scouting. The unscouted prior is the
      // population mean of the nine equally likely development rolls.
      const knownRecruitGrowth = r => r.sc ? recruitGrowth(r) : 2/9;
      const recruitUpsideValue = r => 6*knownRecruitGrowth(r);
      function recommendationScore(r,needs=positionNeeds()) {
        const n=needs[r.pos], home=HOME[school().n]===r.h?8:0,
          upgrade=Math.max(0,publicRecruitRating(r)-n.starterFloor),
          upside=recruitUpsideValue(r);
        return r.stars*8+.45*(publicRecruitRating(r)-55)+(r.me-r.them)*.65+Math.min(8,n.need)*4+
          Math.min(10,n.qualityGap)*.5+Math.min(10,upgrade)*.7+upside+home;
      }
      // Allocate board coverage by unmet positional demand, with an explicit
      // first pass for urgent/other uncovered positions before proportional fills.
      // Interest/talent choose players WITHIN a position, not all board positions.
      function suggestedRecruits(limit=BOARD_LIMIT) {
        const needs=positionNeeds(), groups=Object.fromEntries(POS.map(pos=>[pos,[]])),
          counts=Object.fromEntries(POS.map(pos=>[pos,0])), picks=[];
        for(const r of G.rec) {
          if(r.st||r.ni)continue;
          if(r.t){counts[r.pos]++;continue;}
          groups[r.pos].push(r);
        }
        for(const pos of POS) {
          groups[pos].sort((a,b)=>Number(b.them-b.me<=35)-Number(a.them-a.me<=35)||
            recommendationScore(b,needs)-recommendationScore(a,needs)||a.nr-b.nr);
        }
        const add=pos=>{const r=groups[pos].shift();if(r){picks.push(r);counts[pos]++;}};
        const order=POS.slice().sort((a,b)=>Number(needs[b].urgent)-Number(needs[a].urgent)||
          needs[b].critical-needs[a].critical||needs[b].need-needs[a].need);
        for(const pos of order) {
          if(picks.length>=limit)break;
          if(needs[pos].need>0&&!counts[pos]&&groups[pos].length)add(pos);
        }
        const weight=pos=>{
          const n=needs[pos];
          if(n.projected>=n.maxProjected)return 0;
          // Covered positions can still receive a small number of upgrade targets.
          return n.need>0?n.need+Math.min(2,n.qualityGap/8)+Math.min(2,n.successionGap/3)+n.critical*.5:
            .2+Math.min(.8,n.qualityGap/20+n.successionGap/10);
        };
        while(picks.length<limit) {
          const available=POS.filter(pos=>groups[pos].length&&weight(pos)>0);
          if(!available.length)break;
          available.sort((a,b)=>weight(b)/(counts[b]+1)-weight(a)/(counts[a]+1)||
            recommendationScore(groups[b][0],needs)-recommendationScore(groups[a][0],needs));
          add(available[0]);
        }
        return picks;
      }
      function trimOverfullBoard() {
        if (!G || !Array.isArray(G.rec)) return 0;
        let board = G.rec.filter((r) => r.t),
          removed = Math.max(0, board.length - BOARD_LIMIT);
        if (!removed) return 0;
        const needs=positionNeeds();
        board.sort(
          (a, b) => recommendationScore(b,needs) - recommendationScore(a,needs) || a.nr - b.nr,
        );
        board.slice(BOARD_LIMIT).forEach((r) => (r.t = 0));
        G.log = Array.isArray(G.log) ? G.log : [];
        G.log.unshift(
          removed + ' prospects removed from your recruiting board to meet the 40-player limit.',
        );
        G.log.length = Math.min(G.log.length, 12);
        return removed;
      }
      function boardRecruits() {
        let recruits = G.rec.filter((r) => r.t),
          margin = (r) => r.me - r.them,
          gap = (r) => Math.max(0,commitInterest()-r.me,commitLead(r)-margin(r)) +
            4*Math.max(0,recruitReadyWeek(r)-Math.min(G.week,12))+(contactFresh(r,decisionContactWindow(r))?0:6);
        if (F.boardSort === 'Interest') recruits.sort((a, b) => b.me - a.me || a.nr - b.nr);
        else if (F.boardSort === 'Lead')
          recruits.sort((a, b) => margin(b) - margin(a) || a.nr - b.nr);
        else if (F.boardSort === 'Stars')
          recruits.sort((a, b) => b.stars - a.stars || b.rt - a.rt || a.nr - b.nr);
        else if (F.boardSort === 'National rank') recruits.sort((a, b) => a.nr - b.nr);
        else if(F.boardSort==='Decision window') recruits.sort((a,b)=>Number(!!a.st)-Number(!!b.st)||recruitReadyWeek(a)-recruitReadyWeek(b)||gap(a)-gap(b)||a.nr-b.nr);
        else if (F.boardSort === 'Position')
          recruits.sort((a, b) => a.pos.localeCompare(b.pos) || a.nr - b.nr);
        else
          recruits.sort(
            (a, b) =>
              Number(!!a.st) - Number(!!b.st) ||
              Number(a.ni) - Number(b.ni) ||
              Number(!a.of) - Number(!b.of) ||
              gap(a) - gap(b) ||
              a.nr - b.nr,
          );
        return recruits;
      }
      function autoBoard() {
        let slots = Math.max(0, BOARD_LIMIT - boardCount()),
          picks = suggestedRecruits(slots);
        picks.forEach((r) => (r.t = 1));
        F.recruitingView = 'My board';
        if (picks.length)
          say(
            'Added ' +
              picks.length +
              ' suggested recruits to your board (' +
              boardCount() +
              '/' +
              BOARD_LIMIT +
              ').',
            'Recruiting',
          );
        save(true);
        render();
      }
      // Optional explicit refresh for older/lopsided boards. Preserve current
      // offers and our commitments; discard inactive or unoffered targets only.
      function rebalanceBoard() {
        let removed=0;
        for(const r of G.rec) {
          if(r.t&&r.st!=='won'&&(r.st||r.ni||!r.of)){r.t=0;removed++;}
        }
        if(removed)say('Rebalanced '+removed+' inactive or unoffered board targets; active offers and your commits are preserved.','Recruiting');
        autoBoard();
      }
      function target(i) {
        let r = G.rec[i];
        if (!r.t && r.ni) return;
        if (!r.t && boardCount() >= BOARD_LIMIT) {
          say('Your recruiting board is full. Remove a recruit before adding another.', 'Recruiting');
          save(true);
          render();
          return;
        }
        r.t = r.t ? 0 : 1;
        save(true);
        render();
      }

      // A transfer risk is a forecast, not a guaranteed open scholarship.
      // Before signing day preserve slots for all eligible potential returners;
      // once the season is finished, morale-based departures are settled.
      const initialClassCapacity=teamName=>Math.min(25,Math.max(0,ROSTER_LIMIT-
        (G.done?expectedReturners(G.rosters[teamName]):scholarshipReturners(G.rosters[teamName]).length)));
      function classSlots(teamName, index = null) {
        if (!G.rosters[teamName]) return 0;
        const committed=index ? (index.get(teamName)||[]).length : classFor(teamName).length;
        return Math.max(0,initialClassCapacity(teamName)-committed);
      }
      // Reserve a modest fraction of real openings for the portal, but never
      // reserve the last places needed to cover critical two-deep shortages.
      function portalReserve(teamName=school().n, needs=positionNeeds(teamName), slots=classSlots(teamName)) {
        if(teamName!==school().n)return 0;
        const initial=initialClassCapacity(teamName);
        const critical=POS.reduce((sum,pos)=>sum+needs[pos].critical,0);
        return Math.min(4,Math.floor(initial/6),Math.max(0,slots-critical));
      }
      function recruitingSlots(teamName,needs=positionNeeds(teamName)) {
        const slots=classSlots(teamName);
        return Math.max(0,slots-portalReserve(teamName,needs,slots));
      }
      // Manual commitments may exceed a positional target by one or two,
      // provided they do not use a slot needed to cover another critical shortage.
      function humanCanCommit(r,needs=positionNeeds(),slots=recruitingSlots(school().n,needs)) {
        const n=needs[r.pos];
        if(slots<=0||n.projected>=n.maxProjected)return false;
        const criticalOther=POS.reduce((sum,pos)=>sum+(pos===r.pos?0:needs[pos].critical),0);
        return n.critical>0||slots>criticalOther;
      }
      function commitRecruit(r, teamName) {
        r.st = teamName === school().n ? 'won' : 'lost';
        r.committedTo = teamName;
        if(teamName!==school().n)r.of=0; // release the offer when a recruit chooses another school
        r.commitWeek = G.week;
        r.commitPhase = G.done ? 'signing' : 'season';
      }
      // Weekly national recruiting: the same fit model as signing day,
      // with staggered prospect readiness, cumulative class pacing and a
      // modest current-season form bonus. Only the regular-season calendar
      // triggers weekly CPU rounds, so playoff length cannot grant extra ones.
      // Cumulative decision windows: a small early group, a larger fall
      // group, and about 20% who wait for signing day. The identity-based
      // schedule is stable across save/reload and does not depend on the user.
      const DECISION_CURVE=[.025,.05,.08,.12,.17,.24,.32,.41,.50,.60,.70,.80];
      const CPU_CLASS_PACE=[.03,.05,.08,.11,.15,.20,.26,.33,.41,.50,.60,.70];
      function recruitReadyWeek(r) {
        const roll=recruitRoll(r,'commit-week')/4294967296;
        const i=DECISION_CURVE.findIndex(limit=>roll<limit);
        return i<0?13:i+1;
      }
      // Existing saves can infer recent contact from recorded actions without
      // pretending that a scouting report or an offer is ongoing contact.
      function lastRecruitContact(r) {
        if(Number.isInteger(r.contactWeek))return r.contactWeek;
        const history=(r.k||[]).filter(line=>!line.includes('broke down his film')&&!line.includes('offer withdrawn')).map(line=>Number(/^Week (\d+):/.exec(line)?.[1]||0));
        return Math.max(0,r.lw||0,r.vw||0,r.cvw||0,r.pw||0,...history);
      }
      const contactFresh=(r,window=3,week=G.week)=>{
        const last=lastRecruitContact(r);
        return last>0&&last<=week&&week-last<=window;
      };
      const decisionContactWindow=(r,week=G.week)=>recruitReadyWeek(r)<=week+1?1:3;
      const plannerContactWindow=r=>Math.min(2,decisionContactWindow(r));
      const commitInterest=(week=G.week)=>week<=4?76:70;
      const commitLead=(r,week=G.week)=>Math.min(week<=4?12:10,Math.max(4,100-r.them));
      function readyForHumanCommit(r,week=G.week) {
        const ready=recruitReadyWeek(r);
        return !r.st&&r.t&&r.of&&!r.ni&&ready<=12&&week>=ready&&
          contactFresh(r,decisionContactWindow(r,week),week)&&r.me>=commitInterest(week)&&r.me-r.them>=commitLead(r,week);
      }
      function contestedOffer(r,week=G.week) {
        return r.t&&r.of&&!r.ni&&contactFresh(r,3,week)&&r.me>=r.them-8&&
          week<recruitReadyWeek(r)+2;
      }
      function signingDayEligible(r) {
        return !r.st&&r.t&&r.of&&!r.ni&&r.me>=58&&r.me>r.them&&(contactFresh(r,2)||contactFresh(r,2,Math.min(12,G.week)));
      }
      function withdrawOffer(i) {
        const r=G.rec[i];
        if(G.done||!r?.of||r.st==='won')return;
        r.of=0;
        if(!r.st) {
          r.me=cl(r.me-12);
          r.k=[...(r.k||[]),'Week '+G.week+': Scholarship offer withdrawn (-12)'].slice(-8);
          say('Withdrew the scholarship offer to '+r.n+'.','Recruiting');
        }
        save(true);render();
      }
      function cpuPositionVacancies(teamName, signed, weekly) {
        const needs={...ROSTER_SIZES};
        for(const p of G.rosters[teamName]) if(!p.walkOn&&canReturn(p)&&(weekly||p.m>=35))needs[p.pos]--;
        for(const r of signed)needs[r.pos]--;
        return needs;
      }
      function cpuCanCommit(r) {
        return classSlots(r.rv)>0&&cpuPositionVacancies(r.rv,classFor(r.rv),!G.done)[r.pos]>0;
      }
      function assignCpuRecruits(weekly = false) {
        const index = recruitCommitIndex(), managed = school().n;
        const teams = SCHOOLS.filter(team=>team.n!==managed).map((team,idx)=>{
          const signed = index.get(team.n)||[], capacity = initialClassCapacity(team.n);
          const slots = Math.max(0, (weekly ? Math.ceil(capacity * (CPU_CLASS_PACE[Math.min(12,G.week)-1]||0)) : capacity) - signed.length);
          // During the season do not assume unhappy scholarship players will leave.
          const needs=cpuPositionVacancies(team.n,signed,weekly);
          const record = G.std[team.n], form = record[2]-record[3];
          return {team, salt:Math.imul(idx+1,0x9e3779b9), slots, needs,
            form:Math.max(-.25, Math.min(.25,form*.025)),
            home:HOME[team.n],region:REGION_BY_STATE[HOME[team.n]],
            fit:Object.fromEntries(RECRUIT_TIERS.map(k=>[k,recruitFit(team,k)]))};
        }).filter(t=>t.slots>0);
        let count=0, remaining=teams.reduce((sum,t)=>sum+t.slots,0);
        const candidatesByPos=Object.fromEntries(POS.map(pos=>[pos,teams.filter(t=>t.needs[pos]>0)]));
        // The pool is ranked, but sorting also supports older/imported pools.
        for(const r of G.rec.filter(r=>!r.st&&(!weekly||recruitReadyWeek(r)<=G.week)).sort((a,b)=>b.rt-a.rt)) {
          if(!remaining)break;
          // Give genuinely contested offered targets a chance to decide later.
          // A board listing alone does not block CPU recruiting.
          if(weekly&&contestedOffer(r)) continue;
          let target=null,best=-Infinity;
          const baseHash=hash(r,'fit'),region=REGION_BY_STATE[r.h];
          for(const candidate of candidatesByPos[r.pos]) {
            if(candidate.slots<=0||candidate.needs[r.pos]<=0) continue;
            const score=candidate.fit[r.stars]+candidate.form+
              (candidate.home===r.h?TEAM_FIT.sameStateBonus:candidate.region===region?TEAM_FIT.sameRegionBonus:0)+
              Math.min(TEAM_FIT.maxPositionNeedBonus,candidate.needs[r.pos]*TEAM_FIT.positionNeedBonus)+
              (candidate.team.n===r.rv?TEAM_FIT.rivalCommitBonus+r.them*TEAM_FIT.rivalInterestWeight:0)-
              Math.log(-Math.log(mixRecruitHash(baseHash^candidate.salt)/4294967296));
            if(score>best){best=score;target=candidate;}
          }
          if(target) {
            commitRecruit(r,target.team.n);
            target.slots--;target.needs[r.pos]--;count++;remaining--;
            if(weekly&&r.t) say(r.n+' commits to '+target.team.n+'.','Recruiting');
          }
        }
        return count;
      }

      // Apply recruiting actions and update prospect interest.
      function act(i, type, batch) {
        let r = G.rec[i],
          c = ratings(G.coach),
          cost = { call: 1, visit: 3, campus: 3, nil: 1, offer: 1, scout: 1, reach: 2 }[type] || 2,
          g = 0,
          note = '';
        if (!r || G.ap < cost || r.st || (r.ni && type !== 'reach')) return;
        if (type === 'nil') {
          if (r.paid || G.nil < r.ask) return;
          G.nil -= r.ask;
          r.paid = true;
          g = r.want === 0 ? 22 : second(r) === 0 ? 15 : 9;
          note = 'NIL offer made';
        }
        if (type === 'call') {
          if (r.lw === G.week) {
            r.cw++;
            g = -5;
            note = 'He felt crowded by another call';
            if (r.cw > 2) r.ni = 1;
          } else {
            r.lw = G.week;
            r.cw = 1;
            g = R(3, 7);
            r.known = (r.known || 0) + 1;
            note = 'Phone call';
          }
        }
        if (type === 'scout') {
          if (r.sc) return;
          r.sc = 1;
          r.sw = G.week;
          note = 'Staff broke down his film';
        }
        if (type === 'offer') {
          if (r.of) return;
          if (G.rec.filter((x) => x.of).length >= 40) {
            say('All 40 offers are out.');
            return render();
          }
          r.of = 1;
          g = 8;
          note = 'Scholarship offered';
        }
        if (type === 'visit') {
          if (r.vw === G.week) return;
          r.vw = G.week;
          g = Math.round(((c.rec - 55) / 3) * (0.5 + G.trust / 120)) + (r.want === 3 ? 7 : 0);
          G.trust = cl(G.trust - 2);
          note = G.coach + ' visited the family';
        }
        if (type === 'campus') {
          if (r.cvw === G.week) return;
          r.cvw = G.week;
          g = Math.round(
            R(7, 12) +
              (r.want === 1 && G.w > G.l ? 7 : 0) +
              (r.want === 2 && G.roster[r.pos] < prestige(school()) - 2 ? 9 : 0) +
              (morale() - 60) / 6,
          );
          note = 'Campus visit';
        }
        if (type[0] === 'p') {
          if (r.pw === G.week) return;
          r.pw = G.week;
          let k = +type[1];
          g = k === r.want ? 13 : k === second(r) ? 7 : -6;
          note = PITCH[k] + ' pitch ' + (g > 0 ? 'landed' : 'fell flat');
        }
        if (type === 'reach') {
          r.tries = (r.tries || 0) + 1;
          if (Math.random() < 0.15 + G.trust / 400 + (HOME[school().n] === r.h ? 0.2 : 0)) {
            r.ni = 0;
            g = 6;
            note = 'He agreed to listen';
          } else note = 'He is still not interested';
        }
        if (type === 'call' || type === 'visit' || type === 'campus') g += recruitingContactBonus();
        G.ap -= cost;
        if (!r.ni) {
          if (r.t || boardCount() < BOARD_LIMIT) r.t = 1;
          else if (type === 'reach') note += '; your board is full, so he was not added';
        }
        if(type!=='scout')r.contactWeek=G.week;
        r.me = cl(r.me + g);
        r.k = [
          ...(r.k || []),
          'Week ' + G.week + ': ' + note + (g ? ' (' + (g > 0 ? '+' : '') + g + ')' : ''),
        ].slice(-8);
        if (!batch) {
          say(r.n + ': ' + note + '.', 'Recruiting');
          save(true);
          render();
        }
        return true;
      }
      // One balanced planner: interest required is the maximum of the interest
      // and lead deficits, not their sum (a gain improves both). Keep a buffer
      // against the next weekly simulation, particularly before early decision windows.
      const autoInterestTarget = r => Math.min(100,Math.max(commitInterest()+5,r.them+commitLead(r)+5));
      const autoGap = r => Math.max(0,autoInterestTarget(r)-r.me);
      const autoSecure = r => r.of && autoGap(r)===0 &&
        contactFresh(r,plannerContactWindow(r))&&r.me-r.them>=commitLead(r);
      function autoPositionPriority(r,needs) {
        const n=needs[r.pos], upgrade=Math.max(0,publicRecruitRating(r)-n.starterFloor);
        return (n.critical?22+4*Math.min(3,n.critical):0)+16*n.need/ROSTER_SIZES[r.pos]+
          1.5*Math.min(6,n.need)+.45*Math.min(12,n.qualityGap)+Math.min(5,n.successionGap)+
          .65*Math.min(15,upgrade)+.6*(publicRecruitRating(r)-55)+recruitUpsideValue(r)-
          (n.need?0:20);
      }
      // Model the visible or expected action gains, without reading an unknown
      // priority or second preference. Actual outcomes still go through act().
      function autoAction(r,room,offers,slots,context) {
        const gap=autoGap(r), actions=[], {recBoost,coachRec,mood}=context;
        const add=(type,cost,gain,extra=0,penalty=0)=>{
          if(cost>room)return;
          const useful=Math.max(0,Math.min(gap,100-r.me,gain));
          const value=(useful+extra)/cost-penalty;
          if(value>0)actions.push({type,cost,value});
        };
        if(!r.of && offers<40 && (r.known || gap<=16))
          add('offer',1,8,7);
        if(r.lw!==G.week && (gap>0||r.of&&!contactFresh(r,plannerContactWindow(r))))
          add('call',1,5+recBoost,(r.known?0:6)+(r.of&&!contactFresh(r,plannerContactWindow(r))?8:0));
        if(r.known && r.pw!==G.week)
          add('p'+r.want,2,13);
        if(r.known && !r.paid && G.nil>=r.ask && gap>0) {
          const gain=r.want===0?22:r.known>1?(second(r)===0?15:9):11;
          // Scale the opportunity cost by remaining class capacity and funds.
          const share=r.ask/Math.max(.15,G.nil/Math.max(1,slots));
          add('nil',1,gain,0,Math.min(20,3*share)+ (gap<6?4:0));
        }
        if(r.cvw!==G.week && gap>0) {
          const gain=9.5+recBoost+(mood-60)/6+
            (r.known&&r.want===1&&G.w>G.l?7:0)+
            (r.known&&r.want===2&&G.roster[r.pos]<prestige(school())-2?9:0);
          add('campus',3,gain);
        }
        if(r.vw!==G.week && G.trust>=55 && gap>0)
          add('visit',3,Math.round(((coachRec-55)/3)*(.5+G.trust/120))+
            (r.known&&r.want===3?7:0)+recBoost,0,.5);
        return actions.sort((a,b)=>b.value-a.value||a.cost-b.cost)[0]||null;
      }
      function autoPlan(limit=G.ap) {
        const start=G.ap, budget=Number.isFinite(limit)?Math.min(start,Math.max(0,Math.floor(limit))):0,
          floor=start-budget, used={}, touched=new Set(),
          base=positionNeeds(), availableSlots=recruitingSlots(school().n,base),
          board=G.rec.filter(r=>r.t&&!r.st&&!r.ni),
          context={recBoost:recruitingContactBonus(),coachRec:ratings(G.coach).rec,mood:morale()};
        let offers=G.rec.filter(r=>r.of).length, blocked='';
        // Scout at most a quarter of this action budget, and cap the whole
        // week (including prior manual scouting). Never scout late-season
        // targets automatically at the expense of closing their commitment.
        let scoutRoom=Math.min(Math.floor(budget/4),Math.max(0,
          (G.week<=4?3:G.week<=8?2:0)-G.rec.filter(r=>r.sw===G.week).length));
        // Re-evaluate coverage and legal actions after EVERY action, rather
        // than exhausting a stale round of targets and overspending on locks.
        while(G.ap>floor) {
          const needs=Object.fromEntries(POS.map(pos=>[pos,{...base[pos]}]));
          let slots=availableSlots;
          const secure=board.filter(autoSecure).sort((a,b)=>autoPositionPriority(b,needs)-autoPositionPriority(a,needs)||a.nr-b.nr);
          const reserved=new Set();
          for(const r of secure) {
            if(!humanCanCommit(r,needs,slots))continue;
            const n=needs[r.pos];
            n.projected++;n.need=Math.max(0,ROSTER_SIZES[r.pos]-n.projected);
            n.critical=Math.max(0,2*N[r.pos]-n.projected);slots--;reserved.add(r);
          }
          if(slots<=0){blocked='All remaining class slots are covered by commitments or strong leads.';break;}
          if(!board.length){blocked='No interested, uncommitted targets. Fill or rebalance your board.';break;}
          const candidates=[];
          for(const r of board) {
            if(reserved.has(r)||autoSecure(r)||!humanCanCommit(r,needs,slots))continue;
            if(!r.of&&offers>=40)continue;
            const gap=autoGap(r), behind=r.them-r.me;
            // Harder pursuits are possible early; narrow the search as
            // signing day approaches. Never spend on a capped-out interest bar.
            if(behind>(G.week<5?48:G.week<9?38:28)||gap>Math.max(24,(13-G.week)*7))continue;
            const action=autoAction(r,G.ap-floor,offers,slots,context);
            if(!action)continue;
            const score=autoPositionPriority(r,needs)-gap*(G.week<5?.45:G.week<9?.65:.9)+
              (r.of?5:0)+(r.known?2:0)+(touched.has(r)?2:0)+action.value*1.6+
              (recruitReadyWeek(r)<=G.week+2?5:0)+(r.of&&!contactFresh(r,plannerContactWindow(r))?4:0);
            candidates.push({r,action,score});
          }
          candidates.sort((a,b)=>b.score-a.score||a.r.nr-b.r.nr);
          if(!candidates.length){
            blocked=offers>=40?'Offer limit reached or no viable actions remain.':'No useful affordable actions remain on this board. Rebalance for fresh targets.';
            break;
          }
          // Explore viable alternative targets before making more offers. Use
          // only visible rating, interest, and need to decide whom to scout.
          // A high-upside report can change the next action's ranking.
          const best=candidates[0];
          const scout=scoutRoom>0&&G.ap-floor>=2&&candidates.find(c=>
            !c.r.sc && !c.r.of && autoGap(c.r)>8 &&
            c.score>=best.score-12 &&
            candidates.some(other=>other!==c && other.r.pos===c.r.pos &&
              other.score>=c.score-12));
          const {r,action}=scout?{r:scout.r,action:{type:'scout',cost:1}}:best,
            before=G.ap;
          if(!act(r.nr-1,action.type,true)||G.ap>=before){blocked='No legal action could be completed.';break;}
          if(action.type==='offer')offers++;
          if(action.type==='scout')scoutRoom--;
          const name=action.type[0]==='p'?'pitch':action.type;
          used[name]=(used[name]||0)+1;touched.add(r);
        }
        const spent=start-G.ap, parts=Object.entries(used).map(([k,v])=>v+' '+(k==='nil'?'NIL':k==='campus'?'campus visit':k==='visit'?'coach visit':k)+(v>1&&k!=='nil'?(k==='pitch'?'es':'s'):''));
        F.autoMsg='Auto-assigned '+spent+'/'+budget+' action points'+(spent?' across '+touched.size+' prospect'+(touched.size===1?'':'s')+': '+parts.join(', '):'')+'.'+
          (blocked?' '+blocked:'');
        F.autoKey=G.year+':'+G.week;
        if(spent)say(F.autoMsg,'Recruiting');
        save(true);render();
      }

      function simulateRecruitingWeek(win) {
        const form=Math.max(-4,Math.min(4,G.w-G.l)),
          resultSwing=(win?1.5:-1.5)+form*.22,
          recruiter=Math.round(boost('REC',68,10)/3),
          managed=school(),appeal=recruitingAppeal(managed),
          rivalAppeals=new Map(SCHOOLS.map(t=>[t.n,recruitingAppeal(t)])),
          rivalForms=new Map(SCHOOLS.map(t=>{
            const record=G.std[t.n];
            return [t.n,record[2]+record[3]?(record[2]-record[3])/(record[2]+record[3]):0];
          }));
        G.rec.forEach(r=>{
          if(r.st)return;
          const home=HOME[managed.n]===r.h?1:0,
            recent=contactFresh(r,2),
            rivalEdge=Math.max(-1.5,Math.min(1.5,(rivalAppeals.get(r.rv)-appeal)/(r.stars>=4?18:32))),
            // A winning program helps, but simply putting a prospect on a
            // board no longer raises his interest for months without contact.
            exposure=recent?1+recruiter:(r.of?-2.5:-1.5),
            rivalForm=(rivalForms.get(r.rv)||0)*.8,
            closingPush=recruitReadyWeek(r)<=G.week+2?1:0;
          r.me=cl(r.me+R(-2,2)+resultSwing+home+exposure);
          r.them=Math.min(94,cl(r.them+R(-2,3)+rivalEdge+rivalForm+closingPush));
        });
      }
