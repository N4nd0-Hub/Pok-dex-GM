"""Arte em pixel do editor de fakemon (desenho próprio, 24x24 por ícone):
  assets/editor.png         ícones das etapas e dos jeitos de evoluir (coloridos)
  assets/itens-modelos.png  modelos de item para pintar: R = material (0 contorno, 1 cor A, 2 cor B, 3 brilho),
                            G = tom (0 claro … 5 escuro), A = opaco. Quem pinta é gm-itens.js.
Uso: python3 scripts/build-editor-arte.py"""
import math,os
from PIL import Image
N=24
OUT=os.path.join(os.path.dirname(__file__),'..','assets')
RAMPA={
 'aco':['ffffff','dfe9f6','b4c4dc','8093b4','546486','343f60'],'ouro':['fff6c4','ffdc5c','f0a830','bc6c20','7c4018','4a2410'],
 'verm':['ffd0c0','ff7a68','e23c44','a82440','701838','440f2c'],'azul':['dcf6ff','84d0ff','3c94ec','2460bc','1c3c84','142454'],
 'verde':['e4ffc8','98e46c','48b450','248048','185440','103430'],'roxo':['f4dcff','cc98ff','9058e4','6034ac','402078','28124c'],
 'couro':['f8dcb0','dca870','b47444','84482c','582c20','381a18'],'papel':['fffdf0','f8ecd0','e4cca4','c09c78','8c6854','5c3c38'],
 'rosa':['ffe8f0','ffb0cc','f4709c','c03c74','842454','501438'],'nuvem':['ffffff','eef4ff','ccd8f0','a0b0d4','6c7ca8','445078'],
 'noite':['b4bcf4','7480d0','4854a4','2c347c','1c2058','10103c'],'pele':['ffe8d0','f8c49c','dc9468','a8604c','703c38','442428'],
}
hx=lambda h:tuple(int(h[i:i+2],16) for i in(0,2,4))
class Tela:
    def __init__(s): s.p={}          # (x,y)->(material,tom)
    def poe(s,x,y,m,t):
        if 0<=x<N and 0<=y<N:s.p[(int(x),int(y))]=(m,max(0,min(5,int(t))))
    def tira(s,x,y): s.p.pop((x,y),None)
    # forma arredondada: dentro(x,y) -> bool; a altura vem da distância até a borda
    def massa(s,f,m,claro=0,bojo=4.0):
        D={(x,y) for x in range(N) for y in range(N) if f(x+.5,y+.5)}
        def d(x,y):
            r=0
            while r<bojo and all((x+a,y+b) in D for a in range(-r-1,r+2) for b in range(-r-1,r+2) if a*a+b*b<=(r+1)**2):r+=1
            return r
        H={k:min(bojo,d(*k)+1) for k in D}
        for (x,y) in D:
            gx=H.get((x+1,y),0)-H.get((x-1,y),0);gy=H.get((x,y+1),0)-H.get((x,y-1),0)
            l=(gx*.62+gy*.78)/2.0                      # luz de cima e da esquerda
            t=2-(l>.45)-(l>1.0)+(l<-.4)+(l<-.95)-claro
            s.poe(x,y,m,max(0,min(4,t)))
    def poli(s,P,m,t):
        for y in range(N):
            for x in range(N):
                a,b=x+.5,y+.5;r=False;j=len(P)-1
                for i in range(len(P)):
                    (xi,yi),(xj,yj)=P[i],P[j]
                    if (yi>b)!=(yj>b) and a<(xj-xi)*(b-yi)/(yj-yi)+xi:r=not r
                    j=i
                if r:s.poe(x,y,m,t)
    def linha(s,x0,y0,x1,y1,m,t,g=1):
        n=int(max(abs(x1-x0),abs(y1-y0))*2)+1
        for i in range(n+1):
            x=x0+(x1-x0)*i/n;y=y0+(y1-y0)*i/n
            for a in range(g):
                for b in range(g):s.poe(math.floor(x+a),math.floor(y+b),m,t)
    def pts(s,L,m,t):
        for x,y in L:s.poe(x,y,m,t)
    def contorno(s):
        E={}
        for (x,y),(m,t) in s.p.items():
            for a,b in((1,0),(-1,0),(0,1),(0,-1)):
                k=(x+a,y+b)
                if k not in s.p and 0<=k[0]<N and 0<=k[1]<N:E[k]=(m,5)
        s.p.update(E);return s
elip=lambda cx,cy,a,b:lambda x,y:((x-cx)/a)**2+((y-cy)/b)**2<=1
ret=lambda x0,y0,x1,y1,r=0:lambda x,y:x0<=x<x1 and y0<=y<y1 and not any((x<x0+r and X)or(x>x1-r and Z) for X,Z in[((y<y0+r and (x0+r-x)**2+(y0+r-y)**2>r*r) or (y>y1-r and (x0+r-x)**2+(y-y1+r)**2>r*r),(y<y0+r and (x-x1+r)**2+(y0+r-y)**2>r*r) or (y>y1-r and (x-x1+r)**2+(y-y1+r)**2>r*r))])
def pol(*P):
    def f(a,b):
        r=False;j=len(P)-1
        for i in range(len(P)):
            (xi,yi),(xj,yj)=P[i],P[j]
            if (yi>b)!=(yj>b) and a<(xj-xi)*(b-yi)/(yj-yi)+xi:r=not r
            j=i
        return r
    return f
nao=lambda f,g:lambda x,y:f(x,y) and not g(x,y)
ou=lambda *F:lambda x,y:any(f(x,y) for f in F)
brilho=lambda t,x,y,m='W':[t.poe(x+a,y+b,m,0) for a,b in((0,0),(1,0),(0,1))]
def faisca(t,x,y,m='ouro',k=0):
    t.poe(x,y,m,0)
    for a,b in((1,0),(-1,0),(0,1),(0,-1)):t.poe(x+a,y+b,m,1)
    if k:
        for a,b in((2,0),(-2,0),(0,2),(0,-2)):t.poe(x+a,y+b,m,2)

# ---------------------------------------------------------------- ícones
IC=[]
def ic(f):IC.append(f);return f
@ic
def ficha(t):
    t.massa(ret(2,4,22,20,2),'papel',0,2);
    for y in(4,5,6):
        for x in range(2,22):
            if (x,y) in t.p:t.poe(x,y,'verm',1 if y==4 else 2 if y==5 else 3)
    t.massa(ret(4,9,11,17),'azul',1,1.5);t.massa(elip(7.5,12,1.8,1.8),'pele',1,2);t.massa(elip(7.5,17,3,2.4),'verm',0,2)
    for y in(17,18):
        for x in range(4,11):t.poe(x,y,'papel',2) if y>16 else 0
    for y,w in((9,7),(12,6),(15,7)):
        for x in range(13,13+w):t.poe(x,y,'papel',4 if y==9 else 3)
@ic
def barras(t):
    for x,h,c in((2,9,'verm'),(7,14,'ouro'),(12,18,'verde'),(17,12,'azul')):
        for y in range(21-h,21):
            for i in range(4):t.poe(x+i,y,c,0 if y==21-h else [1,2,2,3][i])
@ic
def aura(t):
    t.poli([(12,1),(15,9),(23,12),(15,15),(12,23),(9,15),(1,12),(9,9)],'roxo',2)
    t.poli([(12,1),(12,12),(9,9)],'roxo',1);t.poli([(1,12),(9,9),(12,12)],'roxo',1);t.poli([(12,1),(15,9),(12,12)],'roxo',2);t.poli([(23,12),(12,12),(15,15)],'roxo',4);t.poli([(12,23),(12,12),(15,15)],'roxo',4);t.poli([(12,23),(9,15),(12,12)],'roxo',3)
    t.massa(elip(12,12,3.2,3.2),'ouro',1,3);faisca(t,20,4);faisca(t,4,19)
@ic
def espadas(t):
    for e in(0,1):
        X=(lambda x:x) if e else (lambda x:23-x)
        for i in range(13):
            for k,tn in((0,1),(1,0),(2,3)):t.poe(X(20-i),2+i+k-1 if k<2 else 3+i,'aco',tn if e else [1,0,3][k])
            t.poe(X(19-i),1+i,'aco',1)
        for a,b in((5,14),(6,15),(7,16),(8,17),(4,13),(9,18)):t.poe(X(a),b,'ouro',1);t.poe(X(a),b+1,'ouro',3)
        for i in range(4):t.poe(X(6-i),17+i,'couro',2);t.poe(X(5-i),17+i,'couro',1);
        t.poe(X(2),21,'ouro',1);t.poe(X(2),20,'ouro',0)
@ic
def evolui(t):
    t.massa(elip(5,18,3.8,3.8),'azul',0,3)
    t.poli([(8,13),(10,15),(14,11),(12,9)],'ouro',1)
    for k in range(4):t.poe(9+k,15-k,'ouro',3)
    t.massa(elip(16,8,7,7),'roxo',0,5);t.massa(nao(elip(16,8,4.2,4.2),elip(17,9,3.4,3.4)),'roxo',2,1);t.pts([(12,5),(13,4),(12,6)],'W',0);t.pts([(3,16)],'W',0)
    faisca(t,5,8);t.pts([(3,4),(12,20),(16,19)],'ouro',1)
@ic
def formas(t):
    t.poli([(12,2),(19,8),(16,21),(8,21),(5,8)],'rosa',2);t.poli([(12,2),(9,9),(5,8)],'rosa',1);t.poli([(12,2),(15,9),(9,9)],'rosa',0);t.poli([(12,2),(19,8),(15,9)],'rosa',2)
    t.poli([(5,8),(9,9),(8,21)],'rosa',2);t.poli([(9,9),(15,9),(16,21),(8,21)],'rosa',1);t.poli([(15,9),(19,8),(16,21)],'rosa',4)
    for i in range(18):
        a=i/17*math.pi*2.2;x=12+math.sin(a)*3;t.poe(x,9+i*.62,'W',0);t.poe(24-x-1,9+i*.62,'roxo',3)
@ic
def pergaminho(t):
    t.massa(ret(5,4,19,20),'papel',0,2);t.massa(ret(3,2,21,6,2),'papel',0,2);t.massa(ret(3,18,21,22,2),'papel',0,2)
    for y,w in((8,10),(11,8),(14,10)):
        for x in range(7,7+w):t.poe(x,y,'papel',4)
    t.massa(elip(17,17,2.6,2.6),'verm',0,2)
@ic
def bolsa(t):
    t.massa(nao(elip(12,6,5,4.6),elip(12,7,3,3)),'couro',0,1.5);t.massa(ret(3,7,21,21,4),'couro',0,4);t.massa(ret(6,13,18,20,2),'verm',0,2)
    for x in range(3,21):t.poe(x,11,'couro',4) if (x,11) in t.p else 0
    t.massa(ret(10,10,14,15),'ouro',0,1.5)
@ic
def nivel(t):
    t.massa(pol((12,1),(21,11),(16,11),(16,16),(8,16),(8,11),(3,11)),'verde',0,3)
    for x in range(8,16):t.poe(x,19,'verde',1);t.poe(x,20,'verde',3);
@ic
def pedra(t):
    t.poli([(7,3),(16,2),(21,9),(19,18),(11,22),(3,16),(3,8)],'azul',2);t.poli([(7,3),(16,2),(13,9),(8,9)],'azul',0);t.poli([(3,8),(7,3),(8,9),(7,15),(3,16)],'azul',1);t.poli([(16,2),(21,9),(17,13),(13,9)],'azul',2);t.poli([(8,9),(13,9),(17,13),(12,17),(7,15)],'azul',1);t.poli([(21,9),(19,18),(11,22),(12,17),(17,13)],'azul',4);t.poli([(3,16),(7,15),(12,17),(11,22)],'azul',3);brilho(t,9,5)
@ic
def troca(t):
    t.massa(pol((2,7),(13,7),(13,2),(22,9),(13,14),(13,11),(2,11)),'azul',0,2.5)
    t.massa(pol((22,18),(11,18),(11,22),(2,16),(11,11),(11,14),(22,14)),'verm',0,2.5)
@ic
def outro(t):
    t.massa(elip(12,12,10,10),'noite',0,4)
    for x,y in((9,7),(10,6),(11,6),(12,6),(13,6),(14,7),(15,8),(15,9),(14,10),(13,11),(12,12),(12,13),(8,8)):t.poe(x,y,'W',0);t.poe(x,y+1,'W',0)
    for x in(12,13):
        for y in(16,17):t.poe(x-1,y,'W',0)
@ic
def segura(t):
    t.massa(elip(12,8,5.6,5.6),'verm',0,4);t.pts([(9,5),(10,5),(9,6)],'W',0)
    t.massa(ou(pol((2,15),(7,13),(13,15),(18,12),(22,13),(15,20),(5,20)),ret(1,14,5,22)),'pele',0,2.5)
    t.massa(ret(1,14,4,22),'azul',0,1.5)
@ic
def coracao(t):
    f=lambda x,y:((x-12)/9.4)**2+(((y-10.4)/-8.4)-.62*abs((x-12)/9.4)**.62)**2<=1
    t.massa(f,'rosa',0,4);t.pts([(6,6),(7,5),(8,5),(6,7)],'W',0)
@ic
def relogio(t):
    t.massa(elip(12,12,10,10),'ouro',0,3);t.massa(elip(12,12,7.4,7.4),'papel',1,1.2)
    for y in range(6,13):t.poe(12,y,'noite',4)
    for i in range(5):t.poe(12+i,12+i//2,'noite',4)
    t.pts([(12,5),(12,18),(5,12),(18,12)],'verm',2)
@ic
def clima(t):
    t.massa(elip(16,7,4.6,4.6),'ouro',0,3)
    for x,y in((16,0),(22,2),(23,7),(10,2)):t.poe(x,y,'ouro',1)
    t.massa(ou(elip(8,12,5,4),elip(14,11,5,4.4),ret(3,12,20,17,2)),'nuvem',0,3)
    for x in(6,11,16):t.pts([(x,19),(x-1,20),(x-1,21)],'azul',1 if x!=11 else 2)
@ic
def golpe(t):
    t.massa(elip(12,12,10.4,10.4),'verm',0,3);t.massa(elip(12,12,7,7),'ouro',0,3)
    t.poli([(12,3),(14,9),(20,8),(16,12),(20,17),(14,15),(12,21),(10,15),(4,17),(8,12),(4,8),(10,9)],'W',0)
@ic
def lugar(t):
    t.massa(elip(12,21,8,2),'verde',0,2);t.massa(ou(elip(12,8.5,7,7),pol((6,11),(18,11),(12,21))),'verm',0,4);t.massa(elip(12,8.5,3,3),'nuvem',0,2)
@ic
def sexo(t):
    t.massa(nao(elip(8,9,6,6),elip(8,9,3.4,3.4)),'rosa',0,1.6)
    for y in range(15,22):t.poe(7,y,'rosa',1);t.poe(8,y,'rosa',3)
    for x in range(5,11):t.poe(x,18,'rosa',2)
    t.massa(nao(elip(15,14,5.6,5.6),elip(15,14,3,3)),'azul',0,1.6)
    for i in range(5):t.poe(18+i,10-i,'azul',1);t.poe(19+i,10-i,'azul',2)
    for i in range(4):t.poe(22-i,5,'azul',1);t.poe(22,5+i,'azul',2)
@ic
def livro(t):
    t.massa(ret(3,3,21,21,1),'azul',0,2)
    for y in range(4,21):t.poe(5,y,'azul',4)
    t.massa(ret(8,7,18,12),'papel',0,1);t.pts([(x,9) for x in range(10,16)],'papel',4)
    for x in range(4,21):t.poe(x,19,'papel',1);t.poe(x,20,'papel',2)
@ic
def ovo(t):
    t.massa(lambda x,y:((x-12)/(7.6 if y>13 else 7.6))**2+((y-13)/(8 if y>13 else 11))**2<=1,'papel',0,5)
    t.massa(elip(9,10,2,2),'verde',0,1.5);t.massa(elip(15,14,2.6,2.4),'verde',0,2);t.massa(elip(9,18,1.8,1.4),'verde',0,1)

# ---------------------------------------------------------------- modelos de item (A e B)
IT=[]
def it(f):IT.append(f);return f
@it
def m_pedra(t):pedra2(t)
def pedra2(t):
    P='A';t.poli([(7,3),(16,2),(21,9),(19,18),(11,22),(3,16),(3,8)],P,2);t.poli([(7,3),(16,2),(13,9),(8,9)],P,0);t.poli([(3,8),(7,3),(8,9),(7,15),(3,16)],P,1);t.poli([(16,2),(21,9),(17,13),(13,9)],P,2);t.poli([(8,9),(13,9),(17,13),(12,17),(7,15)],P,1);t.poli([(21,9),(19,18),(11,22),(12,17),(17,13)],P,4);t.poli([(3,16),(7,15),(12,17),(11,22)],P,3)
    t.poli([(12,8),(9,13),(12,13),(10,18),(16,11),(12,11),(14,8)],'B',1);t.pts([(11,12),(12,10),(13,9)],'B',0);brilho(t,8,4)
@it
def m_cristal(t):
    t.poli([(4,13),(7,9),(10,13),(10,21),(5,21)],'A',3);t.poli([(4,13),(7,9),(7,21),(5,21)],'A',1)
    t.poli([(15,14),(18,10),(21,14),(20,21),(15,21)],'A',4);t.poli([(15,14),(18,10),(18,21),(15,21)],'A',2)
    t.poli([(8,6),(12,1),(16,6),(16,21),(8,21)],'A',3);t.poli([(8,6),(12,1),(11,8),(11,21),(8,21)],'A',1);t.poli([(12,1),(14,7),(11,8)],'A',0);t.poli([(11,8),(14,7),(14,21),(11,21)],'A',2)
    t.massa(ou(elip(12,21,10,2.4),),'B',0,2);brilho(t,9,8)
@it
def m_orbe(t):
    t.massa(elip(12,11,9,9),'A',0,5);t.massa(ret(6,19,18,23,1),'B',0,2);t.massa(nao(elip(12,11,5.2,5.2),elip(13,12,4.4,4.4)),'A',2,1);brilho(t,7,6);t.pts([(9,5),(10,5)],'W',0)
@it
def m_gema(t):
    t.massa(elip(12,12,10.4,10.4),'B',0,2.5);t.poli([(12,4),(18,8),(18,16),(12,20),(6,16),(6,8)],'A',2);t.poli([(12,4),(6,8),(9,10),(12,8)],'A',0);t.poli([(6,8),(6,16),(9,14),(9,10)],'A',1);t.poli([(12,4),(18,8),(15,10),(12,8)],'A',1);t.poli([(18,8),(18,16),(15,14),(15,10)],'A',3);t.poli([(18,16),(12,20),(12,16),(15,14)],'A',4);t.poli([(6,16),(12,20),(12,16),(9,14)],'A',3);brilho(t,9,8)
@it
def m_escama(t):
    t.massa(lambda x,y:((x-12)/9)**2+((y-9)/(13 if y>9 else 7))**2<=1,'A',0,5)
    for k in(4,8,12):
        for i in range(-60,61):
            a=i/60*1.35;t.poe(12+math.sin(a)*k*.72,6+math.cos(a)*k*.95,'A',3 if k<12 else 4)
    t.massa(elip(12,5,3,2.4),'B',0,2);brilho(t,6,7)
@it
def m_pano(t):
    t.massa(pol((3,5),(8,3),(13,5),(20,3),(22,10),(19,14),(21,20),(15,18),(11,22),(8,18),(3,20),(4,13)),'A',0,3.5)
    for i in range(10):t.poe(8+i//3,6+i,'A',3);t.poe(9+i//3,6+i,'A',1);t.poe(15+i//4,7+i,'A',4)
    for x in range(4,21,2):
        for y in range(22,1,-1):
            if (x,y) in t.p and (x,y-3) in t.p:t.poe(x,y-2,'B',1);break
@it
def m_amuleto(t):
    for i in range(41):
        a=math.pi*(1+i/40);t.poe(12+math.cos(a)*8.4,10+math.sin(a)*8.6,'B',1 if i<16 else 3)
    t.pts([(3,10),(3,11),(4,12),(5,13),(20,10),(20,11),(19,12),(18,13)],'B',2)
    t.massa(elip(12,16,6.4,6.4),'B',0,2.4);t.massa(elip(12,16,4,4),'A',0,3);brilho(t,10,14)
@it
def m_presa(t):
    C=[]
    for i in range(40):
        u=i/39;a=math.radians(-62+u*128);C.append((5.5+math.cos(a)*11,13+math.sin(a)*11,5.0*(1-u)**.7+.5))
    t.massa(lambda x,y:any((x-a)**2+(y-b)**2<=r*r for a,b,r in C),'A',0,4)
    t.massa(pol((4,2),(15,1),(18,6),(6,9)),'B',0,2.4);t.pts([(7,4),(11,3)],'B',0)
@it
def m_pena(t):
    t.massa(lambda x,y:((x+y-24)/ (6.4 if x+y<24 else 5.6))**2+((x-y+0)/19)**2<=1 and y<20,'A',0,3)
    for i in range(20):t.poe(2+i,21-i,'B',1);t.poe(3+i,21-i,'B',3) if i<6 else 0
    for i in(6,9,12,15):t.pts([(i-3,21-i-3),(i-2,21-i-2),(i+1,24-i),(i+2,25-i)],'A',4)
@it
def m_frasco(t):
    t.massa(ou(elip(12,15,8,7.6),ret(9,4,15,12)),'V',1,2);t.massa(lambda x,y:((x-12)/6.6)**2+((y-15)/6.2)**2<=1 and y>12,'A',0,4)
    for x in range(6,18):
        if (x,12) in t.p:t.poe(x,12,'A',0)
    t.massa(ret(8,1,16,5,1),'B',0,2);t.pts([(7,12),(7,13),(8,10)],'W',0);t.pts([(14,16),(11,18),(15,19)],'A',0)
@it
def m_fruta(t):
    t.massa(ou(elip(8.5,14,6.4,7),elip(15.5,14,6.4,7)),'A',0,5)
    for y in range(3,9):t.poe(12,y,'couro2',3)
    t.massa(pol((12,6),(15,1),(22,2),(20,7),(15,8)),'B',0,2);t.pts([(14,6),(16,5),(18,4)],'B',4);brilho(t,6,10)
@it
def m_flor(t):
    for i in range(5):
        a=-math.pi/2+i*2*math.pi/5;t.massa(elip(round(12+math.cos(a)*6.4),round(12.4+math.sin(a)*6.4),4.2,4.2),'A',0,3.4)
    t.massa(elip(12,12,3.6,3.6),'B',0,3)
@it
def m_pergaminho(t):
    t.massa(ret(5,4,19,20),'V2',0,2);t.massa(ret(3,2,21,6,2),'V2',0,2);t.massa(ret(3,18,21,22,2),'V2',0,2)
    t.massa(ret(10,2,14,22),'A',0,1.6);t.massa(elip(12,12,4.4,4.4),'B',0,3)
@it
def m_disco(t):
    t.massa(elip(12,12,10.4,10.4),'A',0,2.6);t.massa(elip(12,12,5,5),'B',0,2);t.massa(elip(12,12,1.6,1.6),'V',3,1)
    for i in range(7):t.poe(5+i//2,9-i//2,'A',0);t.poe(17+i//3,18-i,'A',1)
@it
def m_chave(t):
    t.massa(nao(elip(7.5,7.5,6,6),elip(7.5,7.5,2.6,2.6)),'A',0,2)
    for i in range(11):
        for k,c in((0,1),(1,2),(2,3)):t.poe(11+i,10+i+k,'A',c);t.poe(12+i,10+i+k-1,'A',c)
    for a in(16,19):
        for k in range(4):t.poe(a-k,a+1+k,'A',2);t.poe(a+1-k,a+1+k,'A',3)
    t.massa(elip(7.5,2.8,1.8,1.6),'B',0,2)
@it
def m_mascara(t):
    t.massa(lambda x,y:((x-12)/9.4)**2+((y-9)/(14 if y>9 else 8))**2<=1,'A',0,5)
    for s in(-1,1):
        t.massa(elip(12+s*4.4,10,2.5,1.7),'N',0,1)
        for i in range(5):t.poe(12+s*(3+i)-(s<0),6+(1 if i<1 else 0)-(1 if 1<i<4 else 0),'B',2)
    for x in range(9,15):t.poe(x,17,'N',0)
    t.pts([(12,3),(11,4),(12,4),(13,4),(12,5)],'B',1);brilho(t,6,5)
@it
def m_sino(t):
    t.massa(elip(12,3.4,2.4,2.2),'B',0,2);t.massa(ou(lambda x,y:((x-12)/7)**2+((y-12)/8.4)**2<=1 and y<13,pol((5,12),(19,12),(22,18),(2,18))),'A',0,4)
    for x in range(3,21):t.poe(x,17,'B',2) if (x,17) in t.p else 0
    t.massa(elip(12,20,2.6,2.2),'B',0,2);brilho(t,8,8)
@it
def m_anel(t):
    t.massa(nao(elip(12,15,7.6,7.6),elip(12,15,4.6,4.6)),'B',0,2);t.poli([(8,2),(16,2),(19,6),(12,12),(5,6)],'A',2);t.poli([(8,2),(5,6),(9,6)],'A',1);t.poli([(8,2),(16,2),(15,6),(9,6)],'A',0);t.poli([(16,2),(19,6),(15,6)],'A',2);t.poli([(5,6),(9,6),(12,12)],'A',2);t.poli([(9,6),(15,6),(12,12)],'A',3);t.poli([(15,6),(19,6),(12,12)],'A',4)

W=(255,255,255)
def junta(L,cor):
    im=Image.new('RGBA',(N*len(L),N));p=im.load()
    for i,f in enumerate(L):
        t=Tela();f(t);t.contorno()
        for (x,y),(m,k) in t.p.items():p[i*N+x,y]=cor(m,k)
    return im
cor_ic=lambda m,k:(W if m=='W' and k<5 else hx('241a3c') if m=='W' else hx(RAMPA[m][k]))+(255,)
FIXO={'V':3,'V2':4,'couro2':5,'N':6}
cor_it=lambda m,k:((10 if m=='A' else 20 if m=='B' else 30 if m=='W' else FIXO[m]*10+10),k*40,0,255)
a=junta(IC,cor_ic);b=junta(IT,cor_it)
a.save(os.path.join(OUT,'editor.png'),optimize=True);b.save(os.path.join(OUT,'itens-modelos.png'),optimize=True)
folha=Image.open(os.path.join(OUT,'icones.png')).convert('RGBA');folha=folha.resize((folha.width//4,folha.height//4),0)
pl=folha.crop((40,0,60,20));q=pl.load();fundo=[q[8,2],q[9,2]]
for y in range(2,17):
    for x in range(2,18):q[x,y]=fundo[(x+y)%2]
BOL=['....oooooo....','...occddcdo...','...oo.oo.oo...','..occcccccdo..','.occbccccccdo.','.ocbcccccccdo.','.odddyyyddddo.','.ocoryyyrrodo.','.ocorrrrrrodo.','.ocorrrrrrodo.','.oddoooooodeo.','..oooooooooo..']
CB={'o':'241018','c':'c88850','d':'8c5030','b':'f4cc90','y':'ffd84c','r':'d83c44','e':'5c2c20'}
for y,l in enumerate(BOL):
    for x,c in enumerate(l):
        if c!='.':q[3+x,3+y]=hx(CB[c])+(255,)
pl.save(os.path.join(OUT,'icone-itens.png'),optimize=True)
mg=folha.crop((20,0,40,20));q=mg.load()
for x,y,c in [(a,b,'0b0f18') for a in range(11,19) for b in range(11,19) if not((a<13 or a>16) and (b<13 or b>16))]:q[x,y]=hx(c)+(255,)
for k in range(12,18):
    for w in(14,15):q[k,w]=hx('7ce87c' if w==14 else '3cb050')+(255,);q[w,k]=hx('7ce87c' if w==14 else '3cb050')+(255,)
mg.save(os.path.join(OUT,'icone-mega.png'),optimize=True)
print('editor',len(IC),[f.__name__ for f in IC]);print('itens',len(IT),[f.__name__[2:] for f in IT])
