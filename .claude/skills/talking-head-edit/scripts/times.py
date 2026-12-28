import sys; sys.argv=["x","n"]
import render as r,caps,json
em=[(round(r.newt(q[2]),3),q[0]) for L,a,b in r.CA for row in L for q in row if q[1]]
json.dump(dict(beats=r.BEATS,em=em),open("times.json","w"),ensure_ascii=False); print(r.BEATS); print(em)
