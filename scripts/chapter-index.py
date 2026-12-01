#!/usr/bin/env python3
"""Build an offline private chapter locator. Indexing is not engineering review."""
import argparse, hashlib, json, os, re, sqlite3
from pathlib import Path

# Known extract anchors; accept only if every expected heading still matches.
ANCHORS = {
 'ASHRAE-90.1': [(340,'1 Purpose'),(345,'2 Scope'),(374,'3 Definitions'),(2336,'4 Administration'),(2731,'5 Envelope'),(7155,'6 HVAC'),(16603,'7 Service water heating'),(17347,'8 Power'),(17593,'9 Lighting'),(22126,'10 Other equipment'),(24151,'11 Additional efficiency'),(37281,'12 Energy cost budget'),(38483,'13 References'),(39414,'Appendix A'),(55578,'Appendix B'),(55612,'Appendix C'),(55978,'Appendix D'),(55999,'Appendix E'),(56510,'Appendix F'),(57484,'Appendix G'),(63704,'Appendix H'),(64636,'Appendix I'),(66822,'Appendix J'),(69675,'Appendix K'),(69793,'Appendix L'),(72362,'Appendix M')],
 '832715351': [(279,'1 Purpose'),(292,'2 Scope'),(304,'3 Definitions'),(511,'Appendix A'),(911,'A3 Climate zone definitions'),(1133,'Table A-2 Thermal definitions'),(1205,'Table A-3 Station records'),(31193,'Appendix B'),(31633,'Appendix C')],
 '880153381': [(225,'1 Purpose'),(229,'2 Scope'),(233,'3 Setpoints'),(1545,'4 Hardwired points'),(2514,'5 Operating sequences')],
 '687280364': [(n,f'Chapter {i}') for i,n in enumerate([997,1919,2868,3469,3847,4734,5145,5386,6017,6761,7083,7590,8118,9509,10269,11078,12073,12724,13375],1)],
 '356990512': [(n,f'Chapter {i}') for i,n in enumerate([526,1077,4334,5186,7799,10874,12731,18419,19858,24049,25014,26337,27279,28663,29105,29359,30098,31556,33338,34309],1)],
}

def boundaries(p, lines):
    for key, rows in ANCHORS.items():
        if not p.name.startswith(key): continue
        valid=[]
        for n,title in rows:
            if n>len(lines): break
            actual=lines[n-1].strip()
            pattern=(r'chapter\s+'+title.split()[-1]+r'\b' if title.startswith('Chapter') else r'(?:(?:normative|informative)\s+)?appendix\s+'+title.split()[-1]+r'\b' if title.startswith('Appendix') else r'table\s+'+title.split()[1]+r'\b' if title.startswith('Table') else re.escape(title.split()[0])+r'\.?\s')
            if re.match(pattern,actual,re.I): valid.append((n,title,'anchored heading'))
        if len(valid)==len(rows): return valid
    candidates=[]
    for i,x in enumerate(lines,1):
        if i<200: continue
        m=re.fullmatch(r'chapter\s+(\d{1,2})',x.strip(),re.I)
        if m and i+2<len(lines): candidates.append((i,int(m[1])))
    paths=[]
    for i,(line,n) in enumerate(candidates):
        prior=[paths[j] for j,(a,b) in enumerate(candidates[:i]) if b+1==n and line-a>=120]
        paths.append((max(prior,key=len) if prior else [])+[(line,n)])
    chain=max(paths,key=len,default=[])
    if len(chain)>=3 and chain[0][1]==1: return [(i,f'Chapter {n}','candidate heading') for i,n in chain]
    return []

def private_path(value):
    p=Path(value).resolve()
    if any((d/'.git').exists() for d in (p.parent,*p.parents)):
        raise SystemExit('Keep private corpus indexes and manifests outside Git.')
    if p.exists(): raise SystemExit('Refusing to overwrite '+str(p))
    p.parent.mkdir(parents=True,exist_ok=True)
    return p

def ingest(source_dir,output,manifest):
    out=private_path(output); mpath=private_path(manifest)
    if out==mpath: raise SystemExit('Use separate output paths')
    fd=os.open(out,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
    db=sqlite3.connect(out)
    db.executescript("""CREATE TABLE source(id INTEGER PRIMARY KEY,name TEXT,sha256 TEXT UNIQUE,bytes INT,words INT,lines INT,quality TEXT);
    CREATE TABLE unit(id INTEGER PRIMARY KEY,source_id INT,start_line INT,end_line INT,label TEXT,boundary_status TEXT,review_status TEXT,words INT);
    CREATE TABLE span(id INTEGER PRIMARY KEY,unit_id INT,start_line INT,end_line INT);
    CREATE VIRTUAL TABLE idx USING fts5(body,content='');""")
    inventory=[];seen=set()
    for p in sorted(Path(source_dir).glob('*.txt')):
        raw=p.read_bytes();h=hashlib.sha256(raw).hexdigest()
        if h in seen: continue
        seen.add(h);s=raw.decode('utf8',errors='replace');lines=s.split('\n');words=len(s.split())
        quality='title_only' if words<100 else 'short_extract' if words<10000 else 'substantive_unverified'
        sid=db.execute('INSERT INTO source(name,sha256,bytes,words,lines,quality) VALUES(?,?,?,?,?,?)',(p.name,h,len(raw),words,len(lines),quality)).lastrowid
        anchors=boundaries(p,lines) if quality=='substantive_unverified' else []
        starts=[(1,'Front matter / unassigned','unassigned')]+anchors if anchors else [(i,f'Reading block {j+1}','unsegmented') for j,i in enumerate(range(1,len(lines)+1,500))]
        units=[]
        for j,(a,label,status) in enumerate(starts):
            b=starts[j+1][0]-1 if j+1<len(starts) else len(lines)
            wc=len(' '.join(lines[a-1:b]).split())
            uid=db.execute('INSERT INTO unit(source_id,start_line,end_line,label,boundary_status,review_status,words) VALUES(?,?,?,?,?,?,?)',(sid,a,b,label,status,'pending',wc)).lastrowid
            units.append(dict(start_line=a,end_line=b,label=label,boundary_status=status,review_status='pending',words=wc))
            for lo in range(a,b+1,40):
                hi=min(b,lo+39);body='\n'.join(lines[lo-1:hi])
                if body.strip():
                    rid=db.execute('INSERT INTO span(unit_id,start_line,end_line) VALUES(?,?,?)',(uid,lo,hi)).lastrowid
                    db.execute('INSERT INTO idx(rowid,body) VALUES(?,?)',(rid,body))
        inventory.append(dict(name=p.name,sha256=h,bytes=len(raw),words=words,lines=len(lines),quality=quality,units=units))
    db.commit()
    if db.execute('PRAGMA integrity_check').fetchone()[0]!='ok': raise RuntimeError('Index integrity failure')
    db.close()
    fd=os.open(mpath,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
    with os.fdopen(fd,'w',encoding='utf8') as f: json.dump(dict(schema_version=1,sources=inventory,notice='Coverage only; no chapter marked understood by indexing.'),f,indent=2)
    from collections import Counter
    print(json.dumps({'sources':len(inventory),'words':sum(s['words'] for s in inventory),'units':dict(Counter(u['boundary_status'] for s in inventory for u in s['units'])),'source_quality':dict(Counter(s['quality'] for s in inventory))},indent=2))

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('source_dir');ap.add_argument('output');ap.add_argument('manifest');a=ap.parse_args();ingest(a.source_dir,a.output,a.manifest)
