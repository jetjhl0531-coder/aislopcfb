// Staff, portal, conference history, and trophy screens.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function staffPage(){
        const cards=Object.keys(POOL).map(role=>{
          const c=G.staff[role],profile=c&&G.coachProfiles[c.n],isCoord=COORDINATOR_ROLES.includes(role);
          const desc=c?[c.n,...(c.co||[])].join(' / ')+' · '+(isCoord?'Game '+c.r+' · Development '+(profile?.dev??c.r)+' · Recruiting '+(profile?.rec??c.r):'Rating '+c.r)+ (c.acting?' · acting in game':'')+' · Salary $'+staffSalary(c).toFixed(1)+'M'+(c.inherited?' · inherited contract':''):'Vacant / unconfirmed';
          const candidates=STAFF_ROLES.includes(role)?coordinatorCandidates(school(),role,{human:true}).filter(x=>!(c?.co||[]).includes(x.name)).sort((a,b)=>Number(staffAffordable(school(),role,b.r))-Number(staffAffordable(school(),role,a.r))).slice(0,8):
            POOL[role].split(',').map(e=>{const [name,r]=e.split(':');return {name,r:+r,from:'Available'};}).filter(x=>x.name!==c?.n);
          return '<div class="c"><h3>'+ROLE[role]+'</h3><p>'+desc+'</p><h4>Hiring candidates</h4>'+
            candidates.map(x=>btn(`hireStaff('${role}','${esc(x.name)}',${x.r})`,x.name+' · '+x.r+' · $'+price(x.r)+'M · '+x.from,
              !staffAffordable(school(),role,x.r))).join('')+'</div>';
        });
        const history=(G.coachingHistory||[]).slice(-24).reverse();
        return '<h2>Coaching staff</h2><p>Staff budget $'+budget()+'M · $'+spent().toFixed(1)+'M committed · '+(spent()>budget()?'$'+(spent()-budget()).toFixed(1)+'M over budget':'$'+(budget()-spent()).toFixed(1)+'M available')+'. Inherited contracts count toward the budget. OC/DC and recruiting coordinator ratings travel with coaches; OC/DC can be promoted, and all assistants can move between schools.</p><div class="grid">'+cards.join('')+'</div>'+
          '<details class="c"><summary>Recent national coaching moves</summary>'+ (history.length?history.map(m=>'<p>'+m.year+' · '+m.text+'</p>').join(''):'<p>No coaching moves yet.</p>')+'</details>';
      }

      function portalPage() {
        const needs=portalNeeds();
        return '<h2>Transfer portal</h2><p>'+G.tp+' pitches left. Recommended transfers address position shortages or improve starters. At the roster limit, only a weaker walk-on at the same position (or a surplus position if filling a shortage) can be replaced.</p>'+
          tbl(['Position','Roster','Target','Walk-ons','Starter floor'],POS.map(pos=>[pos,needs[pos].count,ROSTER_SIZES[pos],needs[pos].walkOns,needs[pos].starterFloor]))+
          '<div class="grid">'+(G.portal||[]).map((x,i)=>({x,i})).sort((a,b)=>
            Number(!!a.x.s)-Number(!!b.x.s)||Number(transferRoom(b.x))-Number(transferRoom(a.x))||
            portalFit(b.x,needs)-portalFit(a.x,needs)).map(({x,i})=>{
              const n=needs[x.pos],cut=portalReplacement(x,needs);
              return '<div class="c"><b>'+x.n+'</b> '+x.pos+' '+YR[x.yr]+' '+x.ovr+
                '<div class="d">Age '+x.age+'; '+seasonsRemaining(x)+' seasons left. From '+x.from+
                '. Left because he '+WHY[x.w]+'.<br>Starter floor: '+n.starterFloor+
                ' · Positional roster: '+n.count+'/'+ROSTER_SIZES[x.pos]+
                (cut?'<br>Replaces walk-on '+cut.p.n+' ('+cut.p.pos+' '+cut.p.ovr+' OVR).':'')+
                (!x.s&&!transferRoom(x)?'<br>No compatible roster spot.':'')+'</div>'+
                (x.s||PITCH.map((p,k)=>btn(`pitch(${i},${k})`,p,!G.tp||!transferRoom(x))).join(''))+'</div>';
          }).join('')+'</div>';
      }

      function conferenceHistoryPage() {
        const history=(G.conferenceHistory||[]).slice().reverse();
        return '<h3>Conference history</h3><p class="d">In the 24-team era, regular-season standings determine conference winners. Older championship-game results are preserved.</p>'+
          (history.length?tbl(['Season','Conference','Winner','Format'],history.flatMap(entry=>
            Object.entries(entry.winners).map(([c,n])=>[entry.year,c,teamLink(n,false),entry.legacy?'Previous format':'Regular season']))):'<p>No recorded seasons yet.</p>');
      }
      function trophies() {
        let t = G.tr,
          l = (h, a) =>
            `<h3>${h}</h3>` + (a.length ? a.slice().reverse().join('<br>') : 'None yet.');
        return (
          `<h2>Trophy case</h2><p>National titles: <b>${t.nat}</b><br>${RIV[school().n] ? 'Rivalry with ' + RIV[school().n] + ': ' + t.riv[0] + '-' + t.riv[1] : 'No designated rival.'}</p>` +
          l('Legacy conference championship games won', t.conf) +
          conferenceHistoryPage() +
          l('Awards', t.awards) +
          l('Draft picks', t.picks.slice(-30)) +
          l('Recruiting classes', (t.classes || []).slice(-12)) +
          l('Seasons', G.hist)
        );
      }
