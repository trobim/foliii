"""Dessine les sept obus de Popcorn Cannon. Lancer depuis la racine du dépôt : python3 tools/cannon/obus.py"""
import os
from PIL import Image, ImageDraw
import numpy as np
S=8; w,h=64,44   # pixel grid per shell
OUT=(34,24,38)
def shade(mask,base,cx=None,axis='y',ball=None):
    """steel shading across the body"""
    a=np.zeros((h*S,w*S,4),'uint8'); m=np.asarray(mask)>0
    yy,xx=np.mgrid[0:h*S,0:w*S]
    ys=np.where(m.any(1))[0]; 
    if ball: 
        x0,y0,r=ball; t=np.hypot(xx-(x0-r*.4),yy-(y0-r*.45))/(1.55*r)
    else:
        top=np.where(m.any(0),m.argmax(0),0); bot=np.where(m.any(0),h*S-m[::-1].argmax(0),1)
        t=np.abs((yy-top)/np.maximum(bot-top,1)-.25)/.75
    lv=np.digitize(t,[.1,.32,.6,.82])
    b=np.array(base,float); cols=[b+(255-b)*.72,b+(255-b)*.25,b,b*.68,b*.42]
    for i,c in enumerate(cols): a[lv==i,:3]=np.clip(c,0,255)
    a[...,3]=np.where(m,255,0); return Image.fromarray(a)
def new(): return Image.new('RGBA',(w*S,h*S))
def M(f):
    m=Image.new('L',(w*S,h*S)); f(ImageDraw.Draw(m)); return m
P=lambda pts:[(x*S,y*S) for x,y in pts]
def body(im,f,base,**k): 
    s=shade(M(f),base,**k); im.alpha_composite(s)
def flat(im,f,c): 
    s=Image.new('RGBA',im.size,c+(0,)); s.putalpha(M(f)); im.alpha_composite(s)
def finish(im):
    a=np.asarray(im); o=np.zeros((h,w,4),'uint8')
    c=a.reshape(h,S,w,S,4)
    al=c[...,3].mean((1,3))>127
    mid=a[S//2::S,S//2::S]
    o[al,:3]=mid[al,:3]; o[al,3]=255
    e=np.zeros_like(al)
    for dy,dx in((0,1),(1,0),(0,-1),(-1,0)): e|=np.roll(al,(dy,dx),(0,1))
    e&=~al; o[e]=OUT+(255,); return Image.fromarray(o)
G=(70,150,70);BR=(214,160,70);ST=(150,160,175)
def dots(im,pts,c=(235,210,150),r=.8):
    for x,y in pts: flat(im,lambda d:d.ellipse(P([(x-r,y-r),(x+r,y+r)]),fill=255),c)
def ball(im,x,y,r,c): body(im,lambda d:d.ellipse(P([(x-r,y-r),(x+r,y+r)]),fill=255),c,ball=(x*S,y*S,r*S))
def s1():
    im=new();ball(im,32,22,15,(98,44,82))
    flat(im,lambda d:d.arc(P([(24,6),(48,38)]),100,262,fill=255,width=S),(50,22,46)); dots(im,[(37,13),(33.5,18),(33.5,26),(37,31)],(190,130,170)); return im
def fins(im,x,l,c,y=22,s=9):
    body(im,lambda d:(d.polygon(P([(x+l,y-2),(x+l,y-s),(x+2,y-s-3),(x,y-2)]),fill=255),d.polygon(P([(x+l,y+2),(x+l,y+s),(x+2,y+s+3),(x,y+2)]),fill=255)),c)
def s2():
    im=new();fins(im,9,10,G,s=7);body(im,lambda d:d.rectangle(P([(9,19),(20,25)]),fill=255),ST)
    body(im,lambda d:(d.ellipse(P([(16,9),(50,35)]),fill=255),d.polygon(P([(36,10),(56,22),(36,34)]),fill=255)),(108,58,140))
    body(im,lambda d:d.rectangle(P([(22,10.5),(25,33.5)]),fill=255),G);body(im,lambda d:d.polygon(P([(50,18.6),(57,22),(50,25.4)]),fill=255),ST);return im
def s3():
    im=new();fins(im,6,9,G,s=8);body(im,lambda d:d.rounded_rectangle(P([(12,11),(28,33)]),16,fill=255),(232,120,40))
    cone=lambda d:d.polygon(P([(28,10),(59,22),(28,34)]),fill=255); body(im,cone,(232,120,40))
    m=M(cone);k=M(lambda d:[d.line(P([(x,36),(x+7,8)]),fill=255,width=int(2.2*S)) for x in (28,35,42,49)])
    s=shade(m,(170,176,190));s.putalpha(Image.fromarray(np.minimum(np.asarray(m),np.asarray(k))));im.alpha_composite(s)
    body(im,lambda d:d.polygon(P([(52,19.2),(60,22),(52,24.8)]),fill=255),ST)
    body(im,lambda d:d.rectangle(P([(25,10),(28,34)]),fill=255),BR);dots(im,[(17,16),(17,28)]);return im
def s4():
    im=new();fins(im,4,9,G,s=7)
    podc=lambda d:(d.ellipse(P([(9,11),(61,33)]),fill=255));body(im,podc,(60,128,62))
    flat(im,lambda d:d.ellipse(P([(17,15),(55,29)]),fill=255),(24,44,30))
    for i in range(5): ball(im,21.5+i*7.2,22,3.4,(120,190,90))
    for x in (13,56): body(im,lambda d:d.rectangle(P([(x-1,14.5),(x+1.4,29.5)]),fill=255),BR)
    return im
def s5():
    im=new();fins(im,9,12,G,s=8);body(im,lambda d:d.polygon(P([(10,19),(3,22),(10,25)]),fill=255),(255,150,40))
    body(im,lambda d:d.rectangle(P([(10,18),(13,26)]),fill=255),BR)
    f=lambda d:(d.rectangle(P([(13,17),(48,27)]),fill=255),d.ellipse(P([(39,17),(60,27)]),fill=255))
    body(im,f,(232,236,225));m=np.asarray(M(f))
    for x0,x1,c in((13,20,(80,160,80)),(20,27,(130,190,110)),(27,34,(185,215,160))):
        k=np.zeros_like(m);k[:,x0*S:x1*S]=m[:,x0*S:x1*S];s=shade(Image.fromarray(m),c);s.putalpha(Image.fromarray(k));im.alpha_composite(s)
    body(im,lambda d:d.rectangle(P([(44,17),(46,27)]),fill=255),BR);return im
def s6():
    im=new();body(im,lambda d:d.rectangle(P([(30,3),(35,10)]),fill=255),ST)
    f=lambda d:d.ellipse(P([(14,8),(51,38)]),fill=255);body(im,f,(196,98,44),ball=(32*S,23*S,18*S))
    for r in (5,12): flat(im,lambda d:d.arc(P([(32.5-r,8),(32.5+r,38)]),0,360,fill=255,width=S),(110,46,26))
    body(im,lambda d:d.rounded_rectangle(P([(27,8),(38,11.5)]),8,fill=255),G);dots(im,[(32.5,16),(32.5,31),(24,23),(41,23)]);return im
def s7():
    im=new();fins(im,6,8,G,s=6,y=25)
    f=lambda d:d.polygon(P([(10,20),(24,15),(40,14),(52,18),(58,25),(46,27),(34,27),(22,29),(10,30)]),fill=255)
    body(im,f,(206,40,44));body(im,lambda d:d.rectangle(P([(16,17),(19,30)]),fill=255),BR)
    flat(im,lambda d:d.line(P([(31,15),(28,6)]),fill=255,width=S),ST);ball(im,28,6,1.6,(255,90,80))
    ball(im,53,22.5,4,(255,70,60));flat(im,lambda d:d.ellipse(P([(52,20.5),(54,22.5)]),fill=255),(255,235,220));return im
O='apps/cannon/src/images/obus/';os.makedirs(O,exist_ok=True)
for n,f in zip(['boulet','mortier','foreuse','grappe','fusee','rebond','guide'],[s1,s2,s3,s4,s5,s6,s7]):
    im=finish(f());b=im.getbbox();im.crop(b).save(O+n+'.webp',lossless=True)
