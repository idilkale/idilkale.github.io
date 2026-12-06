"""Deterministic alpha masks for portfolio previews; never repaint source pixels.
Coordinates are authored against an 800px-wide inspection of each source.
Run from the repository root: python3 tools/cutouts/build.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import json
import sys

OUT=Path('img/cutouts');OUT.mkdir(exist_ok=True)
selected=set(sys.argv[1:])
records=[]
manifest=Path("tools/cutouts/manifest.json")
if selected and manifest.exists():
 records=[r for r in json.loads(manifest.read_text()) if r["name"] not in selected]

def build(name,source,polygons=(),rectangles=(),rounded=(),ellipses=(),holes=(),native=False,mode=None):
 if selected and name not in selected:return
 im=Image.open(source).convert('RGBA');w,h=im.size
 scale=w/800; ss=2
 mask=Image.new('L',(w*ss,h*ss));d=ImageDraw.Draw(mask)
 def pts(seq):return [(round(x*scale*ss),round(y*scale*ss)) for x,y in seq]
 def box(seq):return tuple(round(x*scale*ss) for x in seq)
 for poly in polygons:d.polygon(pts(poly),fill=255)
 for r in rectangles:d.rectangle(box(r),fill=255)
 for r,radius in rounded:d.rounded_rectangle(box(r),radius=radius*scale*ss,fill=255)
 for r in ellipses:d.ellipse(box(r),fill=255)
 for poly in holes:d.polygon(pts(poly),fill=0)
 mask=mask.resize((w,h),Image.Resampling.LANCZOS)
 if native:mask=im.getchannel('A')
 if mode=='black':
  a=np.asarray(im);v=a[:,:,:3].max(axis=2)
  mask=Image.fromarray(np.where(v>16,255,0).astype('uint8')).filter(ImageFilter.GaussianBlur(.4))
 if mode=='sky':
  a=np.asarray(im);sky=(a[:,:,:3].min(axis=2)>183)
  start=round(h*.25)
  horizon=start+np.argmax(~sky[start:],axis=0)
  # No sky removal below the skyline; keep the photographic subject intact.
  horizon=np.minimum(horizon,round(h*.49))
  alpha=(np.arange(h)[:,None]>=horizon[None,:]).astype('uint8')*255
  mask=Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(.45))
 if name=='vr-hover':
  rgb=np.asarray(im)[:,:,:3].astype(float)
  pink=(rgb[:,:,0]>30)&(rgb[:,:,0]>rgb[:,:,1]*1.15)&(rgb[:,:,2]>rgb[:,:,1]*1.03)
  alpha=np.array(mask);alpha[pink]=0;mask=Image.fromarray(alpha)
 mask=Image.fromarray(np.minimum(np.asarray(mask),np.asarray(im.getchannel('A'))))
 im.putalpha(mask)
 bbox=mask.getbbox();assert bbox
 crop=im.crop(bbox)
 # A transparent safety margin prevents edge clipping in both card states.
 pad=24;output=Image.new('RGBA',(crop.width+pad*2,crop.height+pad*2))
 output.paste(crop,(pad,pad))
 path=OUT/(name+'.png');output.save(path,optimize=True)
 # Verify transparency and prove every retained RGB pixel equals its source.
 src=np.asarray(Image.open(source).convert('RGBA'))[bbox[1]:bbox[3],bbox[0]:bbox[2],:3]
 actual=np.asarray(output)[pad:pad+crop.height,pad:pad+crop.width]
 visible=actual[:,:,3]>0
 assert np.array_equal(src[visible],actual[:,:,:3][visible]),name
 assert np.asarray(output)[:,:,3].min()==0,name
 records.append(dict(name=name,source=source,output=str(path),size=output.size,bbox=bbox,transparent_fraction=round(float((np.asarray(output)[:,:,3]==0).mean()),3),rgb_preserved=True))

build('armoni-main','img/armoni__idilkale-stationary-package-1600.webp',
 rounded=[((67,63,514,114),10)],
 rectangles=[(86,156,227,355),(242,146,390,355),(403,146,550,355),(568,146,715,355),(86,385,239,461),(275,385,428,461),(467,377,523,413),(467,424,523,461),(560,376,719,478)])
build('armoni-hover','img/armoni__idilkale-item-main-3-1600.webp',polygons=[
 [(191,112),(429,86),(519,126),(518,169),(487,186),(484,356),(270,392),(198,330)],
 [(483,185),(489,173),(510,163),(540,156),(572,153),(610,154),(645,160),(666,168),(678,178),(681,194),(697,194),(712,198),(726,207),(739,224),(746,245),(751,271),(751,297),(745,323),(736,345),(720,361),(698,371),(674,374),(672,401),(665,414),(649,425),(625,433),(596,438),(558,437),(528,431),(505,423),(489,413),(482,398)]
 ],holes=[[(680,216),(695,215),(709,221),(721,233),(728,253),(731,276),(729,300),(723,322),(713,339),(700,350),(675,357)]])
build('signature-main','img/signature__picture-1536.webp',polygons=[
 [(9,66),(304,45),(321,352),(28,375)],[(315,44),(531,31),(553,359),(333,375)],[(542,31),(789,14),(800,362),(565,379)],
 [(29,387),(267,369),(276,515),(37,532)],[(279,391),(517,374),(524,497),(286,515)],[(529,394),(784,375),(793,509),(538,527)]])
build('signature-hover','img/signature__tickets-payment-1440.webp',rounded=[((63,192,497,365),12),((63,379,497,690),12),((63,705,497,789),12),((516,192,737,486),18)])
build('rts-main','img/rts__prototypes-1536.webp',polygons=[
 [(82,3),(294,6),(251,318),(35,307)],[(307,5),(534,7),(497,322),(267,310)],[(550,8),(798,10),(765,328),(513,314)],
 [(33,318),(250,331),(223,533),(0,533)],[(264,320),(494,333),(468,533),(237,533)],[(509,324),(763,340),(742,533),(486,533)]])
build('rts-hover','img/rts__sitemap-canvas-1308.webp',native=True)
build('unisphere-main','img/unisphere__va325_figma_mockup_newnew-1600.webp',rounded=[
 ((27,15,108,189),4),((121,15,202,189),4),((215,15,296,189),4),((305,6,488,381),27),
 ((499,15,579,189),4),((593,15,673,189),4),((686,15,767,189),4),
 ((27,197,108,373),3),((121,197,202,373),3),((215,197,296,373),3),((499,197,579,373),3),((593,197,673,373),3),((686,197,767,373),3)])
build('unisphere-hover','img/unisphere__va325-1600.webp',native=True)
# The lab's foreground equipment and virtual furniture, without the editor sky/walls.
build('vr-main','img/vr_lab__lab1-1600.webp',polygons=[
 [(141,185),(273,181),(272,191),(333,188),(334,181),(414,181),(415,208),(422,211),(425,239),(418,240),(416,300),(367,300),(364,244),(306,244),(300,299),(261,299),(255,244),(193,244),(173,302),(138,300),(126,246),(112,244),(111,240),(136,218)],
 [(160,27),(350,27),(356,148),(196,151)],[(227,151),(272,151),(268,177),(237,179)],[(305,151),(336,150),(333,178),(309,177)]])
build('vr-hover','img/vr_lab__lab2-1600.webp',polygons=[
 [(195,246),(255,219),(266,219),(269,246),(287,245),(307,264),(306,285),(301,302),(287,318),(273,325),(274,333),(265,334),(264,326),(216,329),(215,338),(212,338),(210,327),(201,324)],
 [(225,248),(238,245),(260,251),(275,267),(282,261),(300,257),(305,261),(297,275),(280,284),(299,283),(313,287),(320,292),(303,301),(281,307),(304,309),(311,322),(302,331),(293,339),(290,358),(280,365),(263,365),(252,359),(250,340),(229,337),(216,331),(215,323),(230,315),(249,313),(236,302),(236,295),(262,300),(258,281),(246,266)],
 [(345,333),(353,300),(416,300),(416,294),(428,294),(430,301),(466,300),(482,336),(479,409),(347,409)],
 [(490,252),(508,248),(507,219),(522,217),(535,220),(539,249),(557,249),(554,271),(545,284),(502,280),(499,291),(496,291),(496,280),(490,275)],
 [(505,309),(511,290),(530,277),(560,280),(575,248),(589,247),(600,252),(592,300),(589,347),(583,350),(580,359),(577,358),(576,348),(513,337),(511,349),(506,347)],
 [(552,161),(607,161),(602,197),(584,197),(585,246),(580,247),(579,198),(577,198),(567,250),(563,252),(572,197),(550,195)]])
build('digital-sun-main','img/digital-sun__new_coverphoto-1600.webp',mode='black')
build('digital-sun-hover','img/digital-sun__new_coverphoto2-1600.webp',native=True)
build('catastrophe-main','img/catastrophe__29-1600.webp',mode='sky')
# A detail from the second artwork: the floating blue raft and its contents.
build('catastrophe-hover','img/catastrophe__17-1600.webp',polygons=[[(325,321),(333,307),(352,302),(363,294),(382,292),(399,298),(415,300),(433,313),(448,328),(455,343),(471,349),(481,366),(495,381),(499,400),(489,419),(470,432),(471,439),(455,451),(441,458),(430,450),(416,453),(404,442),(399,430),(385,417),(374,401),(366,382),(350,365),(338,353),(328,340)]])
# The screen itself, not the gallery wall surrounding it.
build('ocean-main','img/the_ocean__ocean_new-1024.webp',rectangles=[(147,187,663,499)])
build('ocean-hover','img/the_ocean__theocean_photo-1600.webp',mode='black')
Path('tools/cutouts/manifest.json').write_text(json.dumps(records,indent=2)+'\n')
print(json.dumps(records,indent=2))
