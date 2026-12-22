"""All Boolean tables, lexicographic inputs. Bit i of the ID is the output for input i."""
from itertools import product,combinations
from functools import lru_cache
from collections import Counter
import csv,gzip,io,json,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent
def mask(n):return (1<<(1<<n))-1
def bit(f,x):return (f>>x)&1
def state(x,n):return format(x,'0%db'%n)
def parse(pattern):return int(pattern[::-1],2)
def part(f,n,a):
    """Residual words at the boundary after a properties, suffix coordinate fastest."""
    m=1<<(n-a)
    return [(f>>(m*i))&((1<<m)-1) for i in range(1<<a)]
def org_class(rows,b):
    top=mask(b)
    if len(set(rows))==1:return 'constant' if rows[0] in (0,top) else 'right'
    if set(rows)<={0,top}:return 'left'
    if len(set(rows)-{0})==1:return 'and'
    if len(set(rows)-{top})==1:return 'or'
    return 'other'
@lru_cache(None)
def bits(n):
    return [sum(1<<i for i in range(1<<n) if i&(1<<(n-1-j))) for j in range(n)]
@lru_cache(None)
def cubes(n):
    out=[]
    for p in product('-01',repeat=n):
        m=mask(n)
        for c,b in zip(p,bits(n)):
            if c!='-':m &= b if c=='1' else ~b
        out.append((''.join(p),m))
    return [(p,m,[m|(m>>(1<<(n-i-1)) if c=='1' else m<<(1<<(n-i-1))) for i,c in enumerate(p) if c!='-']) for p,m in out]
def primes(f,n,domain=None):
    """Positive cubes, negative cubes. Complement the latter to form prime clauses."""
    d=mask(n) if domain is None else domain
    if not 0<d<=mask(n) or not 0<=f<=mask(n):raise ValueError('invalid domain or function')
    pos=f&d; neg=d^pos
    yes=[];no=[]
    for p,m,larger in cubes(n):
        if not (m&d):continue
        if not m&neg and all(e&neg for e in larger):yes.append(p)
        if not m&pos and all(e&pos for e in larger):no.append(p)
    return yes,no
def clause(p):return p.translate(str.maketrans('01','10'))
def direction(f,n,j):
    b=bits(n)[j]; on=f&b; off=(f<<(1<<(n-j-1)))&b
    return ('=','+','-','*')[int(bool(on&~off))+2*int(bool(off&~on))]
def edges(f,n,j,domain=None):
    """Increasing and decreasing matched edges. Input contexts recorded with j=0."""
    d=mask(n) if domain is None else domain
    b=1<<(n-1-j)
    return [(i,bit(f,i|b)-bit(f,i)) for i in range(1<<n) if not i&b and bit(d,i) and bit(d,i|b)]
def verdict(f,condition,domain):
    if not domain:raise ValueError('empty domain')
    y=f&domain; a=condition&domain
    return dict(S=not bool(a&~y),N=not bool(y&~a),has_A=bool(a),has_not_A=bool(domain^a),has_Y=bool(y),has_not_Y=bool(domain^y))
@lru_cache(None)
def faces(n):
    return [(i,j,x,1<<(n-1-i),1<<(n-1-j)) for i,j in combinations(range(n),2)
            for x in range(1<<n) if not x&((1<<(n-1-i))|(1<<(n-1-j)))]
def contrasts(f,n):
    # For each ordered-in-time pair i<j, then for every fixed remaining assignment.
    return ''.join(format(bit(f,x)+2*bit(f,x|b)+4*bit(f,x|a)+8*bit(f,x|a|b),'x')
                   for i,j,x,a,b in faces(n))
def extension(base,continuation,domain):
    return ('lose_N' if continuation&(domain^base) else 'keep_N')+'_'+('lose_S' if base&~continuation else 'keep_S')
def joint(classes,n,domain=None):
    if len(classes)!=1<<n:raise ValueError('table size')
    return {y:primes(sum(1<<i for i,c in enumerate(classes) if c==y),n,domain) for y in sorted(set(classes))}
def enumerate_all():
    out=ROOT/'results';out.mkdir(exist_ok=True)
    stats={}
    for n in (2,3,4):
        h=Counter();r=Counter();orgs=Counter();cuts=Counter();essential=Counter()
        ext=Counter();swap=Counter();a=n//2
        path=out/f'laws_{n}.csv.gz'
        with path.open('wb') as raw,gzip.GzipFile(filename='',fileobj=raw,mode='wb',mtime=0) as g,io.TextIOWrapper(g,encoding='utf8',newline='') as fp:
            w=csv.writer(fp,lineterminator='\n')
            w.writerow(('id','truth','positive_cubes','necessary_clauses','directions','faces_hex','profiles','organizations','swap_equal','loss_vs_baseline'))
            for f in range(1<<(1<<n)):
                pos,neg=primes(f,n)
                dirs=''.join(direction(f,n,j) for j in range(n))
                h[dirs[0]]+=1
                essential[n-dirs.count('=')]+=1
                prof=[];org=[]
                for k in range(1,n):
                    rows=part(f,n,k)
                    o=org_class(rows,n-k)
                    prof.append(len(set(rows))); org.append(o)
                    r[k,prof[-1]]+=1;orgs[k,o]+=1
                cuts[tuple(prof)]+=1
                equal=''
                if n%2==0:
                    t=1<<a
                    equal=int(all(bit(f,x*t+y)==bit(f,y*t+x) for x,y in combinations(range(t),2)))
                    swap[equal]+=1
                b,c=part(f,n,1)
                e=extension(b,c,mask(n-1))
                if b==1<<((1<<(n-1))-1):ext[e]+=1
                w.writerow((f,state(f,1<<n)[::-1],' '.join(pos),' '.join(map(clause,neg)),dirs,contrasts(f,n),
                    ' '.join(map(str,prof)),' '.join(org),equal,e))
        stats[n]=dict(n=n,laws=sum(h.values()),context=dict(h),essential=dict(sorted(essential.items())),
            conjunction_extension=dict(ext),swap=dict(swap),cut_sequences={'/'.join(map(str,k)):v for k,v in sorted(cuts.items())},
            cuts={a:dict(profiles={k:v for (i,k),v in sorted(r.items()) if i==a},
                organizations={k:v for (i,k),v in sorted(orgs.items()) if i==a}) for a in range(1,n)},
            sha256=hashlib.sha256(path.read_bytes()).hexdigest())
    (out/'counts.json').write_text(json.dumps(stats,indent=2,sort_keys=True)+'\n',encoding='utf8',newline='\n')
    return stats
if __name__=='__main__':
    for n,t in enumerate_all().items():print(n,t['laws'],t['context'],t['cuts'][n//2],t['swap'])
