"""Step 3 of learning the match rule: fits the weights of the clues (TRUST in src/engine/matcher.ts) by logistic
regression on the tries from trust-data.ts, then scores the rule on tracks it did not learn from.
python3 scripts/trust-fit.py learn.jsonl [check.jsonl]   (no packages needed; about a minute)"""
import json, math, random, sys

TH, KEEP, FREE = 3, -2, 16  # MATCH.trustMin, MATCH.trustKeep, SCAN_SECONDS in store.tsx
load = lambda p: [json.loads(l) for l in open(p)]
right = lambda r, m: r["side"] == "in" and m["lead"] == r["own"]
trust = lambda w, m: sum(a * b for a, b in zip(w, m["clues"])) if m.get("clues") else -99


def fit(rows, l2=1.0, steps=12):
    data = [(m["clues"], right(r, m)) for r in rows for m in r["tr"] if m.get("clues")]
    d = len(data[0][0])
    w = [0.0] * d
    for _ in range(steps):  # Newton steps
        H = [[l2 if a == b else 0.0 for b in range(d)] for a in range(d)]
        g = [-l2 * v for v in w]
        for x, y in data:
            p = 1 / (1 + math.exp(-max(-30, min(30, sum(a * b for a, b in zip(w, x))))))
            e, s = y - p, p * (1 - p) + 1e-9
            for a in range(d):
                g[a] += e * x[a]
                sa, Ha = s * x[a], H[a]
                for b in range(a, d):
                    Ha[b] += sa * x[b]
        A = [[H[min(a, b)][max(a, b)] for b in range(d)] + [g[a]] for a in range(d)]
        for a in range(d):
            p = max(range(a, d), key=lambda r: abs(A[r][a]))
            A[a], A[p] = A[p], A[a]
            for r in range(d):
                if r != a:
                    k = A[r][a] / A[a][a]
                    A[r] = [v - k * u for v, u in zip(A[r], A[a])]
        w = [v + A[a][d] / A[a][a] for a, v in enumerate(w)]
    return w


def check(rows, weights):
    """weights(row) gives the weights to use for a row. Counts per condition: found, wrong, false."""
    T, listened = {}, []
    for r in rows:
        t = T.setdefault(("intro " if r["dir"].endswith("i") else "") + r["cond"], [0, 0, 0, 0, 0])
        got, z, end = None, -99, 24
        for m in r["tr"]:
            if m["t"] > FREE and z < KEEP:
                end = m["t"] - 2
                break
            z = trust(weights(r), m)
            if z >= TH:
                got = m["lead"]
                break
        if got is None:
            listened.append(end)
        t[0 if r["side"] == "in" else 3] += 1
        if got is not None:
            t[1 if right(r, {"lead": got}) else 2 if r["side"] == "in" else 4] += 1
    for k, t in T.items():
        print(f"  {k:16} found {t[1]}/{t[0]}, wrong {t[2]}, false {t[4]}/{t[3]}")
    s = [sum(t[i] for t in T.values()) for i in range(5)]
    print(f"  all: found {s[1]}/{s[0]}, wrong {s[2]}, false {s[4]}/{s[3]}; no-match scans listen {sum(listened) / max(1, len(listened)):.1f} s")


if __name__ == "__main__":
    rows = load(sys.argv[1])
    ids = sorted({r["own"] for r in rows})
    random.Random(1).shuffle(ids)
    fold = {d: i % 5 for i, d in enumerate(ids)}
    ws = [fit([r for r in rows if fold[r["own"]] != k]) for k in range(5)]
    print("on tracks it did not learn from (5 parts):")
    check(rows, lambda r: ws[fold[r["own"]]])
    w = fit(rows)
    print("TRUST = [" + ", ".join(f"{v:.2f}" for v in w) + "]")
    if len(sys.argv) > 2:
        print("on the second file:")
        check(load(sys.argv[2]), lambda r: w)
