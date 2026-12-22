"""Finite, deterministic, fixed-cut checks. Tables use hashable (history, continuation) keys.
The caller supplies locally correct histories, their references, and admissibility independently.
A missing key is an unobserved cell. Encode an observed timeout as an ordinary value.
"""
from itertools import combinations

def check(reference, observed, pairs, relation=lambda h,k,v,x,y: x == y):
    """Sets of allowed responses, partial observations, and (h,k,v) authorised tests.
    Supply only pairs with equal required local views. This routine checks future reads.
    """
    if any(not values for values in reference.values()):
        raise ValueError('inconsistent reference')
    if not observed.keys() <= reference.keys():
        raise ValueError('inadmissible observation')
    violations = [key for key, value in observed.items() if value not in reference[key]]
    missing = [key for key in reference if key not in observed]
    pairs = list(dict.fromkeys(pairs))
    missing_pairs, separated = [], []
    for h,k,v in pairs:
        left, right = (h,v), (k,v)
        if h == k or left not in reference or right not in reference:
            raise ValueError('need distinct histories with an admissible common continuation')
        if left not in observed or right not in observed:
            missing_pairs.append((h,k,v))
        elif not relation(h,k,v,observed[left],observed[right]):
            separated.append((h,k,v))
    def outcome(domain, counterexamples, absent):
        if not domain: return 'UNAVAILABLE'
        if counterexamples: return 'FAIL'
        if absent: return 'INCOMPLETE'
        return 'PASS'
    return dict(correct=outcome(reference,violations,missing),
                protected=outcome(pairs,separated,missing_pairs),
                violations=violations, missing=missing, separated=separated,
                missing_pairs=missing_pairs)

def minimum_codes(domain, observations):
    """Exact at a single cut. Each history has at least one admissible suffix.
    Missing admissible observations are rejected. Inadmissible entries impose no constraint.
    """
    domain = set(domain)
    if not domain or domain != set(observations):
        raise ValueError('require full coverage of the declared nonempty domain')
    rows = {}
    for (h,v),y in observations.items():
        rows.setdefault(h,{})[v] = y
    edges = {h:set() for h in rows}
    for h,k in combinations(rows,2):
        if any(rows[h][v] != rows[k][v] for v in rows[h].keys() & rows[k].keys()):
            edges[h].add(k)
            edges[k].add(h)
    order = sorted(rows,key=lambda h: -len(edges[h]))
    codes = {}
    def assign(index, limit):
        if index == len(order): return True
        h = order[index]
        blocked = {codes[k] for k in edges[h] if k in codes}
        for c in range(min(limit, len(set(codes.values())) + 1)):
            if c in blocked: continue
            codes[h] = c
            if assign(index+1,limit): return True
            del codes[h]
        return False
    for limit in range(1,len(rows)+1):
        if assign(0,limit): return limit,codes
    raise AssertionError('distinct codes always suffice')

if __name__ == '__main__':
    digit = {(0,0):2, (0,1):7, (1,0):2, (1,1):8}
    for view in (digit, {k:int(d!=2) for k,d in digit.items()}):
        target = 2 if view is digit else 0
        result = check({k:{target} for k in view},view,[(0,1,v) for v in range(2)])
        print('digit' if view is digit else 'error', minimum_codes(view,view)[0], result)
