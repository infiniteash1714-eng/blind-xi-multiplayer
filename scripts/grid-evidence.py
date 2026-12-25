"""Build the compact football evidence table from the pinned 11footy archive."""
import csv, json, sys
from pathlib import Path

root = Path(sys.argv[1])
data = json.loads(Path('data/tictactoe.json').read_text(encoding='utf8'))
teams = data['criteria']
facts = {pid:[0,0,0,0,0,0,[0]*len(keys)] for pid,_,_,keys,*_ in data['players'] if len(keys)>1}
keys = {p[0]:p[3] for p in data['players']}
with (root/'matches.csv').open(encoding='utf8') as file:
    matches = {r['match_id']:(r['competition_code'],int(r['local_date'][:4] or 0)) for r in csv.DictReader(file)}
with (root/'teams.csv').open(encoding='utf8') as file:
    national = {r['team_id'] for r in csv.DictReader(file) if r['kind']=='nation'}
with (root/'match_players.csv').open(encoding='utf8') as file:
    for r in csv.reader(file):
        game, team, pid, started = r[:4]
        if pid not in facts or (started!='1' and not (int(r[9] or 0)>0 or int(r[11] or 0)>0)):
            continue
        if pid=='4137' and team not in {'189','819','95','723','729'}: continue
        if team=={'3424':'951','8517':'905','46086':'792'}.get(pid): continue
        competition, year = matches[game]
        p = facts[pid]
        p[0] += team not in national
        p[1] += team in national
        p[2] += competition in {'WC','COPA','EURO','AFCON','GOLD','ASIAN'}
        p[3] += competition == 'CL'
        p[4] += competition == 'WC'
        p[5] = max(p[5],year)
        if team in keys[pid]:
            p[6][keys[pid].index(team)] += 1
Path('data/grid-evidence.json').write_text(json.dumps(facts,separators=(',',':')))
