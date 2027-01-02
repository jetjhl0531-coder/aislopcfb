import sys,json,statistics as st,collections as c
from pathlib import Path
p=Path(sys.argv[1] if len(sys.argv)>1 else 'balance-matrix-results')
manifest=json.load(open(p/'manifest.json'))
runs=[]
for team in manifest['teams']:
 for seed in manifest['seeds']:
  name=f"{team.lower().replace(' ','-')}-{seed}"
  f=p/(name+'.json')
  if f.exists(): run=json.load(open(f))['runs'][0]
  elif (p/(name+'.progress.json')).exists(): run=json.load(open(p/(name+'.progress.json')))
  else: continue
  runs.append(run)
rows=[dict(x, _seed=r['seed']) for r in runs for x in r['seasons']]
avg=lambda xs: round(st.mean(xs),3) if xs else None
def rate(a,b):return round(100*a/b,3) if b else None
def aggregate(rows):
 if not rows:return {}
 n=len(rows);games=sum(r['leagueGames'] for r in rows)
 gs=c.Counter();ge=c.Counter()
 for r in rows: gs.update(r['audit']['stats']);ge.update(r['audit']['game'])
 star={str(i):{k:sum(next(x[k] for x in r['nationalStars'] if x['stars']==i) for r in rows) for k in ['generated','signed']} for i in [0,2,3,4,5]}
 staff=[t for r in rows for t in r['audit']['teams']]
 event_rows=[r['eventAudit'] for r in rows if 'eventAudit' in r]
 event_types=c.Counter()
 for e in event_rows:event_types.update(e['types'])
 return dict(seasons=n,games=games,event_ap_per_season=avg([r['eventAP'] for r in rows]),event_count_per_season=avg([e['total'] for e in event_rows]),event_types=dict(event_types),champions=dict(c.Counter(r['champion'] for r in rows).most_common()),
  average_points=round(gs['points']/(games*2),3),pass_yards=round(gs['passYds']/(games*2),3),net_rush_yards=round((gs['rushYds']-gs['sackYds'])/(games*2),3),
  snaps=round((gs['attempts']+gs['carries']+gs['sacks'])/(games*2),3),completion_pct=rate(gs['completions'],gs['attempts']),
  interceptions=round(gs['interceptions']/(games*2),3),sacks=round(gs['sacks']/(games*2),3),
  possessions=round(ge['possessions']/(games*2),3),fumbles=round(ge['fumbles']/(games*2),3),lost_fumbles=round(ge['lost']/(games*2),3),penalties=round(ge['penalties']/(games*2),3),
  overtime_pct=rate(ge['ot'],games),shutout_pct=rate(ge['shutouts'],games),blowout_21_pct=rate(ge['blowouts'],games),home_win_pct=rate(sum(r['outcomes']['homeWins'] for r in rows),sum(r['outcomes']['games'] for r in rows)),
  upset_pct=rate(sum(r['outcomes']['upsets'] for r in rows),sum(r['outcomes']['underdogGames'] for r in rows)),strong_upset_pct=rate(sum(r['outcomes']['strongUpsets'] for r in rows),sum(r['outcomes']['strongUnderdogGames'] for r in rows)),
  national_roster_rating=avg([r['leagueMeanRating'] for r in rows]),national_starter_rating=avg([r['leagueStarterRatings']['avg'] for r in rows]),national_elite_players=avg([r['audit']['elitePlayers'] for r in rows]),
  returning_player_growth=round(sum(r['audit']['returningGrowth'] for r in rows)/sum(r['audit']['returningPlayers'] for r in rows),3),
  cohort_ratings={str(i):round(sum(r['audit']['ages'][i]['sum'] for r in rows)/max(1,sum(r['audit']['ages'][i]['count'] for r in rows)),3) for i in range(5)},
  class_size=avg([r['signees'] for r in rows]),walk_ons=avg([r['leagueWalkOns'] for r in rows]),unsigned=avg([r['unsignedProspects'] for r in rows]),
  stars=star,weekly_cpu= [avg([r['weeklyRecruiting'][i]['cpu'] for r in rows]) for i in range(12)],weekly_user=[avg([r['weeklyRecruiting'][i]['managed'] for r in rows]) for i in range(12)],signing_day=avg([r['signingDayCommits'] for r in rows]),
  positions={k:{q:avg([next(x[q] for x in r['leaguePositions'] if x['position']==k) for r in rows]) for q in ['teamsBelowTwoDeepScholarships','teamsWithNoScholarships','teamsAbove','teamsBelow','walkOns','deficit']} for k in [x['position'] for x in rows[0]['leaguePositions']]},
  staff_changes_pct={role:rate(sum(t['changed'][i] for t in staff),len(staff)) for i,role in enumerate(['HC','OC','DC','REC'])},
  staff_vacancies={role:sum(t['staff'][i] is None for t in staff) for i,role in enumerate(['HC','OC','DC','REC'])},duplicate_jobs=sum(r['audit']['duplicateJobs'] for r in rows),
  staff_grade_by_prestige={str(lo):{role:avg([t['ratings'][i] for t in staff if lo<=t['p']<=hi and t['ratings'][i] is not None]) for i,role in enumerate(['HC','OC','DC','REC'])} for lo,hi in [(35,59),(60,74),(75,89),(90,99)]},
  nil_remaining=avg([r['nilRemaining'] for r in rows]),nil_spent=avg([r['audit']['nil']['spend'] for r in rows]),nil_payments=avg([r['audit']['nil']['payments'] for r in rows]),
  portal_eligible=avg([r['audit']['eligiblePortal'] for r in rows]),portal_candidates=avg([r['audit']['portalCandidates'] for r in rows]),
  max_save=max(r['saveBytes'] for r in rows),playoff_programs=len(set(t['team'] for t in staff if t['playoff'])),managed_playoffs=sum(r['seed']>0 for r in rows),managed_titles=sum(r['title'] for r in rows),
  firings=sum(r['fired'] for r in rows),avg_managed_reg_wins=avg([r['regularWins'] for r in rows]))
def managed(team):
 a=[r for r in rows if r['team']==team]; final=[r['seasons'][-1] for r in runs if r['team']==team and len(r['seasons'])==manifest['seasons']]
 if not a:return {}
 return dict(seasons=len(a),record=[sum(r['regularWins'] for r in a),sum(r['regularLosses'] for r in a)],avg_wins=avg([r['regularWins'] for r in a]),expected_wins=avg([r['outcomes']['expectedManagedWins'] for r in a]),class_rank=avg([r['classRank'] for r in a]),signees=avg([r['signees'] for r in a]),playoffs=sum(r['seed']>0 for r in a),titles=sum(r['title'] for r in a),firings=sum(r['fired'] for r in a),end_prestige=avg([r['prestige'] for r in final]),end_strength=avg([r['recruitingStrength'] for r in final]),end_power=avg([r['power'] for r in final]),end_count=len(final),nil_remaining=avg([r['nilRemaining'] for r in a]),nil_spent=avg([r['audit']['nil']['spend'] for r in a]),recruiting_ap=avg([r['recAP']/12 for r in a]),management_ap=avg([r['managementAP']/12 for r in a]))
out={'manifest':manifest,'completed_runs':sum(len(r['seasons'])==manifest['seasons'] for r in runs),'total':aggregate(rows),'by_program':{t:managed(t) for t in manifest['teams']},'by_year':{str(y):aggregate([r for r in rows if r['year']==y]) for y in sorted(set(r['year'] for r in rows))}}
# For comparable time series use only complete runs (when preliminary data are incomplete).
complete=[dict(x,_seed=r['seed']) for r in runs if len(r['seasons'])==manifest['seasons'] for x in r['seasons']]
out['matched_first_last']={'first':aggregate([r for r in complete if r['year']==2027]),'last':aggregate([r for r in complete if r['year']==2036])}
# Every managed school also appears as CPU in the other six schools' simulations.
out['managed_vs_cpu']={}
for team in manifest['teams']:
 human=[t for r in rows if r['team']==team for t in r['audit']['teams'] if t['team']==team]
 cpu=[t for r in rows if r['team']!=team for t in r['audit']['teams'] if t['team']==team]
 out['managed_vs_cpu'][team]={k: {'managed':avg([t[k] for t in human]),'cpu':avg([t[k] for t in cpu])} for k in ['w','p','r','power','roster']}
print(json.dumps(out,indent=2))
