// Shared dynasty and UI state. Save data stays in G.
// Loaded as an ordered classic script; shared bindings are intentional in this phase.

      // Upper bound shared by recruit generation and save validation.
      const MAX_RECRUIT_POOL = 4200;

      let G,
        tab = 'Overview',
        saveMsg = '';

      let F = {
        sort: 'name',
        conf: 'All',
        stars: 'All',
        pos: 'All',
        state: 'All',
        interest: 'All',
        decision: 'All',
        rs: 'position',
        recruitingView: 'All recruits',
        recOpen: null,
        recFilters: false,
        recBoardStatus: 'All',
        boardPos: 'All',
        boardNeedsOpen: false,
        depthStyle: 'Field',
        boardGroup: false,
        compareRecruits: [],
        comparePlayers: [],
        boardSort: 'Closest to commit',
        nf: 'All',
        sc: '',
        by: 'rank',
        pg: 0,
        team: '',
        scheduleTeam: '',
        scoreWeek: 'Latest',
        scoreFilter: 'All',
        leagueSort: 'position',
        rosterPos: 'All',
        leaguePos: 'All',

      };

      Object.assign(F, { crConf: 'All', crShow: 'Top 25', crTeam: '', classView: 'Rankings', historyTeam: 'All', historyWeek: 'Latest', programView: 'Programs', trajectoryTeam: '', depthView: 'Current', simRecruit: false });

      // Prospect cards, interest tracking, and recruiting-board workflows.
      let P = null;

      let Q = null;

      let scr = 'home';

      let rev = 'Summary';
