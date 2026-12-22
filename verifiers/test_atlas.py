"""Exact small model tests, including non-product domains and observer choices."""
from itertools import product,combinations
from math import comb
from unittest import TestCase,main
from atlas import primes,edges,parse,clause,verdict,part,org_class,contrasts,extension,mask,bit,joint,faces
from independent import profile_dist

class Laws(TestCase):
    def test_constants_and_empty(self):
        self.assertEqual(primes(0,2),([],['--']))
        self.assertEqual(primes(15,2),(['--'],[]))
        with self.assertRaises(ValueError):primes(5,2,0)
        self.assertFalse(verdict(0,12,15)['has_Y'])
        self.assertFalse(verdict(8,12,3)['has_A'])
    def test_primes(self):
        self.assertEqual(primes(14,2),(['-1','1-'],['00']))
        self.assertEqual(clause('00'),'11')
        self.assertEqual(primes(8,2),(['11'],['-0','0-']))
        self.assertEqual(set(primes(6,2)[0]),{'01','10'})
    def test_restricted_diagonal(self):
        self.assertEqual(edges(8,2,0,9),[])
        self.assertEqual(edges(8,2,1,9),[])
        self.assertEqual(set(primes(8,2,9)[0]),{'-1','1-'})
        self.assertEqual(set(primes(8,2,9)[1]),{'-0','0-'})
        # Equality of co-observed responses need not be transitive when histories admit different continuations.
        rows=[{0:0,1:0},{0:0},{0:0,1:1}]
        compatible=lambda a,b:all(a[z]==b[z] for z in a.keys()&b.keys())
        self.assertTrue(compatible(*rows[:2]) and compatible(*rows[1:]))
        self.assertFalse(compatible(rows[0],rows[2]))
    def test_cube_criterion_every_partial_domain(self):
        for d in range(1,16):
            for f in range(16):
                yes,no=primes(f,2,d)
                for x in range(4):
                    if not bit(d,x):continue
                    holds=lambda p:all(c=='-' or c==v for c,v in zip(p,format(x,'02b')))
                    self.assertEqual(any(map(holds,yes)),bool(bit(f,x)))
                    self.assertEqual(any(map(holds,no)),not bool(bit(f,x)))
    def test_context_controls(self):
        for word,delta in {'0011':0,'0111':-1,'0001':1,'0100':-1,'0110':-2}.items():
            f=parse(word)
            self.assertEqual(int(contrasts(f,2),16),f)
            self.assertEqual(edges(f,2,1)[1][1]-edges(f,2,1)[0][1],delta)
        self.assertEqual(extension(8,4,15),'lose_N_lose_S')
    def test_order_and_persistence(self):
        f=parse('00001111') # first bit alone persists to the read
        self.assertEqual([len(set(part(f,3,a))) for a in [1,2]],[2,2])
        self.assertEqual(org_class(part(f,3,1),2),'left')
        self.assertNotEqual(bit(f,4),bit(f,1))
        self.assertEqual(len(faces(4)),24)
    def test_exact_profiles_multiclass(self):
        for m,c,q in ((2,2,3),(4,2,2),(4,4,2)):
            self.assertEqual(sum(profile_dist(m,q**c).values()),q**(m*c))
        full=[(2,7),(2,8)]
        self.assertEqual(len(set(full)),2)
        self.assertEqual(len({tuple(d!=2 for d in r) for r in full}),1)
        self.assertEqual(joint((2,7,2,8),2)[8][0],['11'])
    def test_fixed_necessary_and_sufficient_counts(self):
        for n in (2,3):
            m=1<<n
            for cond in range(1,2**m-1):
                p=cond.bit_count()
                outcomes=[verdict(f,cond,mask(n)) for f in range(2**m)]
                self.assertEqual(sum(t['S'] for t in outcomes),2**(m-p))
                self.assertEqual(sum(t['N'] for t in outcomes),2**p)
                self.assertEqual(sum(t['S'] and t['N'] for t in outcomes),1)
    def test_prime_frequency(self):
        for n in (2,3):
            for k in range(n+1):
                count=sum(sum(len(t.replace('-',''))==k for t in primes(f,n)[0]) for f in range(1<<(1<<n)))
                width=2**(n-k)
                expected=comb(n,k)*2**k*(2**width-1)**k*2**((1<<n)-(k+1)*width)
                self.assertEqual(count,expected)
    def test_common_suffix_product(self):
        # Runs agree locally and hold their bit through the same terminal segment.
        cases=[(4,7,2,5,9)]*4
        for f in range(16):
            outputs=[(s[-1],7 if bit(f,t) else s[-3]) for t,s in enumerate(cases)]
            self.assertEqual(len(set(outputs))==1,f in [0,15])
            self.assertEqual(all(x==(9,2) for x in outputs),f==0)
            for x1,x2 in combinations(range(2),2):
                suffixes=[c for c in range(2) if outputs[2*x1+c]!=outputs[2*x2+c]]
                self.assertEqual(bool(suffixes),len(set(part(f,2,1)))==2)
if __name__=='__main__':main()
