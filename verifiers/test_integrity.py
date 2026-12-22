from unittest import TestCase,main
from itertools import combinations,product
from integrity import check, minimum_codes

class Integrity(TestCase):
    def test_paper(self):
        y = {(0,0):2,(0,1):7,(1,0):2,(1,1):8}
        b = {k:int(d!=2) for k,d in y.items()}
        for view,goal,k,rel in [(y,2,2,'FAIL'),(b,0,1,'PASS')]:
            self.assertEqual(minimum_codes(view,view)[0],k)
            t=check({key:{goal} for key in view},view,[(0,1,v) for v in range(2)])
            self.assertEqual((t['correct'],t['protected']),('FAIL',rel))
    def test_incomplete_and_counterexample(self):
        d={(0,0):{2},(1,0):{2},(1,1):{2},(0,1):{2}}
        pairs=[(0,1,0),(0,1,1)]
        t=check(d,{(0,0):2},pairs)
        self.assertEqual((t['correct'],t['protected']),('INCOMPLETE','INCOMPLETE'))
        t=check(d,{(0,0):2,(1,0):7},pairs)
        self.assertEqual((t['correct'],t['protected']),('FAIL','FAIL'))
        self.assertEqual(t['separated'],[(0,1,0)])
        self.assertRaises(ValueError,minimum_codes,d,{(0,0):2})
    def test_vacuity_and_policy(self):
        self.assertEqual(check({}, {},[])['correct'],'UNAVAILABLE')
        d={(0,0):{1,2},(1,0):{1,2}}
        v={(0,0):1,(1,0):2}
        self.assertEqual(check(d,v,[])['protected'],'UNAVAILABLE')
        t=check(d,v,[(0,1,0)],lambda h,k,v,x,y:y==x+1)
        self.assertEqual((t['correct'],t['protected']),('PASS','PASS'))
        self.assertRaises(ValueError,check,d,v,[(0,1,1)])
        self.assertRaises(ValueError,check,{(0,0):set()},{},[])
    def test_partial_by_all_completions(self):
        # Exhaust all 3 x 2 partial Boolean matrices with at least one cell per row.
        keys=list(product(range(3),range(2)))
        for cells in product((0,1,None),repeat=6):
            observed={k:y for k,y in zip(keys,cells) if y is not None}
            if len({h for h,v in observed})<3:continue
            absent=[k for k in keys if k not in observed]
            best=3
            for values in product((0,1),repeat=len(absent)):
                full={**observed,**dict(zip(absent,values))}
                best=min(best,len({(full[h,0],full[h,1]) for h in range(3)}))
            k,code=minimum_codes(observed,observed)
            self.assertEqual(k,best)
            for h,g in combinations(range(3),2):
                if code[h]==code[g]:
                    self.assertTrue(all(observed[h,v]==observed[g,v] for v in range(2)
                                    if (h,v) in observed and (g,v) in observed))
if __name__=='__main__':main()
