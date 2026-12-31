// Offseason transfer portal and player acquisition.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Portal needs use the CURRENT offseason roster. Walk-ons fill empty
      // places but are replacement candidates; incoming recruits are already
      // on the roster, so do not reuse next year's high-school projections.
      function portalNeeds() {
        return Object.fromEntries(POS.map(pos=>{
          const players=G.players.filter(p=>p.pos===pos&&eligible(p)),
            scholarship=players.filter(p=>!p.walkOn),
            starters=players.map(p=>p.ovr).sort((a,b)=>b-a),
            starterFloor=starters[N[pos]-1]||50,
            targetRating=Math.max(62,Math.round(rosterAnchor(prestige(school()))-2));
          return [pos,{count:players.length,scholarship:scholarship.length,
            walkOns:players.length-scholarship.length,
            need:Math.max(0,ROSTER_SIZES[pos]-scholarship.length),
            deficit:Math.max(0,ROSTER_SIZES[pos]-players.length),
            starterFloor,qualityGap:Math.max(0,targetRating-starterFloor)}];
        }));
      }
      function portalReplacement(x,needs=portalNeeds()) {
        if(G.players.length<ROSTER_LIMIT)return null;
        const candidates=G.players.map((p,i)=>({p,i})).filter(({p})=>
          p.walkOn&&eligible(p)&&p.ovr<x.ovr&&
          (p.pos===x.pos||(needs[x.pos].deficit>0&&needs[p.pos].count>ROSTER_SIZES[p.pos])));
        candidates.sort((a,b)=>Number(b.p.pos===x.pos)-Number(a.p.pos===x.pos)||a.p.ovr-b.p.ovr);
        return candidates[0]||null;
      }
      function portalFit(x,needs=portalNeeds()) {
        const n=needs[x.pos];
        return n.need*3+n.deficit*8+Math.max(0,x.ovr-n.starterFloor)*.7+n.qualityGap*.3;
      }
      // Keep every position represented, then bias the rest of the 24 offers
      // towards true openings, walk-ons and weak starter groups.
      function makePortal() {
        G.tp=8;
        const needs=portalNeeds(), positions=POS.slice(),
          picker=weightedPicker(POS,pos=>Math.max(1,Math.round(1+needs[pos].need*3+needs[pos].deficit*5+needs[pos].qualityGap*.3)));
        while(positions.length<24)positions.push(picker());
        G.portal=positions.map(pos=>{
          let p=Math.max(52,Math.round((rosterAnchor(prestige(school()))+needs[pos].starterFloor)/2)),yr=R(2,5);
          return {n:name(),pos,yr,age:17+yr,seasonsUsed:yr-1,approvedWaiverSeasons:0,
            ovr:Math.max(45,Math.min(96,R(p-10,p+7))),w:R(0,3),from:pick(near().slice(0,40)).n,h:pick(BAG).c,s:''};
        }).sort((a,b)=>portalFit(b,needs)-portalFit(a,needs)||b.ovr-a.ovr);
      }
      const transferRoom = (x) => {
        const needs=portalNeeds();
        if(G.players.length<ROSTER_LIMIT)return needs[x.pos].count<ROSTER_SIZES[x.pos]+positionAllowance(x.pos);
        return !!portalReplacement(x,needs);
      };
      function pitch(i, k) {
        let x = G.portal[i];
        if (!G.tp || x.s || !transferRoom(x)) return;
        G.tp--;
        let ch = (k === x.w ? 0.7 : 0.15) + (prestige(school()) - x.ovr) / 60 + boost('REC', 65, 100);
        if (Math.random() < ch) {
          x.s = 'Signed';
          if (G.players.length >= ROSTER_LIMIT) {
            let cut = portalReplacement(x);
            if (!cut) {
              x.s = 'No roster spot';
              save();
              return render();
            }
            G.players.splice(cut.i, 1);
          }
          G.players.push({
            id: playerId(),
            n: x.n,
            pos: x.pos,
            yr: x.yr,
            age: x.age,
            seasonsUsed: x.seasonsUsed,
            approvedWaiverSeasons: x.approvedWaiverSeasons,
            ovr: x.ovr,
            h: x.h,
            w: x.w,
            m: 72,
            out: 0,
            known: 1,
          });
          G.players.sort((a, b) => b.ovr - a.ovr);
          rate();
          captains();
        } else x.s = 'Said no';
        save();
        render();
      }
