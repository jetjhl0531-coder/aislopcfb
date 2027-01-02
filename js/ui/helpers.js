// Common HTML controls, team links, rank labels, and theme preference.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      const sel = (k, list, lab) =>
        `<label>${lab} <select onchange="F.${k}=this.value;F.pg=0;render()">${list.map((v) => `<option value="${v}" ${F[k] == v ? 'selected' : ''}>${v}</option>`).join('')}</select></label> `;

      function rankedName(n,week) {
        const rank=rankOf(n,week);
        return (rank?'<span class="rank-label">#'+rank+'</span> ':'')+n;
      }
      const changeLabel = n => n===0?'—':n>0?'<span class="change-up">+'+n+'</span>':'<span class="change-down">'+n+'</span>';

      // Sort orders are UI-only and scoped to each table's screen/header.
      const tableOrders=new Map(), renderedTables=[];
      const cellText=value=>String(value??'').replace(/<span class="school-mark"[^>]*>[^<]*<\/span>/g,'').replace(/<span class="rank-label">[^<]*<\/span>/g,'').replace(/<[^>]*>/g,'').trim();
      function tableValue(value) {
        const t=cellText(value).replace(/−/g,'-');
        if (/^[+-]?\d+(?:\.\d+)?%?$/.test(t))return Number(t.replace('%',''));
        const record=t.match(/^(\d+)[–-](\d+)$/);
        if(record)return +record[1]/Math.max(1,+record[1]+ +record[2]);
        return t;
      }
      function sortedRows(rows,col,dir) {
        return rows.map((row,i)=>({row,i})).sort((a,b)=>{
          const x=tableValue(a.row[col]),y=tableValue(b.row[col]),missing=v=>v===''||v==='—'||v==='–'||v==='…';
          if(missing(x)||missing(y))return Number(missing(x))-Number(missing(y))||a.i-b.i;
          return dir*(typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true}))||a.i-b.i;
        }).map(x=>x.row);
      }
      function sortTable(i,col) {
        const key=renderedTables[i];if(!key)return;
        const old=tableOrders.get(key);
        tableOrders.set(key,{col,dir:old?.col===col?-old.dir:1});render();
      }
      function tbl(head,rows) {
        const key=tab+':'+(G?.done?rev:'')+':'+head.join('|'), i=renderedTables.push(key)-1, order=tableOrders.get(key);
        const shown=order?sortedRows(rows,order.col,order.dir):rows;
        return '<div class="table-scroll"><table><thead><tr>'+head.map((h,c)=>
          `<th scope="col" aria-sort="${order?.col===c?(order.dir===1?'ascending':'descending'):'none'}"><button class="sort-heading" onclick="sortTable(${i},${c})">${h}<span aria-hidden="true">${order?.col===c?(order.dir===1?' ↑':' ↓'):' ↕'}</span></button></th>`).join('')+
          '</tr></thead><tbody>'+shown.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
      }
      // Original school-color monograms; no external logo requests or dependencies.
      function schoolMark(n) {
        const t=schoolByName(n);if(!t)return '';
        const words=n.split(/\s+/), letters=words.length===1?n.slice(0,2).toUpperCase():words.map(w=>w[0]).join('').slice(0,3).toUpperCase();
        return `<span class="school-mark" aria-hidden="true" style="${paint(t)}">${letters}</span>`;
      }
      const uiPreferenceKeys=['stars','pos','state','interest','decision','by','boardSort','boardPos','recBoardStatus','recFilters','boardGroup','rs','rosterPos','leagueSort','leaguePos','scoreFilter','crConf','crShow','nf','programSort','depthStyle'];
      let lastPreferences='';
      function rememberUI() {
        try {
          const value=JSON.stringify(Object.fromEntries(uiPreferenceKeys.map(k=>[k,F[k]])));
          if(value!==lastPreferences){localStorage.warroomUI=value;lastPreferences=value;}
        }catch(e){}
      }
      function loadUI() {
        try {
          const saved=JSON.parse(localStorage.warroomUI||'{}');
          const allowed={stars:['All','5','4','3','2','Unranked'],pos:['All',...POS],state:['All',...GEO.map(g=>g.c)],interest:['All','Interested','Not interested'],decision:['All','Open now','Weeks 1-4','Weeks 5-8','Weeks 9-12','Signing day'],by:['rank','my interest'],boardSort:['Closest to commit','Decision window','Interest','Lead','Stars','National rank','Position'],boardPos:['All',...POS],recBoardStatus:['All','Active','Committed','Lost','Not interested','Leading','Competitive','Trailing'],recFilters:[true,false],boardGroup:[true,false],rs:rosterSorts,rosterPos:['All',...POS],leagueSort:rosterSorts,leaguePos:['All',...POS],scoreFilter:['All','Ranked games','Conference games',...Object.keys(CONF_GAMES)],crConf:['All',...Object.values(CONF)],crShow:['Top 25','All'],nf:['All','Game','Recruiting','Injury','National','Program'],programSort:['prestige','recruiting strength','power'],depthStyle:['Field','List']};
          for(const k of uiPreferenceKeys)if(allowed[k]?.includes(saved[k]))F[k]=saved[k];
        }catch(e){}
      }
      const mine = (n) => (n === school().n ? '<b>' + n + '</b>' : n);
      const teamLink = (n,showRank=true,week) => '<a class="team-link" href="#" onclick="openTeam('+SCHOOLS.findIndex(x=>x.n===n)+');return false">'+
        schoolMark(n)+(showRank?rankedName(n,week):mine(n))+'</a>';
      function openTeam(i) {
        if(!SCHOOLS[i]) return;
        F.scheduleTeam=SCHOOLS[i].n;
        if(G.done){rev='Schedule';render();scrollTo(0,0);}
        else openTab('Schedule');
      }


      // Shared markup helpers and screen navigation.
      const bar = (v, c = '') => `<div class="bar ${c}"><i style="width:${cl(v)}%"></i></div>`;
      const btn = (f, l, off, c = '') =>
        `<button class="${c}" onclick="${f}" ${off ? 'disabled' : ''}>${l}</button>`;
      let theme='system';
      try {if(['light','dark','system'].includes(localStorage.warroomTheme))theme=localStorage.warroomTheme;}catch(e){}
      function applyTheme() {
        const root=document.documentElement;
        if(theme==='system')root.removeAttribute('data-theme');
        else root.setAttribute('data-theme',theme);
      }
      function setTheme(value) {
        if(!['light','dark','system'].includes(value))return;
        theme=value;applyTheme();
        try{localStorage.warroomTheme=theme;}catch(e){}
        render();
      }
      const themePicker=()=>'<label>Theme <select onchange="setTheme(this.value)">'+['system','light','dark'].map(v=>
        '<option value="'+v+'" '+(theme===v?'selected':'')+'>'+v[0].toUpperCase()+v.slice(1)+'</option>').join('')+'</select></label>';
