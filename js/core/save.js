// Save serialization, import/export, storage validation, and migration support.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Save the current dynasty and support validated JSON backup import/export.
      // Rosters for all schools dominate the save size, so they are stored as arrays
      // of values without repeating field names. Older object-style saves still load.
      const LEGACY_PACK_KEYS = ['id', 'n', 'pos', 'ovr', 'yr', 'age', 'seasonsUsed', 'approvedWaiverSeasons', 'h', 'out', 'w', 'm', 'cap'];
      const PACK_KEYS = [...LEGACY_PACK_KEYS, 'priorOvr', 'returningStarter'];
      const PACK_KEY_SET = new Set(PACK_KEYS);
      const packRosters = (rosters) => {
        let t = {};
        for (let team in rosters)
          t[team] = rosters[team].map((p) => {
            let row = PACK_KEYS.map((k) => (p[k] === undefined ? null : p[k])),
              extra = null;
            for (let k in p) if (!PACK_KEY_SET.has(k)) (extra ||= {})[k] = p[k];
            if (extra) row.push(extra);
            return row;
          });
        return { _p: 1, k: PACK_KEYS, t };
      };
      const MAX_SAVE_SIZE = 20 * 1024 * 1024;
      const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
      const isInt = (v, min = 0, max = Number.MAX_SAFE_INTEGER) =>
        Number.isSafeInteger(v) && v >= min && v <= max;
      const isText = (v) => typeof v === 'string' && v.length > 0;
      const isTeam = (v) => schoolsByName.has(v);
      const isState = (v) => typeof v === 'string' && Object.hasOwn(REGION_BY_STATE, v);
      const isFlag = (v) => v === true || v === false || v === 0 || v === 1;
      const optional = (v, check) => v === undefined || check(v);
      const listOf = (v, check, max = Infinity) =>
        Array.isArray(v) && v.length <= max && v.every(check);
      const textList = (v) => listOf(v, (x) => typeof x === 'string');

      // Saves contain plain game data, never HTML. Reject markup/attribute delimiters
      // and prototype-manipulating keys before unpacking or rendering any imported value.
      // Apostrophes and ampersands in legitimate names (e.g. O'Brien, Texas A&M) are fine.
      function checkSaveTree(v, depth = 0) {
        if (depth > 32) throw new Error('Save is nested too deeply.');
        if (typeof v === 'string') {
          if (/[<"\u0000-\u001f]/.test(v)) throw new Error('Unsafe text in save.');
        } else if (typeof v === 'number') {
          if (!Number.isFinite(v)) throw new Error('Invalid number in save.');
        } else if (v && typeof v === 'object') {
          for (const [key, value] of Object.entries(v)) {
            if (['__proto__', 'constructor', 'prototype'].includes(key) || /[<"\u0000-\u001f]/.test(key))
              throw new Error('Unsafe key in save.');
            checkSaveTree(value, depth + 1);
          }
        }
      }
      const unpackSave = (g) => {
        if (g && g.rosters && g.rosters._p === 1) {
          const { k: keys, t: teams } = g.rosters;
          const validKeys=Array.isArray(keys)&&[LEGACY_PACK_KEYS,PACK_KEYS].some(schema=>
              keys.length===schema.length&&keys.every((k,i)=>k===schema[i]));
          if (!validKeys || !isRecord(teams))
            throw new Error('Invalid packed roster format.');
          let out = {};
          for (const [team, rows] of Object.entries(teams)) {
            if (!isTeam(team) || !Array.isArray(rows) || rows.length > ROSTER_LIMIT)
              throw new Error('Invalid packed roster.');
            out[team] = rows.map((row) => {
              if (!Array.isArray(row) || row.length < keys.length || row.length > keys.length + 1)
                throw new Error('Invalid packed player.');
              const extra = row[keys.length];
              if (extra !== undefined && (!isRecord(extra) || Object.keys(extra).some((k) => keys.includes(k))))
                throw new Error('Invalid packed player fields.');
              let p = {};
              keys.forEach((k, i) => {
                if (row[i] !== null) p[k] = row[i];
              });
              return Object.assign(p, extra);
            });
          }
          g.rosters = out;
        }
        return g;
      };
      // Validate the shapes and types used by game calculations and HTML/handler
      // interpolation. Fields added by older roster migrations may be absent.
      function verifySave(g) {
        const rating = (v) => isInt(v, 0, 100),
          week = (v) => isInt(v, 0, 20),
          want = (v) => isInt(v, 0, 3),
          flag = (v) => optional(v, isFlag),
          finite = (v) => typeof v === 'number' && Number.isFinite(v),
          player = (p) => isRecord(p) && isText(p.n) && POS.includes(p.pos) &&
            rating(p.ovr) && isInt(p.yr, 1, 5) && isState(p.h) &&
            optional(p.id, (id) => typeof id === 'string' && /^player-[1-9][0-9]*$/.test(id) &&
              isInt(Number(id.slice(7)), 1, Number.MAX_SAFE_INTEGER - 1000000)) &&
            optional(p.age, (v) => isInt(v, 0, 100)) &&
            optional(p.seasonsUsed, isInt) && optional(p.approvedWaiverSeasons, isInt) &&
            optional(p.out, week) && optional(p.w, want) && optional(p.m, rating) &&
            optional(p.prom, week) && flag(p.cap) && flag(p.nil) && flag(p.known) &&
            flag(p.walkOn) && flag(p.returningStarter) && optional(p.priorOvr, rating) && optional(p.stars, v=>[0,2,3,4,5].includes(v)) && optional(p.growth, v=>isInt(v,-1,2)) && optional(p.last, (v) => typeof v === 'string') &&
            optional(p.d, (v) => isRecord(v) && Object.values(v).every(week)),
          roster = (v) => listOf(v, player, ROSTER_LIMIT) &&
            new Set(v.filter((p) => p.id !== undefined).map((p) => p.id)).size ===
              v.filter((p) => p.id !== undefined).length,
          recruit = (r, i) => isRecord(r) && isText(r.n) && POS.includes(r.pos) &&
            isState(r.h) && isText(r.city) && isTeam(r.rv) &&
            [0,2,3,4,5].includes(r.stars) && isInt(r.rt, 0, 1000) &&
            r.nr === i + 1 && isInt(r.pr, 1) && isInt(r.sr, 1) &&
            want(r.want) && rating(r.me) && rating(r.them) && finite(r.ask) && r.ask >= 0 &&
            ['', 'won', 'lost'].includes(r.st) && optional(r.committedTo, isTeam) &&
            optional(r.contactWeek, week) && optional(r.commitWeek, week) && optional(r.commitPhase, v=>['season','signing'].includes(v)) &&
            optional(r.k, textList) && flag(r.watch) && flag(r.t) && flag(r.ni) && flag(r.of) &&
            flag(r.paid) && flag(r.sc) && optional(r.known, (v) => isFlag(v) || isInt(v)) &&
            optional(r.age, (v) => isInt(v, 16, 25)) &&
            [r.lw, r.cw, r.pw, r.vw, r.cvw, r.sw, r.tries].every((v) => optional(v, (n) => isInt(n))),
          record = (v) => Array.isArray(v) && v.length === 4 && v.every((x) => isInt(x)),
          teamList = (v) => listOf(v, isTeam) && new Set(v).size === v.length,
          pairs = (v) => listOf(v, (p) => Array.isArray(p) && p.length === 2 && teamList(p), 8),
          bracket = (b) => isRecord(b) && teamList(b.seeds) && b.seeds.length === 24 &&
            isInt(b.round, 1, 6) && isInt(b.me, -1, 23) &&
            optional(b.autos,v=>teamList(v)&&v.length===5&&v.every(n=>b.seeds.includes(n))) &&
            optional(b.out,v=>teamList(v)&&v.length<=4&&v.every(n=>!b.seeds.includes(n))) &&
            pairs(b.r1) && pairs(b.r2) && pairs(b.r3) && pairs(b.r4) &&
            optional(b.r5, pairs) && optional(b.champ, isTeam) &&
            [b.r1, b.r2, b.r3, b.r4, b.r5][Math.min(b.round, 5) - 1]?.length ===
              [8, 8, 4, 2, 1][Math.min(b.round, 5) - 1],
          event = (e) => isRecord(e) && isText(e.t) && listOf(e.o,
            (o) => Array.isArray(o) && o.length === 2 && isText(o[0]) && isRecord(o[1]) &&
              Object.entries(o[1]).every(([k, v]) =>
                ['nil', 'cap', 'trust', 'ad', 'boost', 'ap', 'r'].includes(k) ? finite(v) :
                  k === 'capId' ? isText(v) : k === 'rid' && isInt(v, 0, g.rec.length - 1)) &&
              (!o[1].r || isInt(o[1].rid, 0, g.rec.length - 1)), 10),
          trophies = (t) => isRecord(t) && isInt(t.nat) && textList(t.conf) &&
            textList(t.awards) && textList(t.picks) && optional(t.classes, textList) &&
            Array.isArray(t.riv) && t.riv.length === 2 && t.riv.every((v) => isInt(v)),
          portalPlayer = (x) => isRecord(x) && isText(x.n) && POS.includes(x.pos) &&
            isInt(x.yr, 1, 5) && rating(x.ovr) && want(x.w) && isTeam(x.from) &&
            isState(x.h) && ['', 'Signed', 'Said no', 'No roster spot'].includes(x.s) &&
            optional(x.age, (v) => isInt(v, 16, 25)) &&
            optional(x.seasonsUsed, isInt) && optional(x.approvedWaiverSeasons, isInt);
        const staffEntry = x => isRecord(x)&&isText(x.n)&&rating(x.r)&&finite(x.c)&&x.c>=0&&
          optional(x.inherited,isFlag)&&optional(x.acting,isFlag)&&optional(x.co,v=>listOf(v,isText,8));
        if (!isRecord(g) || !isInt(g.s, 0, SCHOOLS.length - 1) || !isInt(g.year, 1) ||
            !isText(g.coach) || !isInt(g.week, 1, 17) || !isInt(g.ap, 0, 20) ||
            !finite(g.nil) || g.nil < 0 || ![g.trust, g.ad, g.boost].every(rating) ||
            ![g.w, g.l, g.po].every((v) => isInt(v)) || !isFlag(g.done) || !flag(g.fired) ||
            !roster(g.players) || !Array.isArray(g.rec) || !g.rec.length ||
            g.rec.length > MAX_RECRUIT_POOL || !g.rec.every(recruit) ||
            !isRecord(g.std) || !SCHOOLS.every((team) => record(g.std[team.n])) ||
            !listOf(g.sched, isTeam, 12) || g.sched.length !== 12 ||
            !optional(g.postseason, (v)=>listOf(v,r=>Array.isArray(r)&&r.length===5&&
              isInt(r[0],0,5)&&isTeam(r[1])&&isTeam(r[2])&&r[1]!==r[2]&&
              isInt(r[3],0,200)&&isInt(r[4],0,200)&&r[3]!==r[4],40)) ||
            !optional(g.finalStandings,v=>isRecord(v)&&Object.keys(v).length===Object.keys(CONF_GAMES).length&&
              Object.entries(v).every(([c,teams])=>Object.hasOwn(CONF_GAMES,c)&&teamList(teams)&&
                teams.length===SCHOOLS.filter(x=>CONF[x.n]===c).length&&teams.every(n=>CONF[n]===c))) ||
            !optional(g.pollHistory,v=>isRecord(v)&&Object.entries(v).every(([k,teams])=>
              /^(0|[1-9]|1[0-2])$/.test(k)&&+k<=Math.min(12,g.done?12:g.week-1)&&teamList(teams)&&teams.length===25)) ||
            !optional(g.classRankHistory,v=>isRecord(v)&&Object.entries(v).every(([k,teams])=>
              /^(?:[0-9]|1[0-7])$/.test(k)&&+k<=(g.done?g.week:g.week-1)&&teamList(teams))) ||
            !optional(g.reputationHistory,v=>listOf(v,e=>isRecord(e)&&isInt(e.year,1,g.year)&&
              ['baseline','end'].includes(e.phase)&&isRecord(e.ratings)&&Object.keys(e.ratings).length===SCHOOLS.length&&
              SCHOOLS.every(t=>Array.isArray(e.ratings[t.n])&&e.ratings[t.n].length===2&&e.ratings[t.n].every(n=>isInt(n,35,99))))&&
              new Set(v.map(e=>e.year+':'+e.phase)).size===v.length) ||
            !optional(g.seasonHistory,v=>listOf(v,e=>isRecord(e)&&isInt(e.year,1,g.year)&&
              isRecord(e.teams)&&Object.keys(e.teams).length===SCHOOLS.length&&
              SCHOOLS.every(t=>Array.isArray(e.teams[t.n])&&e.teams[t.n].length===4&&
                isInt(e.teams[t.n][0],0,17)&&isInt(e.teams[t.n][1],0,17)&&
                isInt(e.teams[t.n][2],0,SCHOOLS.length)&&isInt(e.teams[t.n][3],0,1)))&&
                new Set(v.map(e=>e.year)).size===v.length) ||
            !optional(g.conferenceHistory,v=>listOf(v,entry=>isRecord(entry)&&isInt(entry.year,1,g.year)&&
              isFlag(entry.legacy)&&isRecord(entry.winners)&&Object.entries(entry.winners).every(([c,n])=>
              c!=='Independent'&&isTeam(n)&&CONF[n]===c))) ||
            !optional(g.gameSeed,v=>isInt(v,0,4294967295)) || !optional(g.gameStats,v=>validSeasonStats(v,g.year)) || !scheduleValid(g) || !optional(g.seasonGoal, (v) => isInt(v,2,11)) ||
            !optional(g.missedGoals, (v) => isInt(v,0)) ||
            !textList(g.hist) || !textList(g.log) ||
            !listOf(g.news, (x) => isRecord(x) && week(x.w) && isText(x.t) && isText(x.tag)) ||
            !optional(g.roster, (v) => isRecord(v) && Object.entries(v).every(([k, n]) => POS.includes(k) && rating(n))) ||
            !optional(g.rosters, (v) => isRecord(v) &&
              Object.entries(v).every(([team, players]) => isTeam(team) && roster(players))) ||
            !optional(g.staff, (v) => isRecord(v) && Object.entries(v).every(([k, x]) =>
              Object.hasOwn(POOL, k) && staffEntry(x))) ||
            !optional(g.recruitingStaffVersion,v=>v===1) ||
            !optional(g.coachingHistory,v=>listOf(v,e=>isRecord(e)&&isInt(e.year,1,g.year)&&isText(e.text),200)) ||
            !optional(g.coachProfiles,v=>isRecord(v)&&Object.keys(v).length<=2000&&Object.entries(v).every(([n,p])=>
              isText(n)&&isRecord(p)&&['OC','DC','REC','HC'].includes(p.role)&&[p.game,p.dev,p.rec].every(rating)&&optional(p.fictional,isFlag))) ||
            !optional(g.coordinatorStaff,v=>isRecord(v)&&Object.entries(v).every(([n,staff])=>isTeam(n)&&
              isRecord(staff)&&Object.entries(staff).every(([k,x])=>STAFF_ROLES.includes(k)&&staffEntry(x)))) ||
            !optional(g.hc, (v) => isRecord(v) && Object.entries(v).every(([k, c]) =>
              /^(0|[1-9][0-9]*)$/.test(k) && isInt(Number(k), 0, SCHOOLS.length - 1) && isText(c))) ||
            !optional(g.tr, trophies) || !flag(g.champ) ||
            !optional(g.prestige, (v) => isRecord(v) && Object.entries(v).every(([team, n]) =>
              isTeam(team) && isInt(n, 35, 99))) ||
            !optional(g.prestigeChanges, (v) => isRecord(v) && Object.entries(v).every(([team, n]) =>
              isTeam(team) && isInt(n, -4, 4))) ||
            !optional(g.prestigeYear, (v) => isInt(v, 1, g.year)) ||
            !optional(g.recruitStrength, (v) => isRecord(v) && Object.entries(v).every(([team, n]) =>
              isTeam(team) && isInt(n, 35, 99))) ||
            !optional(g.recruitStrengthChanges, (v) => isRecord(v) && Object.entries(v).every(([team, n]) =>
              isTeam(team) && isInt(n, -4, 4))) ||
            !optional(g.recruitStrengthYear, (v) => isInt(v, 1, g.year)) ||
            !optional(g.caps, (v) => listOf(v, (x) => isRecord(x) && isText(x.n) && rating(x.m))) ||
            !(g.event == null || event(g.event)) ||
            !optional(g.eventWeeks,v=>isRecord(v)&&Object.entries(v).every(([k,n])=>isText(k)&&isInt(n,1,17))) ||
            !(g.champs == null || (isRecord(g.champs) && Object.entries(g.champs).every(([c, team]) =>
              c !== 'Independent' && isTeam(team) && CONF[team] === c))) ||
            !(g.bracket == null || bracket(g.bracket)) ||
            (!g.done && g.week > 12 && (!g.bracket || g.bracket.round > 5)) ||
            !optional(g.offers, teamList) || !optional(g.portal, (v) => listOf(v, portalPlayer, 24)) ||
            !optional(g.tp, (v) => isInt(v, 0, 8)) ||
            !optional(g.cands, (v) => listOf(v, (x) => isRecord(x) && isTeam(x.n) && isText(x.coach), 3)) ||
            !optional(g.report, textList) || (g.done && (!g.report || !g.cands)))
          throw new Error('File does not match a War Room save.');
        return g;
      }
      function parseSave(text) {
        if (typeof text !== 'string' || text.length > MAX_SAVE_SIZE)
          throw new Error('Save file is too large.');
        const parsed = JSON.parse(text);
        checkSaveTree(parsed);
        return verifySave(unpackSave(parsed));
      }
      // Only recruiting actions opt in: they cannot mutate any roster.
      // Every ordinary save repacks, and a new/imported dynasty cannot reuse
      // the previous snapshot. The saved JSON schema and durability are unchanged.
      let packedSnapshot=null;
      const serializeSave = (g, reusePacked=false) => {
        if(!g?.rosters)return JSON.stringify(g);
        if(!reusePacked||packedSnapshot?.game!==g||packedSnapshot?.source!==g.rosters)
          packedSnapshot={game:g,source:g.rosters,packed:packRosters(g.rosters)};
        return JSON.stringify({...g,rosters:packedSnapshot.packed});
      };
      const warnSave = (on) => {
        let el = document.getElementById('saveWarn');
        if (!el && on) {
          el = document.createElement('div');
          el.id = 'saveWarn';
          el.setAttribute('role', 'alert');
          el.style.cssText = 'background:#b3261e;color:#fff;padding:10px 14px;font:600 14px sans-serif;position:sticky;top:0;z-index:9';
          el.textContent = 'Could not save: browser storage is full or blocked. Go Home and export a backup so you do not lose progress.';
          document.body.prepend(el);
        }
        if (el) el.hidden = !on;
      };
      const save = (reusePacked=false) => {
        try {
          if (G && G.rosters && Array.isArray(G.players) && SCHOOLS[G.s])
            G.rosters[SCHOOLS[G.s].n] = G.players;
          localStorage.warroom2 = serializeSave(G,reusePacked);
          warnSave(false);
          return true;
        } catch (e) {
          warnSave(true);
          return false;
        }
      };
      function exportSave() {
        let data = localStorage.warroom2 || (G ? serializeSave(G) : '');
        if (!data) {
          saveMsg = 'No dynasty save to export.';
          return render();
        }
        let blob = new Blob([data], { type: 'application/json' }),
          url = URL.createObjectURL(blob);
        let slug = (G && SCHOOLS[G.s] ? SCHOOLS[G.s].n : 'dynasty')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        let a = document.createElement('a');
        a.href = url;
        a.download = `war-room-${slug}-${G && G.year ? G.year : 'save'}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        saveMsg = 'Exported dynasty backup.';
        render();
      }
      function pickImport() {
        let el = document.getElementById('saveFile');
        if (el) {
          el.value = '';
          el.click();
        }
      }
      function importSave(el) {
        let file = el.files && el.files[0];
        if (!file) return;
        const fail = (reason = 'invalid or unsupported War Room save') => {
          saveMsg = 'Import failed: ' + reason + '. Your current dynasty was kept.';
          el.value = '';
          render();
        };
        if (file.size > MAX_SAVE_SIZE) return fail('save exceeds 20 MB');
        let reader = new FileReader();
        reader.onerror = () => fail('could not read the file');
        reader.onload = () => {
          const previous = G, serial = playerSerial, coaches = SCHOOLS.map((x) => x.coach);
          let reason;
          try {
            G = parseSave(reader.result);
            init();
            let removed = trimOverfullBoard();
            saveMsg =
              'Imported ' +
              school().n +
              ' (' +
              G.year +
              ') save.' +
              (removed ? ' Removed ' + removed + ' prospects to meet the 40-player board limit.' : '');
            render();
            if (!save()) {
              reason = 'browser storage is full or blocked';
              throw new Error(reason);
            }
            el.value = '';
          } catch (e) {
            G = previous;
            playerSerial = serial;
            SCHOOLS.forEach((x, i) => (x.coach = coaches[i]));
            fail(reason);
          }
        };
        reader.readAsText(file);
      }
