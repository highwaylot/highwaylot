"""Static contrast check for the pairs used in preview. Doesn't replace browser QA."""
import re
from pathlib import Path
tokens=Path(__file__).with_name("tokens-index.reference.css").read_text()
def read(block):
 return dict(re.findall(r'(--[\w-]+):\s*([^;]+);', block))
base=read(tokens.split(':root {',1)[1].split('}',1)[0]); dark={**base,**read(tokens.split('.dark {',1)[1].split('}',1)[0])}
def luminance(val):
 if val.startswith('#'):
  rgb=[int(val[i:i+2],16)/255 for i in (1,3,5)]
  lin=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in rgb]
 else:
  from math import cos,sin,radians
  L,C,h=map(float,re.match(r'oklch\(([^ /]+) ([^ /]+) ([^ /)]+)',val).groups())
  a=C*cos(radians(h));b=C*sin(radians(h))
  l=(L+.3963377774*a+.2158037573*b)**3;m=(L-.1055613458*a-.0638541728*b)**3;s=(L-.0894841775*a-1.291485548*b)**3
  lin=[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]
  lin=[min(1,max(0,v)) for v in lin]
 return sum(c*v for c,v in zip((.2126,.7152,.0722),lin))
pairs=[('foreground','background',4.5),('foreground','muted',4.5),('card-foreground','card',4.5),('muted-foreground','background',4.5),('muted-foreground','card',4.5),('muted-foreground','muted',4.5),('primary-text','background',4.5),('primary-text','card',4.5),('primary-text','muted',4.5),('primary-foreground','primary',4.5),('good-foreground','good',4.5),('warn-foreground','warn',4.5),('bad-foreground','bad',4.5),('field-border','background',3),('field-border','card',3),('field-border','muted',3),('focus','background',3),('focus','card',3),('focus','muted',3),('placeholder','card',4.5)]
print('| Pair | Minimum | Light | Dark |\n|---|---:|---:|---:|')
for a,b,threshold in pairs:
 ratios=[]
 for theme in [base,dark]:
  x,y=sorted([luminance(theme['--'+a]),luminance(theme['--'+b])])
  r=(y+.05)/(x+.05);ratios.append(f'{r:.2f} '+('PASS' if r>=threshold else 'FAIL'))
 print(f'| {a} / {b} | {threshold} | '+ ' | '.join(ratios)+' |')
