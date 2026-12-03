k=2  # traced in 512-space from the user's design, scaled to 1024
def P(*xy): return ' '.join(f'{v*k:.1f}' for v in xy)
BODY=(f"M{P(230,365)} L{P(150,291)} A{35*k} {35*k} 0 1 0 {P(102,342)} L{P(213,442)} Q{P(238,463)} {P(266,440)} "
      f"L{P(400,287)} C{P(418,264)} {P(418,242)} {P(413,222)} "
      f"C{P(404,198)} {P(330,194)} {P(300,228)} Z")
DROP=(f"M{P(413,226)} C{P(409,203)} {P(420,191)} {P(437,188)} "
      f"A{41*k} {41*k} 0 1 0 {P(387,160)} "
      f"C{P(386,176)} {P(378,188)} {P(350,192)} C{P(334,193)} {P(318,196)} {P(300,228)} "
      f"C{P(338,242)} {P(392,246)} {P(413,226)} Z")
FULL=(f"M{P(230,365)} L{P(150,291)} A{35*k} {35*k} 0 1 0 {P(102,342)} L{P(213,442)} Q{P(238,463)} {P(266,440)} "
      f"L{P(400,287)} C{P(418,264)} {P(418,242)} {P(413,222)} C{P(409,203)} {P(420,191)} {P(437,188)} "
      f"A{41*k} {41*k} 0 1 0 {P(387,160)} C{P(386,176)} {P(378,188)} {P(350,192)} "
      f"C{P(334,193)} {P(318,196)} {P(300,228)} Z")
TICK_LINE=f"M{P(126,316)} L{P(238,415)} L{P(372,258)}"
DEFS=f'''<radialGradient id="ink" gradientUnits="userSpaceOnUse" cx="{428*k}" cy="{150*k}" r="{140*k}">
  <stop offset=".3" stop-color="#EC4F39"/><stop offset=".55" stop-color="#8B56A6"/><stop offset=".86" stop-color="#2253D1"/><stop offset="1" stop-color="#2152CF"/></radialGradient>'''
def icon(bg=True):
    t='<rect width="1024" height="1024" fill="#FDFBF4"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>{DEFS}</defs>{t}<g id="mark" fill="url(#ink)"><path d="{FULL}"/></g></svg>'
open('icon.svg','w').write(icon()); open('foreground.svg','w').write(icon(False))
import json; json.dump({'FULL':FULL,'BODY':BODY,'DROP':DROP,'LINE':TICK_LINE},open('paths.json','w'))
