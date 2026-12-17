import sys, importlib.util
spec=importlib.util.spec_from_file_location('sm', sys.argv[1]); sm=importlib.util.module_from_spec(spec); sys.argv=[sys.argv[0]]; spec.loader.exec_module(sm)
for n,rid,mm,cur in [(1,'10000040092',289,5.95),(2,'10000095064',142,16.894),(3,'10400085076',111,1.002),(5,'10000026045',44,4.009),(6,'10400077060',18,12.239),(7,'10400095078',10,28.269),(8,'10600040092',303,6.772),(10,'10000073041',96,7.509)]:
    best=None
    for i in range(0,40001):
        m=i*0.001; v,num,how=sm.signed_at(rid,m)
        if v is None: continue
        d=abs(v-mm)
        if best is None or d<best[0]: best=(d,m,how)
    print(n,rid,'MM',mm,'sign measure',round(best[1],3),'(err',round(best[0],3),')',best[2],'| now',cur,'diff',round(cur-best[1],2))
