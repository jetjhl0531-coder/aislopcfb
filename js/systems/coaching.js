// Coaching ratings, staff, job market, and management actions.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Derive coach ratings and set up dynasties or new seasons.
      // Persistent identity-based attributes. Existing head coach ratings retain
      // their old baseline; a promoted assistant keeps their own attributes.
      const rawCoachRatings = (c) => {
        let h = [...c].reduce((a, x) => a + x.charCodeAt(0), 0),
          p = BASE[c] || 72;
        return {rec:cl(p+(h%11)-5),dev:cl(p+(h%13)-6),game:cl(p+(h%7)-3)};
      };
      const ratings = c => { const p=G?.coachProfiles?.[c];return p?{rec:p.rec,dev:p.dev,game:p.game}:rawCoachRatings(c); };
      const COORDINATOR_ROLES = ['OC','DC'];
      const STAFF_ROLES = [...COORDINATOR_ROLES,'REC'];
      const staffGrade = (profile,role) => role==='REC'?profile.rec:profile.game;
      const proxyCoordinatorRating = coach => Math.max(55,Math.min(90,70+(coach.game-70)*.5));
      const staffFor = team => team.n===school().n ? G.staff : (G.coordinatorStaff?.[team.n] || {});
      const headName = team => team.n===school().n ? G.coach : team.coach;
      const coordinatorName = (team,role) => {
        const c=staffFor(team)?.[role];
        return c ? [c.n,...(c.co||[])].join(' / ')+(c.acting?' (acting in game)':'') : 'Vacant / unconfirmed';
      };
      const coachHash = name => [...name].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
      const staffBound = n => Math.max(55,Math.min(99,Math.round(n)));
      const poolRating = (name,role) => POOL[role]?.split(',').map(e=>e.split(':')).find(e=>e[0]===name)?.[1];
      function assistantProfile(name,role,p=65,override) {
        const h=coachHash(name+'|'+role),game=staffBound(override??poolRating(name,role)??(67+(p-65)*.34+(h%15)-7));
        return {role,game,dev:staffBound(game+((h>>>8)%13)-6),rec:staffBound(game+((h>>>16)%15)-7)};
      }
      function seedCoachProfiles() {
        if(G.coachProfiles)return;
        G.coachProfiles={};
        for(const team of SCHOOLS)for(const role of COORDINATOR_ROLES)
          for(const name of STARTING_COORDINATORS[team.n][role])
            G.coachProfiles[name]=assistantProfile(name,role,team.p);
        // Candidate pool ratings were already tuned for game play.
        for(const role of COORDINATOR_ROLES)for(const e of POOL[role].split(',')){
          const [name,r]=e.split(':');
          G.coachProfiles[name]=assistantProfile(name,role,72,+r);
        }
        // Head coach dual assignments retain head coach attributes.
        for(const [i,name] of ORIG.entries()){
          const prev=G.coachProfiles[name];
          G.coachProfiles[name]={...rawCoachRatings(name),role:prev?.role||'HC'};
        }
        for(const team of SCHOOLS){const n=headName(team);G.coachProfiles[n]||={...rawCoachRatings(n),role:"HC"};}
        // Fictional lower-division assistants keep the national market supplied.
        for(const role of COORDINATOR_ROLES)for(let i=0;i<48;i++){
          let name=FIRST[(i+(role==='DC'?11:0))%FIRST.length]+' '+LAST[(i*7+(role==='DC'?13:0))%LAST.length];
          if(Object.hasOwn(G.coachProfiles,name))name+=' Jr.';
          G.coachProfiles[name]={...assistantProfile(name,role,45+(i%21)),fictional:true};
        }
      }
      function openingStaff(team) {
        return Object.fromEntries(COORDINATOR_ROLES.flatMap(role=>{
          const [n,...co]=STARTING_COORDINATORS[team.n][role];
          return n ? [[role,{n,co,r:ratings(n).game,c:price(ratings(n).game),inherited:true,...(team.n==='Illinois'&&role==='DC'&&n==='Roger Cooper'?{acting:true}:{})}]] : [];
        }));
      }
      // Preserve paid hires and vacancies from old games; upgrade inherited
      // proxy ratings to identity-specific ratings once, then retain changes.
      function seedCoordinatorStaff(newDynasty=false) {
        const migrating=!G.coachProfiles;
        seedCoachProfiles();
        G.coachProfiles['Roger Cooper'] ||= assistantProfile('Roger Cooper','DC',77);
        if(!G.coordinatorStaff){
          G.coordinatorStaff=Object.fromEntries(SCHOOLS.filter(t=>t.n!==school().n).map(t=>[t.n,openingStaff(t)]));
          if(newDynasty)G.staff=openingStaff(school());
          else for(const c of Object.values(G.staff||{}))removeCoordinator(c.n,true);
        }
        if(migrating&&!newDynasty){
          for(const team of SCHOOLS)for(const role of COORDINATOR_ROLES){
            const c=staffFor(team)?.[role];if(!c)continue;
            if(!G.coachProfiles[c.n]||!c.inherited)G.coachProfiles[c.n]=assistantProfile(c.n,role,team.p,c.r);
            c.r=ratings(c.n).game;
          }
          // A prior dynasty may already have promoted a real assistant to HC.
          for(const c of Object.values(G.staff||{}))removeCoordinator(c.n,true);
          for(const team of SCHOOLS)if(headName(team)!==ORIG[SCHOOLS.indexOf(team)])removeCoordinator(headName(team));
          const assigned=new Set([G.coach]);
          for(const team of SCHOOLS.filter(t=>t.n!==school().n)){
            if(assigned.has(headName(team))){
              const replacement=headCandidates(team,{freeOnly:true})[0];
              if(replacement){G.hc[SCHOOLS.indexOf(team)]=team.coach=replacement.coach;}
            }
            assigned.add(headName(team));
          }
        }
        seedRecruitingStaff();
        for(const team of SCHOOLS)for(const c of Object.values(staffFor(team)))c.c=staffSalary(c);
      }
      // Opening recruiting coordinators are explicitly simulated identities,
      // not purported real-life appointments. Seed without consuming dynasty RNG.
      function seedRecruitingStaff(){
        if(G.recruitingStaffVersion===1){
          for(const team of SCHOOLS){
            const c=staffFor(team).REC;
            if(c&&!G.coachProfiles[c.n])G.coachProfiles[c.n]={...assistantProfile(c.n,'REC',team.p,c.r),rec:c.r};
          }
          return;
        }
        const jobs=coachEmployment();
        for(const entry of POOL.REC.split(',')){
          const [name,r]=entry.split(':');
          if(!G.coachProfiles[name]){
            const profile=assistantProfile(name,'REC',65,+r);
            G.coachProfiles[name]={...profile,rec:+r};
          }
        }
        // Add a national pool (one per school plus available replacements).
        const names=[];
        for(let i=0;i<SCHOOLS.length+60;i++){
          const first=FIRST[(i*7+3)%FIRST.length],last=LAST[(i*11+7)%LAST.length];
          let name=first+' '+last;
          for(let suffix=2;Object.hasOwn(G.coachProfiles,name)||jobs.has(name);suffix++)name=first+' '+last+' '+suffix;
          const team=SCHOOLS[i],anchor=team?.p??(50+i%25),h=coachHash(name);
          const rec=staffBound(69+(anchor-70)*.30+(h%13)-6);
          G.coachProfiles[name]={role:'REC',game:staffBound(rec-8),dev:staffBound(rec-4),rec,fictional:true};
          names.push(name);
        }
        for(const [i,team] of SCHOOLS.entries()){
          const staff=staffFor(team);
          if(staff.REC){
            const c=staff.REC;
            // Keep a previous custom hire's exact recruiting rating.
            G.coachProfiles[c.n] ||= {...assistantProfile(c.n,'REC',team.p,c.r),rec:c.r};
            if(G.coachProfiles[c.n].role==='REC')G.coachProfiles[c.n].rec=c.r;
          }else{
            const name=names[i];
            staff.REC={n:name,r:G.coachProfiles[name].rec,c:price(G.coachProfiles[name].rec),inherited:true};
          }
        }
        // Repair only a pre-game opening Illinois save; don't undo later hires
        // or intentionally empty positions in an established career.
        if(G.year===2027&&G.week===1&&!G.done&&!(G.coachingHistory||[]).length&&!Object.values(G.staff).some(c=>!c.inherited&&c.c>0)){
          const team=schoolByName('Illinois'),staff=staffFor(team);
          for(const [role,entry] of Object.entries(openingStaff(team))){
            const employed=coachEmployment().get(entry.n);
            if(!staff[role]&&!employed)staff[role]=entry;
          }
        }
        G.recruitingStaffVersion=1;
      }
      function removeCoordinator(name,cpuOnly=false) {
        for(const team of SCHOOLS){
          if(cpuOnly&&team.n===school().n)continue;
          const staff=staffFor(team);
          if(!staff)continue;
          for(const role of STAFF_ROLES){
            const c=staff[role];if(!c)continue;
            if(c.n===name){
              if(c.co?.length){const [n,...co]=c.co;staff[role]={...c,n,co,r:staffGrade(ratings(n),role),c:price(staffGrade(ratings(n),role)),inherited:true};}
              else delete staff[role];
            }else if(c.co?.includes(name))c.co=c.co.filter(n=>n!==name);
          }
        }
      }
      // Employment is derived from the dynasty, not a second mutable list.
      function coachEmployment(){
        const jobs=new Map();
        for(const team of SCHOOLS){
          jobs.set(headName(team),{team,role:'HC'});
          for(const role of STAFF_ROLES){
            const c=staffFor(team)?.[role];if(!c)continue;
            for(const n of [c.n,...(c.co||[])])if(!jobs.has(n))jobs.set(n,{team,role});
          }
        }
        return jobs;
      }
      const budget = (team=school()) => +(prestige(team)/9).toFixed(1),
        spent = (team=school()) => +(Object.values(staffFor(team)).reduce((a,x)=>a+staffSalary(x),0)).toFixed(1),
        boost = (k,base,div) => G.staff[k]?Math.max(-2,Math.min(3,Math.round((G.staff[k].r-base)/div))):0;
      const price = r => +Math.max(.1,(r-55)/10).toFixed(1);
      const staffSalary = c => c ? (Number.isFinite(c.c)&&c.c>0?c.c:price(c.r)) : 0;
      // Rate existing contracts at their signed salary; replace rather than double charge.
      const staffAffordable = (team,role,r) => {
        const total=spent(team), old=staffSalary(staffFor(team)[role]), next=+(total-old+price(r)).toFixed(1);
        return next<=budget(team) || (total>budget(team)&&next<total);
      };
      const recruitingContactBonus = () => Math.min(2,boost('REC',68,10));
      function coordinatorCandidates(team,role,{human=false,freeOnly=false,moved=new Set()}={}){
        const jobs=coachEmployment(),current=staffFor(team)?.[role];
        return Object.entries(G.coachProfiles).filter(([name,p])=>{
          const job=jobs.get(name);
          if(p.role!==role||moved.has(name)||job?.team===team||job?.role==='HC'||(!human&&!staffAffordable(team,role,staffGrade(p,role))))return false;
          if(!job)return true;
          if(freeOnly||job.role!==role)return false;
          return human ? prestige(team)>=prestige(job.team)-15 : (prestige(team)>=prestige(job.team)+8 && staffGrade(p,role)>=(current?.r||55)+3);
        }).map(([name,p])=>{
          const job=jobs.get(name),gap=job?Math.max(0,prestige(job.team)-prestige(team)):0;
          // Available/attainable candidates first; higher prestige can poach
          // great assistants, but a small school is not assigned elite talent.
          const grade=staffGrade(p,role);
          return {name,r:grade,from:job?.team.n||'Available',fictional:!!p.fictional,
            score:grade-gap*.65-Math.max(0,grade-(prestige(team)+15))*1.2-(job?2:0)};
        }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
      }
      function recordCoachMoves(moves){
        if(!moves.length)return;
        G.coachingHistory=[...(G.coachingHistory||[]),...moves.map(text=>({year:G.year,text}))].slice(-200);
      }
      function hireStaff(k,n,r) {
        if(!Object.hasOwn(POOL,k))return;
        if(G.coachProfiles[n])r=staffGrade(G.coachProfiles[n],k);
        if(!Number.isInteger(r)||r<35||r>99||!staffAffordable(school(),k,r))return;
        const job=coachEmployment().get(n);
        if(job?.team===school()||job?.role==='HC'||(job&&job.role!==k)||(job&&job.team!==school()&&prestige(school())<prestige(job.team)-15))return;
        if(STAFF_ROLES.includes(k)){
          if(G.coachProfiles[n]&&G.coachProfiles[n].role!==k)return;
          G.coachProfiles[n]||={...assistantProfile(n,k,school().p,r),...(k==='REC'?{rec:r}:{})};
        }
        removeCoordinator(n);
        G.staff[k]={n,r,c:price(r)};
        recordCoachMoves([school().n+" hires "+n+" as "+k+(job&&job.team!==school()?" from "+job.team.n:"")+"."]);
        save();render();
      }
      // Candidates for HC include real/simulated assistants, free former HCs,
      // and successful lower-tier head coaches. Source roles are rechecked on hire.
      function headCandidates(team,{freeOnly=false,moved=new Set(),includeManaged=true}={}){
        const jobs=coachEmployment();
        return Object.entries(G.coachProfiles).filter(([name,p])=>{
          const job=jobs.get(name);
          if(moved.has(name)||name===headName(team)||p.role==='REC'||job?.role==='REC'||(!includeManaged&&job?.team===school()))return false;
          if(freeOnly&&job)return false;
          if(job?.role==='HC')return job.team!==school()&&job.team!==team&&prestige(job.team)<=prestige(team)-5&&(G.std[job.team.n]?.[2]||0)>=7;
          if(job&&job.team!==team&&prestige(job.team)>prestige(team)+18)return false;
          return p.game>=Math.max(55,prestige(team)-20);
        }).map(([name,p])=>{
          const job=jobs.get(name),from=job?.team.n||team.n;
          const score=.55*p.game+.25*p.dev+.20*p.rec+(job?.role==='HC'?3:0)+(job?Math.min(3,(G.std[job.team.n]?.[2]||0)/4):0)-Math.max(0,p.game-prestige(team)-12)*.8;
          return {n:from,coach:name,role:job?.role||p.role,available:!job,fictional:!!p.fictional,score};
        }).sort((a,b)=>b.score-a.score||a.coach.localeCompare(b.coach));
      }
      function setHeadCoach(team,name){
        const old=headName(team);
        if(old!==name)removeCoordinator(old);
        removeCoordinator(name);
        G.hc[SCHOOLS.indexOf(team)]=team.coach=name;
        if(team.n===school().n)G.coach=name;
      }
      function appointHeadCoach(team,name,moved=new Set(),out=[]){
        const job=coachEmployment().get(name);
        if(!G.coachProfiles[name]||name===headName(team)||job?.role==='REC')return false;
        if(job?.role==='HC'&&job.team!==team){
          if(job.team===school())return false;
          const source=job.team,backup=headCandidates(source,{freeOnly:true,moved})[0]||
            headCandidates(source,{moved}).find(c=>c.n===source.n&&c.role!=='HC'&&c.coach!==name);
          if(!backup)return false;
          setHeadCoach(source,backup.coach);moved.add(backup.coach);
          out.push(source.n+' hires '+backup.coach+' as head coach.');
        }
        const origin=job?.team.n;
        setHeadCoach(team,name);moved.add(name);
        out.push(team.n+' hires '+name+' as head coach'+(origin&&origin!==team.n?' from '+origin:'')+'.');
        return true;
      }
      // Evolve each side's game rating slightly using real season results.
      // Expectations scale with program prestige; low-tier coaches can rise.
      function updateCoordinatorRatings(){
        for(const team of SCHOOLS){
          const row=G.gameStats?.teams?.[team.n],gp=row?.[GS.games]||0;
          if(gp<6)continue;
          const expected=28+(prestige(team)-70)*.16;
          for(const role of COORDINATOR_ROLES){
            const c=staffFor(team)?.[role],p=c&&G.coachProfiles[c.n];if(!p||c.n===headName(team))continue;
            const relative=role==='OC'?row[GS.points]/gp-expected:(56-expected)-row[GS.allowed]/gp;
            const delta=relative>=7?1:relative<=-7?-1:0;
            p.game=staffBound(p.game+delta);c.r=p.game;
          }
        }
      }
      function recruitingStaffResults(){
        const classes=new Map(classTable(true).map(row=>[row.x.n,row]));
        const expected=SCHOOLS.slice().sort((a,b)=>recruitingStrength(b)-recruitingStrength(a)||a.n.localeCompare(b.n));
        return new Map(expected.map((team,i)=>[team.n,i+1-(classes.get(team.n)?.rank??SCHOOLS.length)]));
      }
      function updateRecruitingStaffRatings(){
        const results=recruitingStaffResults();
        for(const team of SCHOOLS){
          const c=staffFor(team).REC,p=c&&G.coachProfiles[c.n];
          if(!p)continue;
          const delta=results.get(team.n);
          p.rec=staffBound(p.rec+(delta>=25?1:delta<=-25?-1:0));c.r=p.rec;
        }
      }
      function coordinatorCarousel(moved,out){
        const teams=SCHOOLS.filter(t=>t.n!==school().n).sort((a,b)=>prestige(b)-prestige(a)),recResults=G.done?recruitingStaffResults():null;
        for(const team of teams)for(const role of STAFF_ROLES){
          const current=staffFor(team)[role],wins=G.std[team.n]?.[2]||0;
          const poor=role==='REC'?recResults?.get(team.n)<=-30:wins<=4,
            under=role==='REC'?recResults?.get(team.n)<=-15:wins<=6;
          if(current&&poor&&!moved.has(current.n)&&Math.random()<.24){
            if(current.n!==headName(team)){delete staffFor(team)[role];out.push(team.n+' parts ways with '+current.n+' ('+role+').');}
          }
          const incumbent=staffFor(team)[role];
          if(incumbent&&!(under&&Math.random()<.14))continue;
          const candidates=coordinatorCandidates(team,role,{moved});
          const eligible=candidates.filter(c=>!incumbent||c.r>=incumbent.r+5);
          const hire=eligible.slice(0,3)[Math.floor(Math.random()*Math.min(3,eligible.length))];
          if(!hire)continue;
          removeCoordinator(hire.name);
          staffFor(team)[role]={n:hire.name,r:hire.r,c:price(hire.r),inherited:true};
          moved.add(hire.name);
          out.push(team.n+' hires '+hire.name+' as '+role+(hire.from==='Available'?'':' from '+hire.from)+'.');
        }
        // Repair vacancies created when a coach is poached after a team was
        // visited; only available coaches here prevents endless poaching chains.
        for(const team of teams)for(const role of STAFF_ROLES)if(!staffFor(team)[role]){
          const hire=coordinatorCandidates(team,role,{freeOnly:true,moved})[0];
          if(!hire)continue;
          staffFor(team)[role]={n:hire.name,r:hire.r,c:price(hire.r),inherited:true};moved.add(hire.name);
          out.push(team.n+' hires '+hire.name+' as '+role+'.');
        }
      }
      function carousel(){
        const out=[],moved=new Set();
        updateCoordinatorRatings();
        if(G.done)updateRecruitingStaffRatings();
        const fired=shuffle(SCHOOLS.filter(t=>t.n!==school().n&&prestige(t)>=58&&G.std[t.n][2]<=4)).slice(0,8);
        for(const team of fired){
          const old=headName(team),options=headCandidates(team,{moved,includeManaged:true}).slice(0,5);
          const hire=options[Math.floor(Math.random()*options.length)];
          if(hire&&appointHeadCoach(team,hire.coach,moved,out))out.push(team.n+' dismisses '+old+'.');
        }
        coordinatorCarousel(moved,out);
        G.offers=G.w>=goal()+2?fired.filter(t=>prestige(t)>=prestige(school())-4).slice(0,2).map(t=>t.n):[];
        recordCoachMoves(out);
        return out;
      }
      function takeJob(n) {
        G.hc[G.s] = G.coach;
        G.coordinatorStaff[school().n]=Object.fromEntries(STAFF_ROLES.filter(k=>G.staff[k]).map(k=>[k,{...G.staff[k],c:staffSalary(G.staff[k]),inherited:true}]));
        G.s = SCHOOLS.findIndex((x) => x.n === n);
        G.coach = school().coach;
        Object.assign(G, {
          trust: 60,
          ad: 60,
          boost: 55,
          staff: G.coordinatorStaff[n] || {},
          players: null,
          offers: [],
          fired: false,
          missedGoals: 0,
          year: G.year + 1,
        });
        delete G.coordinatorStaff[n];
        newSeason();
        openTab('Overview');
      }

      // Resolve staff, booster, coach, and other program-management actions.
      function manage(k) {
        let cost = k === 'boost' ? 3 : 2;
        if (G.ap < cost) return;
        G.ap -= cost;
        if (k === 'coach') {
          G.trust = cl(G.trust + 9);
          say('You and ' + G.coach + ' align on the plan.');
        }
        if (k === 'ad') {
          G.ad = cl(G.ad + 6);
          say('Lunch with the AD goes well.');
        }
        if (k === 'boost') {
          let v = +(0.3 + G.boost / 100).toFixed(1);
          G.nil += v;
          G.boost = cl(G.boost + 4);
          say('Booster dinner raises ' + money(v) + '.');
        }
        if (k[0] === 'p') {
          let c = caps()[k[1]];
          c.m = cl(c.m + R(8, 15));
          say('One-on-one with ' + c.n + ' helps.');
        }
        save();
        render();
      }

      // Show coaching openings and process job offers.
      function market(){
        const candidates=headCandidates(school()).slice(0,12);
        return shuffle(candidates).slice(0,3);
      }
      function hire(i){
        const s=G.cands?.[i];if(!s)return;
        const out=[];
        if(!appointHeadCoach(school(),s.coach,new Set(),out))return;
        coordinatorCarousel(new Set([s.coach]),out);
        G.trust=60;G.ad=cl(G.ad-5);
        G.players.forEach(x=>x.m=cl(x.m-(x.w===3?15:5)));
        G.report?.push(...out);recordCoachMoves(out);
        next();
      }
