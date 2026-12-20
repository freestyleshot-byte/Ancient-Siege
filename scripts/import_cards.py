"""Convert the Card List .xlsx into cards/cards.json (stats + raw text).

Effects are not parsed here; they are added by hand in cards/effects (step 1b).
Usage: python3 -I scripts/import_cards.py "<path to Card List.xlsx>" cards/cards.json
"""
import json, re, sys
import openpyxl

def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.strip().lower().replace("'", '').replace('\u2019', '')).strip('-')

def main(src, dst):
    ws = openpyxl.load_workbook(src).active
    rows = list(ws.iter_rows(values_only=True))
    header = [str(h).strip() for h in rows[0]]
    out = []
    for r in rows[1:]:
        if r[0] is None:
            continue
        d = dict(zip(header, r))
        name = str(d['Name']).strip()
        kind = str(d['Card type']).strip().lower()
        text = (d['Card text'] or '').strip()
        typ = (str(d['Type']).strip() if d['Type'] else '')
        card = {'no': int(d['No.']), 'id': slug(name), 'name': name, 'kind': kind,
                'cls': str(d['Class']).strip().lower(), 'text': text}
        if kind == 'monster':
            atk_type = (d['ATK type'] or '').strip()
            m = re.match(r'Range \((\d+)\)', atk_type)
            types = [t.strip() for t in typ.split('/') if t.strip()]
            card.update({
                'attribute': (d['Attribute'] or '').strip(),
                'level': int(d['Level']),
                'types': [t for t in types if t != 'Flying'],
                'atk': int(d['ATK'] or 0), 'hp': int(d['HP'] or 0),
                'speed': int(d['Speed'] or 0),
                'attack': 'ranged' if m else ('melee' if atk_type == 'Melee' else 'none'),
                'range': int(m.group(1)) if m else 1,
                'flying': 'Flying' in types,
                'reach': bool(re.search(r'\bReach \(Passive\)', text)),
                'firewalker': bool(re.search(r'Firewalker|Can walk on Lava', text)),
            })
        else:
            st = typ.lower()
            if not st or st == 'none':
                pm = re.match(r'(Field|Quick play|Continuous|Equip|Normal)\s*Spell|Trap', text, re.I)
                st = (pm.group(1) or 'trap').lower() if pm else ''
            st = {'spell': 'normal', 'quick play': 'quick', 'field spell': 'field'}.get(st, st)
            card['spellType'] = st
        out.append(card)
    ids = [c['id'] for c in out]
    assert len(ids) == len(set(ids)), 'duplicate ids'
    with open(dst, 'w') as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    print(len(out), 'cards')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
