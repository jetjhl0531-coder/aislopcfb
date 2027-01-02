// Recruiting hub, class rankings, filters, prospect cards, and actions.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      function viewClass(i) { F.classView='Rankings'; F.crTeam = i === '' ? '' : String(i); render(); scrollTo(0, 0); }
      function classNav() {
        return '<p>'+['Rankings','Commitment history'].map(v=>btn("F.classView='"+v+"';F.crTeam='';F.pg=0;render()",v,false,F.classView===v?'on':'')).join('')+'</p>';
      }
      function classChange(row,previous) {
        if(!row.n||!previous)return '—';
        const old=previous.indexOf(row.x.n);
        return old<0?'<span class="change-up">NEW</span>':changeLabel(old+1-row.rank);
      }
      function commitmentHistoryPage() {
        const all=G.rec.filter(r=>r.committedTo),
          weeks=['Latest','All',...Array.from({length:17},(_,i)=>'Week '+(i+1)),'Signing day','Earlier'],
          label=r=>r.commitPhase==='signing'?'Signing day':r.commitWeek?'Week '+r.commitWeek:'Earlier',
          latest=all.some(r=>r.commitPhase==='signing')?'Signing day':
            all.some(r=>r.commitWeek)?'Week '+Math.max(...all.map(r=>r.commitWeek||0)):'Earlier',
          chosen=F.historyWeek==='Latest'?latest:F.historyWeek;
        const rows=all.filter(r=>(F.historyTeam==='All'||r.committedTo===F.historyTeam)&&
          (chosen==='All'||label(r)===chosen)).sort((a,b)=>(b.commitPhase==='signing'?18:b.commitWeek||0)-(a.commitPhase==='signing'?18:a.commitWeek||0)||b.rt-a.rt);
        const pages=Math.max(1,Math.ceil(rows.length/30));
        F.pg=Math.max(0,Math.min(F.pg,pages-1));
        return '<h2>Commitment history</h2>'+classNav()+
          sel('historyTeam',['All',...SCHOOLS.map(t=>t.n).sort()],'School')+sel('historyWeek',weeks,'Commitment period')+
          '<p>'+rows.length+' commitments · '+chosen+' · page '+(F.pg+1)+' of '+pages+' '+btn('F.pg--;render()','Previous',!F.pg)+btn('F.pg++;render()','Next',F.pg>=pages-1)+'</p>'+
          (rows.length?tbl(['Recruit','Pos','Stars','School','Committed'],rows.slice(F.pg*30,F.pg*30+30).map(r=>[
            r.n,r.pos,starLabel(r.stars),'<a href="#" onclick="viewClass('+SCHOOLS.indexOf(schoolByName(r.committedTo))+');return false">'+rankedName(r.committedTo)+'</a>',label(r)
          ])):'<p>No matching commitments.</p>');
      }
      function classPage() {
        if(F.classView==='Commitment history')return commitmentHistoryPage();
        const previous=priorClassPoll();
        let t = classTable(), me = t.find((r) => r.x.n === school().n);
        if (F.crTeam !== '') {
          let x = SCHOOLS[+F.crTeam], l = classFor(x.n).sort((a, b) => b.rt - a.rt);
          return classNav()+btn("viewClass('')", 'Back to rankings') + '<h2>' + x.n + ' class</h2><p class="d">' + l.length + (t.final ? ' signees.' : ' commits so far.') + '</p>' +
            (l.length ? tbl(['Recruit', 'Pos', 'Stars', 'Rating', 'Home', 'Nat. rank', 'Pts', 'Committed'], l.map((r) => [r.n, r.pos, starLabel(r.stars), r.stars ? (r.rt / 1000).toFixed(3) : '—', r.city + ', ' + r.h, r.stars ? '#' + r.nr : '—', classPts(r), r.commitPhase==='signing'?'Signing day':r.commitWeek?'Week '+r.commitWeek:'Earlier'])) : '<p>' + (t.final ? 'No signees.' : 'No commitments yet.') + '</p>');
        }
        let confs = ['All', ...[...new Set(Object.values(CONF))].sort()],
          list = t.filter((r) => F.crConf === 'All' || CONF[r.x.n] === F.crConf),
          shown = F.crShow === 'All' ? list : list.slice(0, 25),
          pin = !shown.includes(me) && (F.crConf === 'All' || CONF[me.x.n] === F.crConf);
        let row = (r) => [r.n ? r.rank : '—', classChange(r,previous), '<a href="#" onclick="viewClass(' + r.idx + ');return false">' + rankedName(r.x.n) + '</a>', CONF[r.x.n], r.n, r.s5, r.s4, r.s3, r.s2, r.s0, r.avg ? (r.avg / 1000).toFixed(3) : '–', r.pts];
        return '<h2>Class rankings</h2>' + classNav()+
          (t.final
            ? '<p class="d">Final class rankings. Points and averages use internal player ratings (including estimates for unranked recruits). Click a school to see its class.</p>'
            : '<p class="d">Live class rankings based on actual commitments. All schools recruit each regular-season week; classes are finalized on signing day. Click a school to see its commits.</p>') +
          '<div class="c"><b>Your class: ' + (me.n ? 'No. ' + me.rank + ' of ' + t.length : 'Not ranked (no commits)') + '</b><br>' + me.n + (t.final ? ' signees, ' : ' commits, ') + me.s5 + ' five-star, ' + me.s4 + ' four-star, ' + me.pts + ' points<br>Conference rank: ' + (me.n ? 'No. ' + (t.filter((r) => CONF[r.x.n] === CONF[me.x.n]).indexOf(me) + 1) + ' in the ' + CONF[me.x.n] : 'Unranked') + '. Top class: ' + (t[0].n ? t[0].x.n : 'None yet') + '.</div>' +
          '<p class="d">Change compares the previous completed weekly ranking; final classes compare with the last pre-signing ranking. NEW means a school entered the rankings.</p>'+
          sel('crConf', confs, 'Conference') + sel('crShow', ['Top 25', 'All'], 'Show') +
          tbl(['#', 'Change', 'School', 'Conf', t.final ? 'Signees' : 'Commits', '5★', '4★', '3★', '2★', 'UR', 'Avg', 'Points'], shown.map(row).concat(pin ? [['…', '', '', '', '', '', '', '', '', '', '', ''], row(me)] : []));
      }

      const status = (r) =>
        r.st === 'won'
          ? 'Committed to you'
          : r.st
            ? 'Committed to ' + (r.committedTo || r.rv)
            : r.ni
              ? 'Not interested'
              : r.of
                ? 'Offered'
                : 'No offer yet';
      const lead = (r) => {
        let margin = r.me - r.them;
        return margin > 0
          ? 'Leading by ' + margin
          : margin < 0
              ? 'Behind by ' + -margin
              : 'Tied';
      };
      function view(i) {
        P = i;
        render();
        scrollTo(0, 0);
      }
      // Keep cards and profiles in sync; scouting is required to reveal upside.
      const recruitUpsideLabel = r => r.sc ? ['limited', 'solid', 'high', 'star'][recruitGrowth(r)+1] : 'not scouted';
      const decisionLabel=r=>recruitReadyWeek(r)===13?'Signing day':'Week '+recruitReadyWeek(r)+' or later';
      const decisionMatches=r=>{
        if(F.decision==='All')return true;
        if(r.st)return false;
        const w=recruitReadyWeek(r);
        return F.decision==='Open now'?w<=12&&w<=G.week:
          F.decision==='Weeks 1-4'?w<=4:F.decision==='Weeks 5-8'?w>=5&&w<=8:
          F.decision==='Weeks 9-12'?w>=9&&w<=12:w===13;
      };
      const watchButton=(r)=>btn('toggleWatch('+(r.nr-1)+')',r.watch?'Watching':'Watch',G.done,r.watch?'on':'');
      function battleStatus(r) {
        return r.st==='won'?'Committed':r.st?'Lost':r.ni?'Not interested':
          r.me-r.them>10?'Leading':r.me-r.them>=-10?'Competitive':'Trailing';
      }
      function toggleRecruitCompare(i) {
        if(!G.rec[i])return;
        F.compareRecruits=F.compareRecruits.includes(i)?F.compareRecruits.filter(n=>n!==i):[...F.compareRecruits.slice(-1),i];render();
      }
      const compareRecruitButton=r=>btn('toggleRecruitCompare('+(r.nr-1)+')',F.compareRecruits.includes(r.nr-1)?'Selected':'Compare',false,F.compareRecruits.includes(r.nr-1)?'on':'');
      function recruitComparison() {
        const list=F.compareRecruits.map(i=>G.rec[i]).filter(Boolean);
        if(!list.length)return '';
        return '<section class="compare-panel"><div class="row"><h3>Compare recruits</h3>'+btn('F.compareRecruits=[];render()','Clear')+'</div>'+
          (list.length===1?'<p>Select one more prospect to compare with '+list[0].n+'.</p>':
          tbl(['Attribute',...list.map(r=>r.n)],[['Position',...list.map(r=>r.pos)],['Stars',...list.map(r=>starLabel(r.stars))],['Public rank',...list.map(r=>r.stars?r.nr:'Unranked')],['Upside',...list.map(recruitUpsideLabel)],['Your interest',...list.map(r=>r.me)],['Lead',...list.map(lead)],['Decision',...list.map(decisionLabel)],['Status',...list.map(status)]]))+'</section>';
      }
      function recruitingAlerts() {
        const recent=G.rec.filter(r=>r.t&&r.st&&r.commitWeek>=Math.max(1,G.week-1)),
          due=G.rec.filter(r=>r.t&&!r.st&&!r.ni&&recruitReadyWeek(r)<=G.week&&recruitReadyWeek(r)<13),
          lines=[...recent.slice(0,5).map(r=>r.n+' · '+status(r)),...due.slice(0,5).map(r=>r.n+' · decision window open'+(!contactFresh(r,decisionContactWindow(r))?' · contact needed':''))];
        return lines.length?`<details class="recruit-alerts"><summary>Recruiting alerts · ${recent.length} recent decisions · ${due.length} open windows</summary><ul>${lines.map(x=>'<li>'+x+'</li>').join('')}</ul>${recent.length+due.length>lines.length?'<small>See your board for remaining prospects.</small>':''}</details>`:'';
      }
      function boardStatusSummary() {
        const board=G.rec.filter(r=>r.t&&(F.boardPos==='All'||r.pos===F.boardPos));
        return '<div class="battle-summary">'+['Leading','Competitive','Trailing','Committed','Lost','Not interested'].map(v=>
          `<button class="battle-${v.toLowerCase().replace(' ','-')} ${F.recBoardStatus===v?'chosen':''}" onclick="F.recBoardStatus=F.recBoardStatus==='${v}'?'All':'${v}';F.pg=0;render()"><b>${board.filter(r=>battleStatus(r)===v).length}</b> ${v}</button>`).join('')+'</div>';
      }
      function card(r) {
        const i=r.nr-1, boardFull=boardCount()>=BOARD_LIMIT,
          onBoard=r.t&&F.recruitingView==='My board', expanded=onBoard&&F.recOpen===i,
          boardLabel=r.t?'Remove from board':r.ni?'Not interested':boardFull?'Board full':'Add to board',
          quick=onBoard&&!r.st&&!r.ni&&!expanded?
            btn(`act(${i},'call')`,'Call (1)',G.ap<1)+
            (!r.sc?btn(`act(${i},'scout')`,'Scout (1)',G.ap<1):'')+
            (!r.of?btn(`act(${i},'offer')`,'Offer (1)',G.ap<1||G.rec.filter(x=>x.of).length>=40):''):'',
          more=onBoard&&!r.st?`<button aria-expanded="${!!expanded}" aria-controls="recruit-actions-${i}" onclick="F.recOpen=F.recOpen===${i}?null:${i};render()">${expanded?'Fewer actions':'More actions'}</button>`:'';
        return `<article class="recruit-row ${r.st|| (r.ni?'lost':'')}" style="border-left:4px solid ${schoolByName(r.rv)?.col||'var(--line)'}">
          <div class="recruit-identity"><button class="player-link recruit-name" onclick="view(${i})">${r.n}</button><div><b>${r.pos}</b> · ${starLabel(r.stars)} ${r.stars?'· #'+r.nr:''}</div><small>${r.city}, ${r.h}${r.stars?'':' · Unranked'}</small></div>
          <div class="recruit-status"><b>${status(r)}</b><small><b>Upside:</b> ${recruitUpsideLabel(r)}</small>${r.st?'':'<small><b>Decision:</b> '+decisionLabel(r)+'</small>'}</div>
          <div class="recruit-interest battle-${battleStatus(r).toLowerCase().replace(' ','-')}"><b>You ${r.me}</b> · ${lead(r)}${bar(r.me)}<small>${battleStatus(r)}</small></div>
          <div class="recruit-actions">${quick}${btn(`target(${i})`,boardLabel,!r.t&&(r.ni||boardFull),r.t?'':'main')}${watchButton(r)}${compareRecruitButton(r)}${more}</div>
          ${onBoard&&!r.st?`<div class="recruit-expanded" id="recruit-actions-${i}" ${expanded?'':'hidden'}>${expanded?commitmentProgress(r)+boardActions(r,i):''}</div>`:''}
          </article>`;
      }
      // Measure each prospect's progress toward commitment thresholds.
      function commitmentProgress(r) {
        if (r.st) return '';
        let margin = r.me - r.them,
          interestGap = Math.max(0, commitInterest() - r.me),
          leadGap = Math.max(0, commitLead(r) - margin),
          blockers = [];
        if (r.ni) blockers.push('reach out');
        if (!r.of) blockers.push('offer a scholarship');
        if(recruitReadyWeek(r)===13)blockers.push('waits until signing day');
        else if(G.week<recruitReadyWeek(r))blockers.push('decision window '+decisionLabel(r));
        if(!contactFresh(r,decisionContactWindow(r)))blockers.push('recent contact');
        if (recruitingSlots(school().n) <= 0) blockers.push('class full');
        else if(!humanCanCommit(r)) blockers.push('position limit or slots reserved for urgent needs');
        let next =
          blockers.length > 0
            ? 'Needs: ' + blockers.join(', ')
            : !interestGap && !leadGap
              ? 'Could commit after this week’s game'
              : 'Keep building interest and your lead';
        return `<div class="d"><b>Commit path:</b> Interest ${r.me}/${commitInterest()} (${interestGap ? '+' + interestGap + ' needed' : 'met'}); lead ${margin >= 0 ? '+' : ''}${margin}/+${commitLead(r)} (${leadGap ? '+' + leadGap + ' needed' : 'met'}).<br>${next}</div>`;
      }
      function boardActions(r, i) {
        if (r.st) return '';
        let action = (type, label, cost, blocked = false) =>
            btn(`act(${i},'${type}')`, label, G.ap < cost || blocked),
          offerLimitReached = G.rec.filter((x) => x.of).length >= 40;
        if (r.ni)
          return (
            '<div class="d"><b>Actions:</b> ' +
            action('reach', 'Reach out (2)', 2, r.tries > 1) + (r.of?btn('withdrawOffer('+i+')','Withdraw offer'):'') +
            '</div>'
          );
        return (
          '<div class="d"><b>Actions:</b> ' +
          action('call', 'Call (1)', 1) +
          action('scout', 'Scout (1)', 1, r.sc) +
          action('offer', 'Offer (1)', 1, r.of || offerLimitReached) +
          (r.of?btn('withdrawOffer('+i+')','Withdraw offer'): '')+
          action('visit', 'Coach visit (3)', 3, r.vw === G.week) +
          action('campus', 'Campus visit (3)', 3, r.cvw === G.week) +
          btn(`act(${i},'nil')`, 'NIL ' + money(r.ask), G.ap < 1 || r.paid || G.nil < r.ask) +
          '<select id="board-pitch-' +
          i +
          '" aria-label="Pitch for ' +
          r.n +
          '">' +
          PITCH.map((p, k) => `<option value="p${k}">${p}</option>`).join('') +
          '</select>' +
          btn(
            `act(${i},document.getElementById('board-pitch-${i}').value)`,
            'Pitch (2)',
            G.ap < 2 || r.pw === G.week,
          ) +
          '</div>'
        );
      }
      function profile(r) {
        let i = r.nr - 1,
          b = BODY[r.pos],
          h = b[0] + (hash(r, 'h') % 5) - 2,
          sk = SKILL[r.pos],
          x = hash(r, 's') % 4,
          off = r.st || r.ni,
          others = [
            [r.rv, r.them],
            ...[1, 2].map((k) => [
              SCHOOLS[hash(r, k) % SCHOOLS.length].n,
              Math.max(5, r.them - k * 11),
            ]),
          ],
          top = [[school().n, r.me], ...others.filter((o) => o[0] !== school().n)].sort(
            (a, b) => b[1] - a[1],
          );
        let act2 = (t, l, c, no) => btn(`act(${i},'${t}')`, l + ' (' + c + ')', G.ap < c || no);
        return (
          btn('P=null;render()', 'Back to list') + watchButton(r) + compareRecruitButton(r) + recruitComparison() +
          `<div class="c"><h2>${r.n}</h2><p>${r.pos}, ${Math.floor(h / 12)}′${h % 12}″, ${b[1] + (hash(r, 'lb') % 25) - 12} lbs. ${r.city} ${pick2(r)} High, ${r.h}.<br><b>${starLabel(r.stars)}</b> ${r.stars ? 'rating '+(r.rt/1000).toFixed(3)+'. National #'+r.nr+', '+r.pos+' #'+r.pr+', '+r.h+' #'+r.sr+'.' : r.sc ? 'Staff rating estimate '+(r.rt/1000).toFixed(3)+'. No public ranking.' : 'No public rating. Scout film for a staff estimate.'}</p>
<p>Status: <b>${status(r)}</b> · ${lead(r)}<br>${r.st?'':'Decision window: '+decisionLabel(r)+'<br>Last contact: '+(lastRecruitContact(r)?'Week '+lastRecruitContact(r):'None')+'<br>'}Top priority: ${r.known ? WANT[r.want] : 'unknown, call him'}<br>Second priority: ${r.known > 1 ? WANT[second(r)] : 'unknown, call him again another week'}<br>Strength: ${r.sc ? sk[x] : 'not scouted'}<br>Needs work: ${r.sc ? sk[(x + 1 + (hash(r, 'v') % 3)) % 4] : 'not scouted'}<br>Upside: ${recruitUpsideLabel(r)}</p>
<h3>${r.st ? 'Recruiting decision' : 'His leaders'}</h3>${r.st ? status(r) : top.map(([n, v]) => n + ' ' + v + bar(v)).join('')}
<h3>Actions</h3>${r.st ? '' : r.ni ? act2('reach', 'Reach out', 2, r.tries > 1)+(r.of?btn('withdrawOffer('+i+')','Withdraw offer'):'') : act2('call', 'Call', 1) + act2('scout', 'Scout film', 1, r.sc) + act2('offer', 'Offer scholarship', 1, r.of) + (r.of?btn('withdrawOffer('+i+')','Withdraw offer'):'') + act2('visit', 'Coach visit', 3, r.vw === G.week) + act2('campus', 'Campus visit', 3, r.cvw === G.week) + btn(`act(${i},'nil')`, 'NIL ' + money(r.ask), off || r.paid || G.ap < 1 || G.nil < r.ask) + '<p>Pitch (2 actions, once a week):</p>' + PITCH.map((p, k) => btn(`act(${i},'p${k}')`, p, G.ap < 2 || r.pw === G.week)).join('')}
<h3>Your history with him</h3>${(r.k || []).join('<br>') || 'No contact yet.'}</div>`
        );
      }
      const pick2 = (r) => HS_SUFFIX[hash(r, 'hs') % HS_SUFFIX.length];
      const grid = (l) =>
        l.length
          ? '<div class="recruit-list">' + l.map(card).join('') + '</div>'
          : '<p>No recruits here yet. Browse All recruits to add prospects.</p>';

      // The full Needs page and board summary share exactly the same counts.
      function recruitingNeedsSnapshot() {
        const needs=positionNeeds(), board=Object.fromEntries(POS.map(pos=>[pos,0])),
          offers=Object.fromEntries(POS.map(pos=>[pos,0]));
        for(const r of G.rec){
          if(r.st)continue;
          if(r.t&&!r.ni)board[r.pos]++;
          if(r.of)offers[r.pos]++;
        }
        return {needs,board,offers};
      }
      const recruitingPriority=n=>n.urgent?'Urgent':n.need?'Depth':n.qualityGap>=5?'Upgrade':n.successionGap>0?'Future depth':'Covered';
      const needsPriorityLabel=n=>n.urgent?'<span class="result-loss">Urgent</span>':
        recruitingPriority(n)==='Covered'?'<span class="result-win">Covered</span>':recruitingPriority(n);
      function needsPage() {
        const {needs,board,offers}=recruitingNeedsSnapshot();
        return '<h3>Recruiting needs & commitments</h3><p class="d">Remaining high-school slots: '+
          recruitingSlots(school().n,needs)+'. Portal reserve: '+portalReserve(school().n,needs)+
          '. Needs count scholarship players only; returning walk-ons can be replaced by signees. Transfer risks are not confirmed openings until signing day. Starter OVR estimates scholarship depth after development. Offers are outstanding scholarships, including off-board prospects; commitments are counted separately.</p>'+
          tbl(['Position','Scholarship returners','Walk-on returners','Commits','Projected scholarship','Target','Need','Board','Offers','Starter OVR','Priority'],POS.map(pos=>{
            const n=needs[pos];
            return [pos,n.returning,n.walkOns,n.commits,n.projected,ROSTER_SIZES[pos],n.need,board[pos],offers[pos],n.starterFloor+' / '+n.targetRating,needsPriorityLabel(n)];
          }));
      }

      function boardNeedsPanel() {
        const {needs,board,offers}=recruitingNeedsSnapshot(),
          open=F.boardNeedsOpen,
          priorities=POS.filter(p=>needs[p].need>0).sort((a,b)=>
            Number(needs[b].urgent)-Number(needs[a].urgent)||needs[b].need-needs[a].need||
            POS.indexOf(a)-POS.indexOf(b)),
          preview=priorities.length?priorities.slice(0,3).map(p=>p+' '+needs[p].need).join(' · ')+
            (priorities.length>3?' · +'+(priorities.length-3)+' positions':''):'Roster targets covered';
        return '<section class="board-needs">'+
          '<button class="board-needs-toggle" aria-expanded="'+open+'" aria-controls="board-needs-content" onclick="F.boardNeedsOpen=!F.boardNeedsOpen;render()">'+
          '<b>Roster needs</b><span class="board-needs-preview">'+preview+'</span><span class="board-needs-toggle-label">'+(open?'Hide':'Show')+'</span></button>'+
          '<div id="board-needs-content" '+(open?'':'hidden')+'>'+
          (open?'<div class="board-needs-table table-scroll"><table><thead><tr><th scope="col">Position</th><th scope="col">Need</th><th scope="col">Board</th><th scope="col">Offers</th><th scope="col">Commits</th><th scope="col">Priority</th></tr></thead><tbody>'+
            POS.map(pos=>`<tr><th scope="row"><button class="board-needs-position" aria-pressed="${F.boardPos===pos}" onclick="F.boardPos=F.boardPos==='${pos}'?'All':'${pos}';F.pg=0;F.recOpen=null;render()">${pos}</button></th><td>${needs[pos].need}</td><td>${board[pos]}</td><td>${offers[pos]}</td><td>${needs[pos].commits}</td><td>${needsPriorityLabel(needs[pos])}</td></tr>`).join('')+
            '</tbody></table></div><div class="board-needs-footer"><small>Outstanding offers; commitments counted separately.</small>'+
            btn("F.recruitingView='Needs';F.pg=0;F.recOpen=null;render()",'Full needs page')+'</div>':'')+
          '</div></section>';
      }

      // Render compact prospect lists with detailed controls on demand.
      function recruitPages(rows,empty='No matching recruits.') {
        const size=15, pages=Math.max(1,Math.ceil(rows.length/size));
        F.pg=Math.max(0,Math.min(F.pg,pages-1));
        return `<div class="recruit-pagination"><span>${rows.length} prospects · Page ${F.pg+1} of ${pages}</span><div>${btn('F.pg--;F.recOpen=null;render()','Previous',!F.pg)}${btn('F.pg++;F.recOpen=null;render()','Next',F.pg>=pages-1)}</div></div>`+
          (rows.length?grid(rows.slice(F.pg*size,(F.pg+1)*size)):`<p class="d">${empty}</p>`);
      }
      function recruiting() {
        if(P!==null&&G.rec[P])return profile(G.rec[P]);
        const views=['All recruits','Suggested','My board','Watchlist','Needs'],
          viewNav='<div class="recruit-nav" aria-label="Recruiting views">'+views.map(v=>
            btn(`F.recruitingView='${v}';F.pg=0;F.recOpen=null;P=null;render()`,
              v==='My board'?`My board (${boardCount()}/${BOARD_LIMIT})`:v==='Watchlist'?'Watchlist ('+G.rec.filter(r=>r.watch).length+')':v,0,F.recruitingView===v?'on':'')).join('')+'</div>',
          header=`<div class="recruit-heading"><h2>Recruiting</h2><div class="recruit-metrics"><span><b>${G.rec.filter(r=>r.st==='won').length}</b> commits</span><span><b>${G.rec.filter(r=>r.of).length}/40</b> offers</span><span><b>${recruitingSlots(school().n)}</b> HS slots</span></div></div>`+viewNav+recruitingAlerts()+recruitComparison(),
          boardTools='<div class="recruit-board-tools">'+btn('autoBoard()','Fill board',boardCount()>=BOARD_LIMIT||!suggestedRecruits().length)+
            btn('rebalanceBoard()','Rebalance board',!boardCount())+'</div>';
        if(F.recruitingView==='Needs')return header+needsPage();
        if(F.recruitingView==='My board'){
          const rows=boardRecruits().filter(r=>(F.boardPos==='All'||r.pos===F.boardPos)&&
            (F.recBoardStatus==='All'||
            (F.recBoardStatus==='Active'?!r.st&&!r.ni:F.recBoardStatus==='Committed'?r.st==='won':battleStatus(r)===F.recBoardStatus)));
          if(F.boardGroup&&F.recBoardStatus==='All'){
            const order=['Leading','Competitive','Trailing','Committed','Lost','Not interested'];
            rows.sort((a,b)=>order.indexOf(battleStatus(a))-order.indexOf(battleStatus(b)));
          }
          return header+boardNeedsPanel()+boardStatusSummary()+boardTools+autoPanel()+'<div class="recruit-filters">'+
            sel('boardPos',['All',...POS],'Position')+sel('boardSort',['Closest to commit','Decision window','Interest','Lead','Stars','National rank','Position'],'Sort board')+
            sel('recBoardStatus',['All','Active','Leading','Competitive','Trailing','Committed','Lost','Not interested'],'Status')+btn('F.boardGroup=!F.boardGroup;F.pg=0;render()',F.boardGroup?'Grouped by status':'Group by status',false,F.boardGroup?'on':'')+'</div>'+
            recruitPages(rows,'No prospects on this board view.');
        }
        if(F.recruitingView==='Watchlist')return header+recruitPages(G.rec.filter(r=>r.watch),'No watched recruits yet.');
        if(F.recruitingView==='Suggested')return header+boardTools+recruitPages(suggestedRecruits(BOARD_LIMIT),'No suggested recruits remaining.');
        const rows=G.rec.filter(r=>
          (F.stars==='All'||(F.stars==='Unranked'?r.stars===0:r.stars==F.stars))&&
          (F.pos==='All'||r.pos===F.pos)&&(F.state==='All'||r.h===F.state)&&decisionMatches(r)&&
          (F.interest==='All'||(F.interest==='Not interested'?r.ni&&!r.st:!r.ni&&!r.st)));
        if(F.by==='my interest')rows.sort((a,b)=>b.me-a.me);
        const active=[F.state,F.interest,F.decision].filter(x=>x!=='All').length+Number(F.by!=='rank');
        return header+'<div class="recruit-filters">'+sel('stars',['All',5,4,3,2,'Unranked'],'Stars')+
          sel('pos',['All',...POS],'Position')+
          `<button aria-expanded="${F.recFilters}" aria-controls="advanced-recruit-filters" onclick="F.recFilters=!F.recFilters;render()">${F.recFilters?'Fewer filters':'More filters'}${active?' ('+active+')':''}</button>`+
          btn("Object.assign(F,{stars:'All',pos:'All',state:'All',interest:'All',decision:'All',by:'rank',pg:0});render()",'Reset filters')+
          '</div><div class="recruit-filters" id="advanced-recruit-filters" '+(F.recFilters?'':'hidden')+'>'+
          sel('state',['All',...GEO.map(g=>g.c).sort()],'State')+sel('interest',['All','Interested','Not interested'],'Interest')+
          sel('decision',['All','Open now','Weeks 1-4','Weeks 5-8','Weeks 9-12','Signing day'],'Decision window')+
          sel('by',['rank','my interest'],'Sort')+'</div>'+recruitPages(rows);
      }

      function autoPanel() {
        const open=G.rec.some(r=>r.t&&!r.st&&!r.ni);
        return `<div class="auto-panel"><div class="auto-controls"><b>Auto-assign actions</b>
          <label>Spend <input id="autoLimit" type="number" min="0" max="${G.ap}" value="${G.ap}"> of ${G.ap} AP</label>
          ${btn("autoPlan(+document.getElementById('autoLimit').value)",'Auto-assign',G.ap<1||!open,'main')}</div>
          <details><summary>How auto-assign works</summary><p>Prioritizes positional needs, talent, revealed upside and commitment chances. Scouts comparable targets, budgets NIL and uses your full board even when a position filter is active.</p></details>
          ${F.autoMsg&&F.autoKey===G.year+':'+G.week?'<p class="auto-result">'+F.autoMsg+'</p>':''}</div>`;
      }
