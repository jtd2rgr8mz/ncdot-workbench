import glob,json,geojson,warnings,pyogrio
from shapely.geometry import shape
for f in sorted(glob.glob('../samples/*.geojson')):
    o=geojson.load(open(f)); assert o.is_valid,o.errors()
    layers=pyogrio.list_layers(f); g=pyogrio.read_dataframe(f)
    assert len(g)==len(o['features']); assert str(g.crs) in('EPSG:4326','OGC:CRS84'),g.crs
    assert all(x is None or x.is_valid for x in g.geometry); print(f.split('/')[-1],'valid; GDAL',len(g),'features',len(g.columns)-1,'fields',g.crs,[*map(tuple,layers)])
