// Player identity, roster construction, eligibility, morale, and development.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Player identity, profile defaults, and eligibility rules.
      const MAX_SEASONS = 5,
        MAX_AGE = 25,
        BOARD_LIMIT = 40,
        YR = ['', 'Fr', 'So', 'Jr', 'Sr', '5th'];
      let playerSerial = 0;
      const playerId = () => 'player-' + ++playerSerial;
      function rosterProfile(team) {
        let tier = ROSTER_CONFIG.prestigeTiers.find((x) => prestige(team) >= x.minPrestige),
          override = ROSTER_CONFIG.teamOverrides?.[team.n] || {},
          homeState = HOME[team.n],
          region = REGION_BY_STATE[homeState];
        if (!tier) throw new Error('No roster profile for ' + team.n + '.');
        return {
          ...tier,
          ...override,
          positionBias: { ...(tier.positionBias || {}), ...(override.positionBias || {}) },
          homeState,
          regionalBag: (REGIONAL_BAGS[region] || []).filter((x) => x.c !== homeState),
        };
      }
      function playerHometown(profile) {
        let roll = Math.random();
        if (profile.homeState && roll < profile.homeStateShare) return profile.homeState;
        if (
          roll < profile.homeStateShare + profile.regionalShare &&
          profile.regionalBag.length
        )
          return pick(profile.regionalBag).c;
        return pick(BAG).c;
      }
      const man = (pos, ovr, yr, h, team = school(), profile = rosterProfile(team)) => ({
        id: playerId(),
        n: name(),
        pos,
        ovr: Math.max(40, Math.min(99, Math.round(ovr))),
        yr,
        age: 17 + yr,
        seasonsUsed: yr - 1,
        approvedWaiverSeasons: 0,
        h: h || playerHometown(profile),
        out: 0,
        w: R(0, 3),
        m: R(55, 80),
      });
      const eligible = (x) =>
          Number.isInteger(x.age) &&
          x.age >= 0 &&
          Number.isInteger(x.seasonsUsed) &&
          x.seasonsUsed >= 0 &&
          x.age < MAX_AGE &&
          x.seasonsUsed < MAX_SEASONS + Math.max(0, x.approvedWaiverSeasons || 0),
        seasonsRemaining = (x) =>
          Math.max(
            0,
            Math.min(
              MAX_SEASONS + Math.max(0, x.approvedWaiverSeasons || 0) - x.seasonsUsed,
              MAX_AGE - x.age,
            ),
          ),
        at = (k) => G.players.filter((x) => x.pos === k && eligible(x)),
        conf = () => CONF[school().n];
      // Player development, captains, morale, and locker-room conversations.
      function positionRating(pos, roster) {
        const lineup = starters(pos, roster);
        return cl((lineup.reduce((sum, x) => sum + x.ovr, 0) + (N[pos] - lineup.length) * 50) / N[pos]);
      }
      function rate() {
        POS.forEach((k) => (G.roster[k] = positionRating(k, G.players)));
      }
      function captains() {
        ['QB', 'WR', 'OL', 'DL'].forEach((k) => {
          if (!at(k).some((x) => x.cap)) at(k)[0].cap = 1;
        });
      }
      const caps = () => ['QB', 'WR', 'OL', 'DL'].map((k) => at(k).find((x) => x.cap));
      const starters = (pos, roster = G.players) =>
        roster.filter((x) => x.pos === pos && eligible(x) && !x.out).slice(0, N[pos]);
      const starts = (x, roster = G.players) => starters(x.pos, roster).includes(x);
      const WHY = [
        'wants a better NIL deal',
        'wants to win more',
        'wants playing time',
        'never bonded with the coach',
      ];

      function moods(win, team=school(), chance=.5) {
        const managed=team.n===school().n, roster=managed?G.players:G.rosters[team.n];
        if(!roster) return;
        const depth=Object.fromEntries(POS.map(pos=>[pos,roster.filter(x=>x.pos===pos&&eligible(x)&&!x.out)]));
        roster.filter(eligible).forEach(x=>{
          const i=depth[x.pos].indexOf(x), on=i>=0&&i<N[x.pos], rotation=i>=0&&i<2*N[x.pos], young=x.seasonsUsed<=1;
          let d=win?1:-(.5+chance);
          if(!x.out) {
            d+=on?1:young?0:rotation?-.6:-1.3;
            if(x.w===2) d+=on?1:young?-.3:rotation?-1.5:-3.2;
          }
          if(x.w===0) d+=x.nil?1:x.ovr>=80?-1.2:-.4;
          if(x.w===1) d+=win?1:-chance*2;
          if(x.w===3) d+=(managed?G.trust:60)>=60?.7:-1.5;
          if(x.prom) {
            if(on){x.prom=0;d+=5;}
            else if(x.out) x.prom=Math.min(20,x.prom+1);
            else if(G.week>=x.prom){x.prom=0;d-=22;if(managed)post(x.n+' says you broke your playing time promise.','Program');}
          }
          const was=x.m;
          x.m=cl(x.m+d+(60-x.m)*.08);
          if(managed&&was>=35&&x.m<35) post(x.n+' ('+x.pos+') is unhappy and '+WHY[x.w]+'.','Program');
        });
      }
      function talk(t) {
        let x = G.players.find((p) => p.id === Q),
          cost = t === 'coach' ? 2 : 1,
          g = 0;
        x.d = x.d || {};
        if (G.ap < cost || x.d[t] === G.week || (t === 'nil' && (x.nil || G.nil < 0.4))) return;
        if (t === 'meet') {
          g = R(3, 8);
          x.known = 1;
        }
        if (t === 'nil') {
          G.nil -= 0.4;
          x.nil = 1;
          g = x.w === 0 ? 20 : 6;
        }
        if (t === 'play') {
          x.prom = G.week + 3;
          g = x.w === 2 ? 15 : 7;
        }
        if (t === 'plan') g = x.w === 1 ? (G.w >= G.l ? 13 : 5) : 2;
        if (t === 'coach') {
          g = Math.round((x.w === 3 ? 14 : 4) + (G.trust - 60) / 8);
          G.trust = cl(G.trust - 1);
        }
        G.ap -= cost;
        x.d[t] = G.week;
        x.m = cl(x.m + g);
        x.last = (g < 0 ? 'That backfired (' : 'Mood up (+') + g + ').';
        save();
        render();
      }

      // Build team rosters and maintain league-wide roster records.
      const TUNE = { lift: 0.45 };
      const rosterAnchor = (p) => (p < 62 ? p + (62 - p) * TUNE.lift : p);
      // Seed five fictional historical recruiting cohorts. Each position has
      // staggered eligibility, and scarce blue chips use the same team appeal
      // and incoming ability/development model as future recruiting classes.
      function makeOpeningRosters() {
        const rosters=Object.fromEntries(SCHOOLS.map(team=>[team.n,[]])),
          cohorts=Array.from({length:MAX_SEASONS},()=>[]),
          profiles=Object.fromEntries(SCHOOLS.map(team=>[team.n,rosterProfile(team)])),
          fit=Object.fromEntries(SCHOOLS.map(team=>[team.n,Object.fromEntries(RECRUIT_TIERS.map(k=>[k,recruitFit(team,k,true)]))]));
        for(const team of SCHOOLS) {
          let offset=R(0,MAX_SEASONS-1);
          for(const pos of POS) {
            for(let i=0;i<ROSTER_SIZES[pos];i++) {
              const used=offset++%MAX_SEASONS;
              cohorts[used].push({team,pos,used});
            }
          }
        }
        for(const cohort of cohorts) {
          const quotas=recruitStarQuotas(recruitPoolSize(cohort.length));
          let remaining=cohort;
          // Historical enrolled classes, not the whole unsigned prospect pool.
          // Keep a small lower-tier tail; allocate rare tiers without replacement.
          const lower=Math.max(0,cohort.length-quotas[5]-quotas[4]-quotas[3]);
          quotas[2]=Math.round(lower*.90);
          for(const stars of RECRUIT_TIERS) {
            const count=stars===0?remaining.length:Math.min(quotas[stars],remaining.length);
            if(!count)continue;
            const ranked=remaining.map(slot=>({slot,score:fit[slot.team.n][stars]-
              Math.log(-Math.log(Math.max(1e-12,Math.min(1-1e-12,Math.random()))))}))
              .sort((a,b)=>b.score-a.score);
            for(const {slot:{team,pos,used}} of ranked.slice(0,count)) {
              const profile=profiles[team.n], h=playerHometown(profile),
                r={pos,stars,rt:R(...recruitRatingRange[stars]),n:name(),city:h,nr:playerSerial+1,h,age:R(18,19),want:R(0,3)},
                player=incomingPlayer(r,team,profile);
              player.age+=used;player.yr=used+1;player.seasonsUsed=used;
              for(let year=0;year<used;year++)player.ovr=Math.min(99,player.ovr+annualDevelopment(ratings(team.coach).dev,player.growth));
              rosters[team.n].push(player);
            }
            remaining=ranked.slice(count).map(x=>x.slot);
          }
        }
        for(const team of SCHOOLS)rosters[team.n].sort((a,b)=>POS.indexOf(a.pos)-POS.indexOf(b.pos)||b.ovr-a.ovr);
        return rosters;
      }
      function completeRoster(players, team) {
        let roster = players.filter((x) => x && typeof x === 'object');
        roster.forEach((x) => {
          if (typeof x.id !== 'string') x.id = playerId();
          x.yr = Math.max(1, Math.min(5, Math.floor(Number(x.yr) || 1)));
          if (!Number.isInteger(x.age)) x.age = 17 + x.yr;
          x.age = Math.max(0, x.age);
          if (!Number.isInteger(x.seasonsUsed)) x.seasonsUsed = x.yr - 1;
          x.seasonsUsed = Math.max(0, x.seasonsUsed);
          if (!Number.isInteger(x.approvedWaiverSeasons) || x.approvedWaiverSeasons < 0)
            x.approvedWaiverSeasons = 0;
          if (!Number.isInteger(x.m)) x.m = 60;
          if (!Number.isInteger(x.w)) x.w = R(0, 3);
          if (!Number.isInteger(x.out)) x.out = 0;
        });
        roster = roster.filter(eligible).slice(0, ROSTER_LIMIT);
        let counts = Object.fromEntries(POS.map((k) => [k, roster.filter((x) => x.pos === k).length]));
        let profile = roster.length < ROSTER_LIMIT ? rosterProfile(team) : null;
        while (roster.length < ROSTER_LIMIT) {
          let pos = POS.filter(k=>counts[k]<ROSTER_SIZES[k]).sort((a,b)=>
            Math.max(0,2*N[b]-counts[b])-Math.max(0,2*N[a]-counts[a]) ||
            (ROSTER_SIZES[b]-counts[b])/ROSTER_SIZES[b]-(ROSTER_SIZES[a]-counts[a])/ROSTER_SIZES[a]
          )[0] || POS[roster.length % POS.length],
            position = ROSTER_CONFIG.positions[pos],
            yr = 1,
            walkOn = Object.assign(
              man(
                pos,
                Math.max(45,Math.min(62,rosterAnchor(prestige(team))+
                  R(...profile.ratingOffsets)+position.ratingBias+
                  (profile.positionBias[pos]||0)+(profile.ratingAdjustment||0)+ROSTER_CONFIG.walkOnRatingOffset)),
                yr,
                undefined,
                team,
                profile,
              ),
              { walkOn: true },
            );
          roster.push(walkOn);
          counts[pos]++;
        }
        return roster;
      }
      function ensureLeagueRosters() {
        let savedRosters = G.rosters && typeof G.rosters === 'object' ? G.rosters : {},
          legacyPlayers = Array.isArray(G.players) ? G.players : null,
          migratingLegacy = G.rosterVersion !== 1 && !Object.keys(savedRosters).length;
        playerSerial = Math.max(
          playerSerial,
          ...Object.keys(G.gameStats?.players||{}).map(id=>Number(id.slice(7))||0),
          ...Object.values(savedRosters)
            .filter(Array.isArray)
            .flat()
            .concat(legacyPlayers || [])
            .map((x) => Number(String(x.id || '').replace('player-', '')) || 0),
        );
        const opening=SCHOOLS.some(team=>!Array.isArray(savedRosters[team.n])&&!(team.n===school().n&&legacyPlayers))
          ?makeOpeningRosters():null;
        G.rosters = Object.fromEntries(
          SCHOOLS.map((team) => {
            let players = Array.isArray(savedRosters[team.n])
              ? savedRosters[team.n]
              : team.n === school().n && legacyPlayers
                ? legacyPlayers
                : opening[team.n];
            return [team.n, completeRoster(players, team)];
          }),
        );
        G.players = G.rosters[school().n];
        if (migratingLegacy) {
          (G.caps || []).forEach((c) => {
            let player = G.players.find((x) => x.n === c.n);
            if (player) {
              player.cap = 1;
              player.m = c.m;
            }
          });
        }
        G.rosterVersion = 1;
        captains();
        if (Array.isArray(G.rec))
          G.rec.forEach((r) => {
            if (r.st === 'won' && !r.committedTo) r.committedTo = school().n;
            else if (r.st === 'lost' && !r.committedTo) r.committedTo = r.rv;
          });
      }

      // Track recruiting class limits and assign CPU signees to their schools.
      const canReturn = x => eligible(x) && x.age+1<MAX_AGE &&
        x.seasonsUsed+1<MAX_SEASONS+x.approvedWaiverSeasons;
      // Walk-ons occupy roster places today, but do not block future signings.
      function scholarshipReturners(players, confirmed=false) {
        return players.filter(x=>!x.walkOn&&canReturn(x)&&(!confirmed||x.m>=35));
      }
      function expectedReturners(players) {
        return scholarshipReturners(players,true).length;
      }

      // Convert signees to roster players and process offseason movement.
      const freshmanRange = {5:[78,86],4:[72,80],3:[65,73],2:[55,65],0:[48,58]};
      function recruitOverall(r) {
        const [lo,hi]=freshmanRange[r.stars], [min,max]=recruitRatingRange[r.stars],
          relative=Math.max(0,Math.min(1,(r.rt-min)/(max-min))),
          noise=Math.floor(recruitRoll(r,'ability')/4294967296*5)-2;
        return Math.round(lo+(hi-lo)*relative)+noise;
      }
      function recruitGrowth(r) {
        const p=pot(r);
        return p<2?-1:p<6?0:p<8?1:2;
      }
      function incomingPlayer(r, team, profile=rosterProfile(team)) {
        return Object.assign(man(r.pos, recruitOverall(r), 1, r.h, team, profile), {
          n: r.n,
          age: r.age || 18,
          seasonsUsed: 0,
          approvedWaiverSeasons: 0,
          stars: r.stars,
          growth: recruitGrowth(r),
          w: r.want,
          m: 75,
        });
      }
      const annualDevelopment=(dev,growth=0)=>Math.max(0,R(0,4)+Math.round((dev-78)/8)+growth);
      // Preserve scholarship returners and every valid signee first. Retain the
      // best veteran walk-ons only in positions with remaining depth vacancies.
      function retainWalkOns(scholarships,walkOns) {
        const counts=Object.fromEntries(POS.map(pos=>[pos,scholarships.filter(p=>p.pos===pos).length])), kept=[];
        for(const p of walkOns.slice().sort((a,b)=>b.ovr-a.ovr)) {
          if(scholarships.length+kept.length>=ROSTER_LIMIT)break;
          if(counts[p.pos]<ROSTER_SIZES[p.pos]){kept.push(p);counts[p.pos]++;}
        }
        return kept;
      }
      function offseason(players, signed, dev, team) {
        let gone = players.filter((x) => canReturn(x) && x.m < 35),
          left = gone.map((x) => x.n + ' (' + WHY[x.w] + ')'),
          staying = players.filter((x) => eligible(x) && !gone.includes(x));
        const previousStarters=new Set(POS.flatMap(pos=>starters(pos,players))),
          ocDevelopment=coordinatorDevelopment(team,'OC'),dcDevelopment=coordinatorDevelopment(team,'DC');
        staying.forEach((x) => {
          x.priorOvr=x.ovr;
          x.returningStarter=previousStarters.has(x)?1:0;
          x.nil = x.prom = 0;
          x.d = {};
          x.m = cl((x.m + 60) / 2);
          x.age++;
          x.seasonsUsed++;
          x.yr = Math.min(5, x.yr + 1);
          x.out = 0;
          x.ovr = Math.min(
            99,
            x.ovr +
              annualDevelopment(dev,x.growth) +
              (['QB','RB','WR','OL'].includes(x.pos)?ocDevelopment:dcDevelopment),
          );
        });
        let eligiblePlayers = staying.filter(eligible),
          grads = staying.length - eligiblePlayers.length,
          returningScholarships=eligiblePlayers.filter(p=>!p.walkOn),
          returningWalkOns=eligiblePlayers.filter(p=>p.walkOn),
          newcomers = signed
            .slice(0, ROSTER_LIMIT - returningScholarships.length)
            .map((r) => incomingPlayer(r, team)),
          scholarships=returningScholarships.concat(newcomers),
          keptWalkOns=retainWalkOns(scholarships,returningWalkOns),
          roster = completeRoster(scholarships.concat(keptWalkOns), team);
        roster = POS.flatMap((k) =>
          roster.filter((x) => x.pos === k).sort((a, b) => b.ovr - a.ovr),
        );
        return [roster, left, grads, returningWalkOns.length-keptWalkOns.length];
      }
      function up(id) {
        let l = G.players,
          i = l.findIndex((x) => x.id === id),
          j = i - 1;
        while (j >= 0 && (!eligible(l[j]) || l[j].pos !== l[i].pos)) j--;
        if (i < 0 || !eligible(l[i]) || j < 0) return;
        [l[i], l[j]] = [l[j], l[i]];
        rate();
        save();
        render();
      }
