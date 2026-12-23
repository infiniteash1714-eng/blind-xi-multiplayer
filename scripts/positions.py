"""python scripts/positions.py /path/to/players.csv from davidcariboo/player-scores"""
import csv,sys,unicodedata,json,collections
def fold(s):
    return ' '.join(''.join(c for c in unicodedata.normalize('NFD',s.lower()) if not unicodedata.combining(c)).translate(str.maketrans({'ø':'o','đ':'d','ł':'l','ı':'i','ß':'ss'})).split())
roles=dict(zip('Goalkeeper|Right-Back|Centre-Back|Left-Back|Defensive Midfield|Central Midfield|Attacking Midfield|Right Winger|Left Winger|Centre-Forward'.split('|'),'GK RB CB LB DM CM AM RW LW ST'.split()))
index=collections.defaultdict(list)
for p in csv.DictReader(open(sys.argv[1],encoding='utf-8-sig')):
    index[fold(p['name']),p['date_of_birth'][:4]].append(p)
d=json.load(open('data/players.json'))
rows=[dict(zip(d['fields'],r)) for r in d['rows']]
seen={p['normalizedName'] for p in rows if p['source']=='Draft'}
out=[]
for i,p in sorted(enumerate(rows),key=lambda t:-(t[1]['min'] or 0)):
    key=p['normalizedName']
    hits=index[key,str(p['born'])]
    if p['source']!='CSV' or key in seen or (p['min'] or 0)<270 or len(hits)!=1:continue
    pos=roles.get(hits[0]['sub_position'])
    if not pos or {'GK':'GK','RB':'DF','LB':'DF','CB':'DF','DM':'MF','CM':'MF','AM':'MF','RW':'FW','LW':'FW','ST':'FW'}[pos] not in p['pos']:continue
    out.append([i,pos,int(hits[0]['player_id']),key])
    seen.add(key)
json.dump(out,open('data/positions.json','w'),separators=(',',':'))
print(collections.Counter(r[1] for r in out))
