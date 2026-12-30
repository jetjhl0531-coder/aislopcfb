// Common HTML controls, team links, rank labels, and theme preference.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      const sel = (k, list, lab) =>
        `<label>${lab} <select onchange="F.${k}=this.value;F.pg=0;render()">${list.map((v) => `<option value="${v}" ${F[k] == v ? 'selected' : ''}>${v}</option>`).join('')}</select></label> `;

      function rankedName(n,week) {
        const rank=rankOf(n,week);
        return (rank?'<span class="rank-label">#'+rank+'</span> ':'')+n;
      }
      const changeLabel = n => n===0?'—':n>0?'<span class="change-up">+'+n+'</span>':'<span class="change-down">'+n+'</span>';

      const tbl = (head, rows) =>
        '<div style="overflow-x:auto"><table><tr>' +
        head.map((h) => '<th>' + h).join('') +
        '</tr>' +
        rows.map((r) => '<tr><td>' + r.join('<td>')).join('') +
        '</table></div>';
      const mine = (n) => (n === school().n ? '<b>' + n + '</b>' : n);
      const teamLink = (n,showRank=true,week) => '<a class="team-link" href="#" onclick="openTeam('+SCHOOLS.findIndex(x=>x.n===n)+');return false">'+
        (showRank?rankedName(n,week):mine(n))+'</a>';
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
