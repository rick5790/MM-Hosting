import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
src=Image.open(sys.argv[1]).convert('RGBA')
out=sys.argv[2]
INK=(95,76,61)
a=src.getchannel('A').point(lambda v:255 if v>60 else 0)
# 轮廓内填实：从外面灌水，没灌到的都算身体
bg=Image.new('L',(a.width+2,a.height+2),0); bg.paste(a,(1,1))
ImageDraw.floodfill(bg,(0,0),128)
solid=bg.point(lambda v:0 if v==128 else 255).crop((1,1,a.width+1,a.height+1))
# 线稿：原图里深棕色的笔画（外轮廓、眼睛、嘴、手脚），加粗一点；身体只铺一层很淡的底色，脸不再是一团黑
r,g,b,al=src.split()
stroke=ImageChops.multiply(ImageChops.multiply(Image.eval(r,lambda v:255 if v<175 else 0),Image.eval(g,lambda v:255 if v<110 else 0)),Image.eval(al,lambda v:255 if v>60 else 0))
# 饼干面上的小孔缩小后只是噪点：身体内部除了眼睛和嘴那一块，笔画都去掉
inner=solid.filter(ImageFilter.MinFilter(61))
keep=Image.new('L',src.size,0); keep.paste(255,(490,500,690,605))
stroke=ImageChops.subtract(stroke,ImageChops.subtract(inner,keep))
stroke=stroke.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(1.5))
# 厨师帽不铺底色（原图里帽子是蓝的）：帽子留白、身体有底色，帽子的轮廓才分得出来
blue=ImageChops.subtract(b,r).point(lambda v:255 if v>25 else 0).filter(ImageFilter.MaxFilter(9))
hat=Image.new('L',src.size,0); hat.paste(blue.crop((300,200,560,420)),(300,200))
tint=ImageChops.subtract(solid,hat).point(lambda v:int(v*0.22))
mask=ImageChops.lighter(stroke,tint)
box=solid.getbbox(); mk=mask.crop(box); sk=solid.crop(box)

def book_open(S):
    im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im)
    w=int(S*.045)
    # 两页
    L=[(S*.06,S*.66),(S*.5,S*.74),(S*.5,S*.95),(S*.06,S*.87)]
    R=[(S*.94,S*.66),(S*.5,S*.74),(S*.5,S*.95),(S*.94,S*.87)]
    for P in (L,R):
        d.line(P+[P[0]],fill=255,width=w,joint='curve')
    return im
def book_closed(S):
    im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im)
    w=int(S*.045)
    d.rounded_rectangle((S*.12,S*.06,S*.88,S*.94),radius=S*.08,outline=255,width=w)
    d.line((S*.26,S*.06,S*.26,S*.94),fill=255,width=w)
    return im
def icon(kind,S=512):
    if kind=='open':
        base=book_open(S); h=int(S*.72); cx,cy=S*.5,S*.40
    else:
        base=book_closed(S); h=int(S*.66); cx,cy=S*.585,S*.5
    m=mk.resize((int(mk.width*h/mk.height),h),Image.LANCZOS)
    x,y=int(cx-m.width/2),int(cy-m.height/2)
    body=sk.resize(m.size,Image.LANCZOS)
    halo=Image.new('L',(S,S),0); halo.paste(body,(x,y))
    base=ImageChops.subtract(base,halo)
    layer=Image.new('L',(S,S),0); layer.paste(m,(x,y))
    base=ImageChops.lighter(base,layer)
    rgba=Image.new('RGBA',(S,S),INK+(0,)); rgba.putalpha(base)
    return rgba
A=icon('open'); B=icon('closed')
A.save(out+'/tasting-icon-open.png'); B.save(out+'/tasting-icon-cover.png'); B.resize((144,144),Image.LANCZOS).save(out+'/tasting-book-icon.png',optimize=True)
# 预览：大图 + 按钮里的实际大小
sheet=Image.new('RGB',(1000,620),(255,249,243)); d=ImageDraw.Draw(sheet)
try: f=ImageFont.truetype('/System/Library/Fonts/Hiragino Sans GB.ttc',30); fs=ImageFont.truetype('/System/Library/Fonts/Hiragino Sans GB.ttc',24)
except: f=fs=ImageFont.load_default()
for i,(name,im) in enumerate((('A  小人站在翻开的书上',A),('B  小人印在书的封面上',B))):
    ox=40+i*490
    d.text((ox,24),name,fill=(45,31,15),font=f)
    big=im.resize((300,300),Image.LANCZOS); sheet.paste(big,(ox+60,80),big)
    # 按钮样子
    d.rounded_rectangle((ox,430,ox+430,520),radius=28,fill=(255,255,255),outline=(222,212,206),width=2)
    sm=im.resize((56,56),Image.LANCZOS); sheet.paste(sm,(ox+24,447),sm)
    d.text((ox+96,460),'品鉴手册',fill=(95,76,61),font=fs)
    d.text((ox+320,460),'8 / 35  >',fill=(154,125,101),font=fs)
    tiny=im.resize((28,28),Image.LANCZOS); sheet.paste(tiny,(ox+24,560),tiny); d.text((ox+70,556),'实际 28px',fill=(154,125,101),font=fs)
sheet.save(out+'/tasting-icon-preview.png')
