"""Independent set/tuple audit. Does not import atlas or its helpers."""
from collections import Counter
import csv,gzip,json,math,hashlib
from itertools import product,combinations
from pathlib import Path
D=Path(__file__).resolve().parent/'results'
def onto(m,k):
    return sum((-1)**j*math.comb(k,j)*(k-j)**m for j in range(k+1))
def profile_dist(m,c):
    return {k:math.comb(c,k)*onto(m,k) for k in range(1,min(m,c)+1)}
def audit(n):
    w=list(product((0,1),repeat=n))
    ar=len(w)
    cubes={}
    for pattern in product('01-',repeat=n):
        cubes[''.join(pattern)]=frozenset(i for i,t in enumerate(w) if all(u=='-' or int(u)==v for u,v in zip(pattern,t)))
    supers={p:[q for q in cubes if cubes[p]<cubes[q]] for p in cubes}
    def max_cubes(target):
        covered={p for p,s in cubes.items() if s<=target}
        return {p for p in covered if not any(t in covered for t in supers[p])}
    def shape(mat):
        ones={(a,b) for a,row in enumerate(mat) for b,v in enumerate(row) if v}
        allxy=set(product(range(len(mat)),range(len(mat[0]))))
        if not ones or ones==allxy:return 'constant'
        if len(set(y for x,y in ones))==len(mat[0]) and all(len(set(row))==1 for row in mat):return 'left'
        if all(len(set(col))==1 for col in zip(*mat)):return 'right'
        for name,s in [('and',ones),('or',allxy-ones)]:
            if len(s)==len({x for x,y in s})*len({y for x,y in s}):return name
        return 'other'
    pairs=[[(idx,w.index(row[:j]+(1,)+row[j+1:])) for idx,row in enumerate(w) if row[j]==0] for j in range(n)]
    squares=[]
    for i,j in combinations(range(n),2):
        for row in w:
            if row[i] or row[j]:continue
            squares.append([w.index(tuple(a if h==i else b if h==j else x for h,x in enumerate(row))) for a,b in product([0,1],repeat=2)])
    h=Counter();e=Counter();ext=Counter();swap=Counter()
    classes=[Counter() for _ in range(n-1)];profiles=[Counter() for _ in range(n-1)]
    profilepaths=Counter()
    file=D/f'laws_{n}.csv.gz'
    with gzip.open(file,'rt',encoding='utf8') as fp:
        rows=csv.DictReader(fp)
        for t in product((0,1),repeat=ar):
            # Enumerate independently, from the last input combination to the first.
            v=t[::-1];line=next(rows)
            assert int(line['id'])==int(''.join(map(str,t)),2)
            assert line['truth']==''.join(map(str,v))
            pos={i for i,b in enumerate(v) if b}
            assert set(line['positive_cubes'].split())==max_cubes(pos)
            assert set(line['necessary_clauses'].split())=={''.join({'0':'1','1':'0','-':'-'}[c] for c in p) for p in max_cubes(set(range(ar))-pos)}
            signs=[]
            for pp in pairs:
                ds={v[y]-v[x] for x,y in pp}-{0}
                signs.append('=' if not ds else '+' if ds=={1} else '-' if ds=={-1} else '*')
            assert ''.join(signs)==line['directions']
            h[signs[0]]+=1;e[n-signs.count('=')]+=1
            assert ''.join(format(sum(v[i]*k for i,k in zip(s,(1,2,4,8))),'x') for s in squares)==line['faces_hex']
            a,b=v[:ar//2],v[ar//2:]
            key=('lose_N' if any(y and not x for x,y in zip(a,b)) else 'keep_N')+('_lose_S' if any(x and not y for x,y in zip(a,b)) else '_keep_S')
            assert key==line['loss_vs_baseline']
            if a==(0,)*(len(a)-1)+(1,):ext[key]+=1
            ks=[]
            for cut in range(1,n):
                c=2**(n-cut)
                mat=[v[i:i+c] for i in range(0,ar,c)]
                # Greedily group indistinguishable histories using all tests as separators.
                groups=[list(range(len(mat)))]
                for col in zip(*mat):
                    groups=[[i for i in g if col[i]==y] for g in groups for y in (0,1) if any(col[i]==y for i in g)]
                k=len(groups)
                assert k==int(line['profiles'].split()[cut-1])
                o=shape(mat)
                assert o==line['organizations'].split()[cut-1]
                ks.append(str(k));profiles[cut-1][k]+=1;classes[cut-1][o]+=1
                if n==2*cut:
                    same=mat==list(zip(*mat));assert int(line['swap_equal'])==same
                    swap[int(same)]+=1
            profilepaths['/'.join(ks)]+=1
        assert next(rows,None) is None
    d=ar//2
    assert h=={'=':2**d,'+':3**d-2**d,'-':3**d-2**d,'*':4**d-2*3**d+2**d}
    u=2**(d-1)-1
    assert ext=={'keep_N_keep_S':1,'lose_N_keep_S':u,'keep_N_lose_S':1,'lose_N_lose_S':u}
    for i in range(n-1):
        m=2**(i+1);b=ar//m
        assert profiles[i]==profile_dist(m,2**b)
        x=2**m-2;y=2**b-2
        assert classes[i]==dict(constant=2,left=x,right=y,**{'and':x*y,'or':x*y,'other':2**ar-2-x-y-2*x*y})
    if n%2==0:
        l=2**(n//2)
        assert swap[1]==2**(l*(l+1)//2)
    for k in range(n+1):
        assert e[k]==math.comb(n,k)*sum((-1)**i*math.comb(k,i)*2**(2**(k-i)) for i in range(k+1))
    agg=dict(laws=sum(h.values()),n=n,context=h,conjunction_extension=ext,essential=e,cut_sequences=profilepaths,swap=swap,
             cuts={i+1:dict(profiles=p,organizations=o) for i,(p,o) in enumerate(zip(profiles,classes))},
             sha256=hashlib.sha256(file.read_bytes()).hexdigest())
    assert json.loads(json.dumps(agg))==json.loads((D/'counts.json').read_text())[str(n)]
    return dict(n=n,verified=sum(h.values()),status='PASS')
if __name__=='__main__':
    report=[audit(n) for n in (2,3,4)]
    print(report)
    (D/'independent.json').write_text(json.dumps(report,indent=2)+'\n',newline='\n')
