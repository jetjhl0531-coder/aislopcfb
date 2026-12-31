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
      function recruitFit(team, stars) {
        const a = recruitingAppeal(team);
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
      // Before signing day, other schools use their current recruiting strength
      // to estimate class quality, and your class adds an
      // estimate for the recruits on your board. On signing day every class is actual.
      function expectedAdds() {
        let slots = recruitingSlots(school().n);
        return G.rec
          .filter((r) => r.t && !r.st && !r.ni)
          .map((r) => ({ r, e: classPts(r) * Math.max(0, Math.min(0.9, (r.me - r.them + 25) / 50)) * (r.of ? 1 : 0.5) }))
          .sort((a, b) => b.e - a.e)
          .slice(0, slots);
      }
      function classTable(final = G.done) {
        let me = school().n,
          adds = final ? [] : expectedAdds(),
          projection = final ? null : recruitingProjection(),
          rows = SCHOOLS.map((x, idx) => {
            let mineRow = x.n === me;
            if (final || mineRow) {
              let l = classFor(x.n),
                c = (k) => l.filter((r) => r.stars === k).length;
              return {
                x, idx, n: l.length, s5: c(5), s4: c(4), s3: c(3), s2: c(2), s0: c(0),
                avg: l.length ? Math.round(l.reduce((a, r) => a + r.rt, 0) / l.length) : 0,
                pts: +(l.reduce((a, r) => a + classPts(r), 0) + adds.reduce((a, d) => a + d.e, 0)).toFixed(1),
              };
            }
            let [a5, a4, a3, a2, a0] = recruitingWeights(x, projection).map((v) => +v.toFixed(1));
            return { x, idx, n: 0, s5: a5, s4: a4, s3: a3, s2: a2, s0: a0, avg: 0, pts: +((a5 * 20 + a4 * 11 + a3 * 4 + a2 * 0.2 + a0 * 0.2) * 0.9).toFixed(1), proj: true };
          });
        rows.sort((a, b) => b.pts - a.pts || b.n - a.n || a.x.n.localeCompare(b.x.n));
        rows.forEach((r, i) => (r.rank = i + 1));
        rows.final = !!final;
        return rows;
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
      function suggestedRecruits() {
        const needs=positionNeeds();
        return G.rec
          .filter((r) => !r.st && !r.ni && !r.t)
          .sort((a, b) => recommendationScore(b,needs) - recommendationScore(a,needs) || a.nr - b.nr);
      }
      const boardCount = () => G.rec.filter((r) => r.t).length;
      // One definition of projected positional depth for the player, CPU,
      // and national generation. Ignore old commitments at season creation.
      function positionNeeds(teamName = school().n, includeCommits = true) {
        const returning = Object.fromEntries(POS.map(pos => [pos, 0])),
          commits = Object.fromEntries(POS.map(pos => [pos, 0]));
        (G.rosters[teamName] || []).forEach(x => {
          if (canReturn(x) && x.m >= 35) returning[x.pos]++;
        });
        if (includeCommits) (G.rec || []).forEach(r => {
          if (r.committedTo === teamName) commits[r.pos]++;
        });
        return Object.fromEntries(POS.map(pos => {
          const projected = returning[pos] + commits[pos],
            need = Math.max(0, ROSTER_SIZES[pos] - projected);
          return [pos, {returning:returning[pos], commits:commits[pos], projected, need,
            urgent:projected < N[pos]*2 || need >= Math.ceil(ROSTER_SIZES[pos]*.4)}];
        }));
      }

      function recommendationScore(r,needs=positionNeeds()) {
        let need = Math.min(POSITION_TARGETS[r.pos],needs[r.pos].need),
          home = HOME[school().n] === r.h ? 8 : 0;
        return r.stars * 12 + (r.me - r.them) * 0.65 + need * 4 + home;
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
          gap = (r) => Math.max(0, 70 - r.me) + Math.max(0, 10 - margin(r));
        if (F.boardSort === 'Interest') recruits.sort((a, b) => b.me - a.me || a.nr - b.nr);
        else if (F.boardSort === 'Lead')
          recruits.sort((a, b) => margin(b) - margin(a) || a.nr - b.nr);
        else if (F.boardSort === 'Stars')
          recruits.sort((a, b) => b.stars - a.stars || b.rt - a.rt || a.nr - b.nr);
        else if (F.boardSort === 'National rank') recruits.sort((a, b) => a.nr - b.nr);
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
          picks = suggestedRecruits().slice(0, slots);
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
        save();
        render();
      }
      function target(i) {
        let r = G.rec[i];
        if (!r.t && r.ni) return;
        if (!r.t && boardCount() >= BOARD_LIMIT) {
          say('Your recruiting board is full. Remove a recruit before adding another.', 'Recruiting');
          save();
          render();
          return;
        }
        r.t = r.t ? 0 : 1;
        save();
        render();
      }

      function classSlots(teamName) {
        if (!G.rosters[teamName]) return 0;
        let players = G.rosters[teamName],
          committed = G.rec.filter((r) => r.committedTo === teamName).length;
        return Math.max(0, Math.min(25, ROSTER_LIMIT - expectedReturners(players)) - committed);
      }
      const recruitingSlots = (teamName) =>
        Math.max(0, classSlots(teamName) - (teamName === school().n ? 4 : 0));
      function commitRecruit(r, teamName) {
        r.st = teamName === school().n ? 'won' : 'lost';
        r.committedTo = teamName;
      }
      // CPU may recruit only into a projected vacancy. Existing commitments
      // (including those in older saves) always remain intact.
      function cpuCanCommit(r) {
        return classSlots(r.rv) > 0 && positionNeeds(r.rv)[r.pos].need > 0;
      }
      function assignCpuRecruits() {
        let teams = SCHOOLS.filter(team => team.n !== school().n).map((team,idx) => {
          const depth = positionNeeds(team.n);
          return {
            team,
            salt: Math.imul(idx+1,0x9e3779b9),
            fit: Object.fromEntries(RECRUIT_TIERS.map(k=>[k,recruitFit(team,k)])),
            slots: classSlots(team.n),
            needs: Object.fromEntries(POS.map(pos => [pos, depth[pos].need])),
          };
        });
        G.rec
          .filter((r) => !r.st)
          .sort((a, b) => b.rt - a.rt)
          .forEach((r) => {
            let target = null,
              best = -Infinity,
              baseHash = hash(r,'fit');
            teams.forEach((candidate) => {
              if (!candidate.slots || !candidate.needs[r.pos]) return;
              let team = candidate.team,
                teamRegion = REGION_BY_STATE[HOME[team.n]],
                recruitRegion = REGION_BY_STATE[r.h],
                // Random-utility matching: log appeal plus modest location,
                // depth and rival preferences; independent per recruit/team.
                score = candidate.fit[r.stars] +
                  (HOME[team.n] === r.h ? TEAM_FIT.sameStateBonus : teamRegion === recruitRegion ? TEAM_FIT.sameRegionBonus : 0) +
                  Math.min(TEAM_FIT.maxPositionNeedBonus, candidate.needs[r.pos] * TEAM_FIT.positionNeedBonus) +
                  (team.n === r.rv ? TEAM_FIT.rivalCommitBonus + r.them * TEAM_FIT.rivalInterestWeight : 0) -
                  Math.log(-Math.log(mixRecruitHash(baseHash ^ candidate.salt) / 4294967296));
              if (score > best) {
                best = score;
                target = candidate;
              }
            });
            if (target) {
              commitRecruit(r, target.team.n);
              target.slots--;
              target.needs[r.pos] = Math.max(0, target.needs[r.pos] - 1);
            }
          });
      }

      // Apply recruiting actions and update prospect interest.
      function act(i, type, batch) {
        let r = G.rec[i],
          c = ratings(G.coach),
          cost = { call: 1, visit: 3, campus: 3, nil: 1, offer: 1, scout: 1, reach: 2 }[type] || 2,
          g = 0,
          note = '';
        if (G.ap < cost || r.st || (r.ni && type !== 'reach')) return;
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
          r.sc = 1;
          note = 'Staff broke down his film';
        }
        if (type === 'offer') {
          if (G.rec.filter((x) => x.of).length >= 40) {
            say('All 40 offers are out.');
            return render();
          }
          r.of = 1;
          g = 8;
          note = 'Scholarship offered';
        }
        if (type === 'visit') {
          g = Math.round(((c.rec - 55) / 3) * (0.5 + G.trust / 120)) + (r.want === 3 ? 7 : 0);
          G.trust = cl(G.trust - 2);
          note = G.coach + ' visited the family';
        }
        if (type === 'campus') {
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
        if (type === 'call' || type === 'visit' || type === 'campus') g += boost('REC', 68, 6);
        G.ap -= cost;
        if (!r.ni) {
          if (r.t || boardCount() < BOARD_LIMIT) r.t = 1;
          else if (type === 'reach') note += '; your board is full, so he was not added';
        }
        r.me = cl(r.me + g);
        r.k = [
          ...(r.k || []),
          'Week ' + G.week + ': ' + note + (g ? ' (' + (g > 0 ? '+' : '') + g + ')' : ''),
        ].slice(-8);
        if (!batch) {
          say(r.n + ': ' + note + '.', 'Recruiting');
          save();
          render();
        }
        return true;
      }
      // Spend weekly actions on the board automatically. Each round gives every open
      // prospect at most one action, closest to committing first: calls to learn
      // priorities, then offers, then matching pitches, then NIL and visits.
      function autoPlan(limit) {
        let start = G.ap,
          floor = Math.max(0, G.ap - Math.max(0, Math.floor(limit) || G.ap)),
          used = {},
          gap = (r) => Math.max(0, 70 - r.me) + Math.max(0, 10 - (r.me - r.them)),
          locked = (r) => r.of && r.me >= 70 && r.me - r.them >= 10,
          list = () =>
            G.rec
              .filter((r) => r.t && !r.st && !r.ni && !locked(r))
              .sort((a, b) => gap(a) - gap(b) || a.nr - b.nr),
          offers = () => G.rec.filter((x) => x.of).length,
          choose = (r) => {
            let room = G.ap - floor;
            if (r.them - r.me > 35) return null;
            if (!r.known && r.lw !== G.week && room >= 1) return ['call', 1];
            if (!r.of && offers() < 40 && room >= 1) return ['offer', 1];
            if (r.known && r.pw !== G.week && room >= 2) return ['p' + r.want, 2, 'pitch'];
            if (r.want === 0 && !r.paid && G.nil >= r.ask && room >= 1) return ['nil', 1];
            if (r.lw !== G.week && room >= 1) return ['call', 1];
            if (r.want === 3 && G.trust >= 55 && room >= 3) return ['visit', 3];
            if (room >= 3) return ['campus', 3];
            return null;
          };
        for (let round = 0; round < 10 && G.ap > floor; round++) {
          let did = false;
          for (let r of list()) {
            if (G.ap <= floor) break;
            let a = choose(r),
              before = G.ap;
            if (!a) continue;
            act(G.rec.indexOf(r), a[0], true);
            if (G.ap < before) {
              did = true;
              used[a[2] || a[0]] = (used[a[2] || a[0]] || 0) + 1;
            }
          }
          if (!did) break;
        }
        let spent = start - G.ap,
          parts = Object.entries(used).map(([k, v]) => v + ' ' + k + (v > 1 && k !== 'nil' ? 's' : ''));
        F.autoMsg = spent
          ? 'Auto-assigned ' + spent + ' action' + (spent > 1 ? 's' : '') + ': ' + parts.join(', ') + '.'
          : 'Nothing to do: every open prospect on your board is covered, uninterested, or already set to commit.';
        F.autoKey = G.year + ':' + G.week;
        if (spent) say(F.autoMsg, 'Recruiting');
        save();
        render();
      }

      function simulateRecruitingWeek(win) {
        let form = Math.max(-4, Math.min(4, G.w - G.l)),
          resultSwing = (win ? 2 : -2) + form * 0.35,
          recruiter = Math.round(boost('REC', 68, 10) / 3);
        G.rec.forEach((r) => {
          if (r.st) return;
          let home = HOME[school().n] === r.h ? 1 : 0,
            rival = SCHOOLS.find((x) => x.n === r.rv),
            rivalEdge = Math.max(-2, Math.min(2, (recruitingAppeal(rival) - recruitingAppeal(school())) / (r.stars >= 4 ? 15 : 30)));
          r.me = cl(r.me + R(-2, 2) + resultSwing + home + recruiter + (r.t ? 1 : 0));
          r.them = cl(r.them + R(-2, 3) + rivalEdge);
        });
      }
