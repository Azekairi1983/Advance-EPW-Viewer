#!/usr/bin/env python3
"""Offline maintainer-only contentless index. No network, training or publication."""
import argparse, hashlib, json, os, re, sqlite3
from pathlib import Path

def connect(path):
    db=sqlite3.connect(path); db.row_factory=sqlite3.Row
    return db

def ingest(dirs, output):
    output=Path(output).resolve()
    if output.exists():
        raise SystemExit('Refusing to overwrite an existing index.')
    if any((p/'.git').exists() for p in [output.parent,*output.parents]):
        raise SystemExit('Keep licensed source indexes outside all Git repositories.')
    output.parent.mkdir(parents=True,exist_ok=True)
    fd=os.open(output,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
    db=connect(output)
    db.executescript("""CREATE TABLE sources(id INTEGER PRIMARY KEY,name TEXT NOT NULL,sha256 TEXT UNIQUE,bytes INTEGER,lines INTEGER,words INTEGER,chunks INTEGER,review_status TEXT);
    CREATE TABLE spans(id INTEGER PRIMARY KEY,source_id INTEGER NOT NULL,start_line INTEGER,end_line INTEGER,FOREIGN KEY(source_id) REFERENCES sources(id));
    CREATE VIRTUAL TABLE search_index USING fts5(body,content='',tokenize='unicode61');""")
    seen=set();inventory=[]
    for p in sorted({p.resolve() for d in dirs for p in Path(d).glob('*.txt') if p.is_file()}):
        raw=p.read_bytes();h=hashlib.sha256(raw).hexdigest()
        if h in seen:continue
        seen.add(h);lines=raw.decode('utf-8',errors='replace').split('\n')
        words=len(' '.join(lines).split());status='Title/metadata only — replacement required' if words<100 else 'Partial or poorly extracted — replacement required' if words<10000 else 'Substantive text indexed — completeness and method verification not established'
        sid=db.execute('INSERT INTO sources(name,sha256,bytes,lines,words,chunks,review_status) VALUES(?,?,?,?,?,0,?)',(p.name,h,len(raw),len(lines),words,status)).lastrowid
        count=0;start=0
        while start<len(lines):
            end=start;size=0
            while end<len(lines) and (size<1800 or end==start) and end-start<80:
                size+=len(lines[end])+1;end+=1
            chunk='\n'.join(lines[start:end])
            if chunk.strip():
                rowid=db.execute('INSERT INTO spans(source_id,start_line,end_line) VALUES(?,?,?)',(sid,start+1,end)).lastrowid
                db.execute('INSERT INTO search_index(rowid,body) VALUES(?,?)',(rowid,chunk));count+=1
            if end>=len(lines):break
            start=max(start+1,end-min(5,(end-start)//4))
        db.execute('UPDATE sources SET chunks=? WHERE id=?',(count,sid))
        inventory.append(dict(name=p.name,sha256=h,bytes=len(raw),lines=len(lines),words=words,chunks=count,review_status=status))
    db.commit();db.close()
    return {'sources':len(inventory),'bytes':sum(x['bytes'] for x in inventory),'words':sum(x['words'] for x in inventory),'chunks':sum(x['chunks'] for x in inventory),'inventory':inventory,'notice':'Supplied text indexed; completeness, engineering method verification and training not established.'}

def query(index,terms,limit=12,per_source=2,source=None):
    words=re.findall(r'[\w]+',terms,flags=re.UNICODE)[:20]
    if not words:return []
    expression=' OR '.join('"'+w+'"' for w in words)
    db=connect(index)
    rows=db.execute("""SELECT s.name,s.sha256,p.start_line,p.end_line,bm25(search_index) AS score FROM search_index JOIN spans p ON p.id=search_index.rowid JOIN sources s ON s.id=p.source_id WHERE search_index MATCH ? AND (? IS NULL OR instr(lower(s.name),lower(?))>0) ORDER BY score LIMIT 500""",(expression,source,source)).fetchall()
    db.close();counts={};out=[]
    for row in rows:
        name=row['name'];counts[name]=counts.get(name,0)+1
        if counts[name]>per_source:continue
        out.append(dict(row))
        if len(out)>=limit:break
    return out

def main():
    parser=argparse.ArgumentParser(description=__doc__);sub=parser.add_subparsers(dest='cmd',required=True)
    a=sub.add_parser('index');a.add_argument('--source-dir',action='append',required=True);a.add_argument('--output',required=True);a.add_argument('--manifest')
    q=sub.add_parser('search');q.add_argument('--index',required=True);q.add_argument('terms');q.add_argument('--limit',type=int,default=12);q.add_argument('--source',help='Filter results by source filename substring')
    args=parser.parse_args()
    if args.cmd=='index':
        result=ingest(args.source_dir,args.output)
        if args.manifest:
            p=Path(args.manifest).resolve()
            if any((d/'.git').exists() for d in [p.parent,*p.parents]):raise SystemExit('Keep manifest outside Git.')
            p.write_text(json.dumps(result,indent=2),encoding='utf-8');os.chmod(p,0o600)
        print(json.dumps({k:v for k,v in result.items() if k!='inventory'},indent=2))
    else:print(json.dumps(query(args.index,args.terms,max(1,min(50,args.limit)),source=args.source),indent=2))
if __name__=='__main__':main()
