// Shared offline policy for the dynasty regression and balance simulation.
// The browser game is not changed by this module.
const BALANCED_BUDGET = Object.freeze({recruiting:14, management:6});

// Spend only the management allocation, choosing legal actions according to
// team needs. A meeting costs two, boosters three, player conversation one.
function manageWeek(run, limit) {
  return run(`(()=>{
    const initial=G.ap, floor=Math.max(0,initial-${limit});
    for(let guard=0;G.ap>floor&&guard<20;guard++){
      const room=G.ap-floor, before=G.ap;
      if(room>=2&&G.trust<75) manage('coach');
      else if(room>=2&&G.ad<70) manage('ad');
      else if(room>=3&&(G.boost<75||G.nil<3)) manage('boost');
      else if(room>=2&&caps().some(p=>p.m<65)) {
        const i=caps().map((p,i)=>[p,i]).sort((a,b)=>a[0].m-b[0].m)[0][1];
        manage('p'+i);
      }
      else if(room>=3&&G.boost<100) manage('boost');
      else if(room>=2&&(G.trust<100||G.ad<100))manage(G.trust<=G.ad?'coach':'ad');
      else if(room>=1) {
        const p=G.players.filter(p=>eligible(p)&&p.d?.meet!==G.week&&p.m<100).sort((a,b)=>a.m-b.m)[0];
        if(p){Q=p.id;talk('meet');Q=null;}else break;
      }
      if(G.ap===before)break;
    }
    return initial-G.ap;
  })()`);
}

// Resolve management first, then spend up to the recruiting allocation.
function balancedWeek(run) {
  // Event AP is part of the weekly management allocation.
  const managementAP=manageWeek(run,Math.max(0,BALANCED_BUDGET.management-(20-run('G.ap'))));
  const before=run('G.ap'), limit=Math.min(before,BALANCED_BUDGET.recruiting);
  if(limit>0)run('simulateAutoRecruit()');
  return {managementAP,recAP:before-run('G.ap')};
}

module.exports={BALANCED_BUDGET,manageWeek,balancedWeek};
