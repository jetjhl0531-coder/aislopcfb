// Contextual weekly program events and decisions.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      const eventTarget = e => G.rec[e.rid];
      const activeEventRecruit = r => !!r&&!r.st&&!r.ni&&r.t;
      const eventAffordable = e => !!e && G.nil+(e.nil||0)>=0 && Number.isInteger(e.ap||0) &&
        G.ap+(e.ap||0)>=0 && G.ap+(e.ap||0)<=20 &&
        (!(e.r>0)||activeEventRecruit(eventTarget(e)));

      // Show the real gameplay trade-offs before committing to a choice.
      // Values are intended changes, with normal rating bounds applied on resolution.
      function eventChoiceLabel([label,e]) {
        const signed=n=>(n>0?'+':'')+n, parts=[];
        if(e.ap)parts.push(signed(e.ap)+' AP');
        if(e.nil)parts.push('NIL '+(e.nil>0?'+':'−')+money(Math.abs(e.nil)));
        for(const [k,name] of [['trust','Coach trust'],['ad','AD confidence'],['boost','Booster support'],['cap',e.capId?'Captain morale':'Captains morale'],['r','Recruit interest']])
          if(e[k])parts.push(name+' '+signed(e[k]));
        return label+(parts.length?' · '+parts.join(' · '):'');
      }

      // Generate only scenarios grounded in the current dynasty. A quiet
      // week is valid; most scenarios have at least a three-week cooldown.
      function eventOptions() {
        const captains=caps().filter(Boolean), c=captains.filter(p=>p.m<65).sort((a,b)=>a.m-b.m)[0],
          regular=G.week<=12, mood=morale(), co=G.coach,
          prospects=regular?G.rec.filter(r=>activeEventRecruit(r)&&r.of&&
            Math.abs(r.me-r.them)<=20&&recruitReadyWeek(r)<=G.week+3):[],
          q=prospects.sort((a,b)=>Math.abs(a.me-a.them)-Math.abs(b.me-b.them)||a.nr-b.nr)[0],
          needs=regular?positionNeeds():null,
          activeOffers=regular?G.rec.filter(r=>activeEventRecruit(r)&&r.of):[],
          uncovered=regular?POS.filter(pos=>needs[pos].urgent&&needs[pos].need>activeOffers.filter(r=>r.pos===pos).length)
            .sort((a,b)=>needs[b].need-needs[a].need)[0]:null,
          recent=regular?G.results.slice(Math.max(0,G.week-3),G.week-1).map(week=>week.find(g=>g[0]===school().n||g[1]===school().n)).filter(Boolean):[],
          wins=recent.map(g=>g[0]===school().n?g[2]>g[3]:g[3]>g[2]),
          options=[];
        if(c&&G.nil>=0.8)options.push({
          id:'captain-nil',t:c.n+' ('+c.pos+') has low morale and asks to discuss NIL support.',
          o:[['Increase NIL support',{nil:-0.8,cap:15,capId:c.id}],['Meet privately',{ap:-2,cap:7,capId:c.id}],['Decline the request',{cap:-6,capId:c.id}]],
        });
        if(regular&&((G.trust<70&&activeOffers.length)||(G.week>=4&&uncovered)))options.push({
          id:'coach-control',t:uncovered?'Coach '+co+' wants to review '+uncovered+' recruiting: '+needs[uncovered].need+' more scholarship players are projected to be needed, with '+activeOffers.filter(r=>r.pos===uncovered).length+' active offers.':'Coach '+co+' has concerns about the recruiting plan. Your working relationship is strained.',
          o:[['Review the plan together',{ap:-2,trust:10,ad:2}],['Keep the current plan',{trust:-5}]],
        });
        if(G.nil<5&&G.boost>=45)options.push({
          id:'booster-chart',t:'With NIL funds running low, a booster offers to help if you make time to discuss the program.',
          o:[['Take the meeting',{ap:-3,nil:1.0,boost:5}],['Decline the meeting',{boost:-4}]],
        });
        if(c&&mood<72)options.push({
          id:'locker-room',t:'Team morale is low, and '+c.n+' has raised concerns on behalf of the captains.',
          o:[['Meet with the leadership group',{ap:-3,cap:8}],['Talk with '+c.n,{ap:-1,cap:7,capId:c.id}],['Leave it to the captains',{cap:-3}]],
        });
        if(G.nil<3&&G.ad<85)options.push({
          id:'ad-budget',t:'Your athletic director is concerned about the remaining NIL budget of '+money(G.nil)+'.',
          o:[['Review the spending plan',{ap:-2,ad:8}],['Postpone the review',{ad:-5}]],
        });
        if(q)options.push({
          id:'recruit-family',t:q.n+' ('+q.pos+') is nearing a decision in a close recruiting battle. His family asks for more contact.',
          o:[['Meet with the family',{ap:-3,rid:G.rec.indexOf(q),r:11}],['Make a follow-up call',{ap:-1,rid:G.rec.indexOf(q),r:4}],['Decline the invitation',{rid:G.rec.indexOf(q),r:-4}]],
        });
        if(wins.length===2&&wins.every(Boolean)&&G.boost<95)options.push({
          id:'winning-momentum',t:'Two consecutive wins have boosted interest among alumni. They want to celebrate with the program.',
          o:[['Host an alumni event',{ap:-2,nil:0.5,boost:5}],['Recognize the team instead',{cap:4}]],
        });
        if(wins.length===2&&wins.every(w=>!w)&&G.ad<85)options.push({
          id:'losing-momentum',t:'After two consecutive losses, the athletic director asks how you plan to improve results.',
          o:[['Present a recovery plan',{ap:-2,ad:7,trust:3}],['Publicly back the staff',{trust:4,ad:-4}]],
        });
        return options;
      }
      function events() {
        const eligible=eventOptions().filter(e=>e.id!==G.lastEventType&&
          G.week-(G.eventWeeks?.[e.id]??-10)>=3);
        if(!eligible.length)return null;
        const e=pick(eligible);
        G.lastEventType=e.id;
        (G.eventWeeks ||= {})[e.id]=G.week;
        return e;
      }
      function choose(i) {
        const choice=Number.isInteger(i)?G.event?.o?.[i]:null, e=choice?.[1];
        if(!eventAffordable(e))return false;
        G.nil=+(G.nil+(e.nil||0)).toFixed(1);
        G.ap+=e.ap||0;
        ['trust','ad','boost'].forEach(k=>G[k]=cl(G[k]+(e[k]||0)));
        if(e.cap)caps().filter(c=>c&&(e.capId===undefined||c.id===e.capId)).forEach(c=>c.m=cl(c.m+e.cap));
        const r=eventTarget(e);
        if(e.r&&activeEventRecruit(r)) {
          r.me=cl(r.me+e.r);
          if(e.r>0)r.contactWeek=G.week;
        }
        say('Program decision: '+choice[0]+'.','Program');
        G.event=null;
        save();render();
        return true;
      }
