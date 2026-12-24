import sys; from glyphs import *; from PIL import Image, ImageDraw
im=Image.open(sys.argv[1]).convert('RGB'); d=ImageDraw.Draw(im)
for g in NOTSAG.values():
    for c in g: d.line([tuple(p) for p in smooth(c)]+[tuple(smooth(c)[0])],fill=(255,0,60),width=2)
b=Image.new('RGB',(1830,480),'white'); d=ImageDraw.Draw(b)
for g in N2K.values():
    for c in g: d.polygon([tuple(p) for p in smooth(c)],fill=(40,60,120))
o=Image.new('RGB',(1830,1095)); o.paste(im,(0,0)); o.paste(b,(0,615)); o.save(sys.argv[2])
