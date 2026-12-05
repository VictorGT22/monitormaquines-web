"""Ús (des de l'arrel del projecte):
    python scripts/genera-tema-erp.py app/original.css app/tema-erp-auto.css

Genera app/tema-erp-auto.css: per cada regla d'original.css amb colors foscos fixos,
la mateixa regla prefixada amb .tema-erp i els colors traduïts a la paleta clara de l'ERP."""
import re, sys, colorsys

SRC, DST = sys.argv[1], sys.argv[2]
css = open(SRC, encoding='utf-8').read()
css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)

NAVY = (31, 39, 56)

def hex_rgb(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def lum(rgb):
    return sum(rgb) / (3 * 255)

def sat(rgb):
    r, g, b = [c / 255 for c in rgb]
    return colorsys.rgb_to_hls(r, g, b)[2]

def map_hex(h, prop, rule_has_accent_bg):
    rgb = hex_rgb(h)
    L, S = lum(rgb), sat(rgb)
    low = h.lower()
    if low in ('#4da3ff', '#2c6bb8'): return '#2f3b52'
    if low == '#dbe9ff': return '#2f3b52'
    if S > 0.35 and 0.25 < L < 0.85: return h          # colors d'estat/marca (verd, ambre, plans...)
    if prop == 'color' or prop == 'fill' or prop == 'stroke':
        if rule_has_accent_bg and L > 0.8: return h     # text blanc sobre botó blau
        if L > 0.85: return '#1f2738'
        if L > 0.7: return '#46536b'
        if L > 0.5: return '#6b7686'
        if L < 0.3: return '#ffffff' if rule_has_accent_bg else h
        return h
    if 'border' in prop or prop == 'outline':
        if L < 0.25: return '#e4e8ee'
        if L < 0.45: return '#c9d0da'
        return h
    # fons, ombres, degradats
    if L < 0.1: return '#f4f6f9'
    if L < 0.3: return '#ffffff'
    return h

def map_rgba(m, prop):
    r, g, b, a = m.group(1), m.group(2), m.group(3), float(m.group(4))
    r, g, b = int(r), int(g), int(b)
    if (r, g, b) == (255, 255, 255):
        if prop == 'color': return f'rgba(31,39,56,{min(1, a):.3g})'
        return f'rgba(31,39,56,{min(.9, a * .9):.3g})'
    if lum((r, g, b)) < 0.3 and (r, g, b) != (0, 0, 0) and 'shadow' not in prop and 'border' not in prop and prop != 'color':
        return f'rgba(255,255,255,{max(a, .92):.3g})'   # fons fosc semitransparent -> blanc
    if lum((r, g, b)) < 0.3 and 'border' in prop:
        return '#e4e8ee'
    if (r, g, b) == (0, 0, 0) or lum((r, g, b)) < 0.1:
        k = .35 if 'shadow' in prop else .3
        return f'rgba(31,39,56,{a * k:.3g})'
    if (r, g, b) == (77, 163, 255): return f'rgba(47,59,82,{a:.3g})'
    return m.group(0)

RE_HEX = re.compile(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b')
RE_RGBA = re.compile(r'rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)')
RE_WHITE = re.compile(r'(?<![-\w])(white)(?![-\w])')

def map_value(prop, val, accent_bg):
    if prop.startswith('--'): return val
    v = RE_RGBA.sub(lambda m: map_rgba(m, prop), val)
    v = RE_HEX.sub(lambda m: map_hex(m.group(0), prop, accent_bg), v)
    if prop == 'color' and not accent_bg: v = RE_WHITE.sub('#1f2738', v)
    return v

def split_decls(body):
    out, depth, cur = [], 0, ''
    for ch in body:
        if ch == '(': depth += 1
        if ch == ')': depth -= 1
        if ch == ';' and depth == 0:
            out.append(cur); cur = ''
        else:
            cur += ch
    if cur.strip(): out.append(cur)
    return [d.strip() for d in out if ':' in d]

def process_rule(sel, body):
    decls = split_decls(body)
    accent_bg = any(re.match(r'background', d) and re.search(r'var\(--accent|var\(--verd|var\(--vermell|#4da3ff|linear-gradient\(135deg, #4b5563', d) for d in decls)
    out = []
    for d in decls:
        prop, val = d.split(':', 1)
        prop = prop.strip().lower()
        nv = map_value(prop, val.strip(), accent_bg)
        if nv != val.strip():
            out.append(f'{prop}: {nv}')
    if not out: return None
    sels = [s.strip() for s in sel.split(',') if s.strip()]
    pref = []
    for s in sels:
        if s.startswith(':root') or s.startswith('html') or s.startswith('body') or s.startswith('*') or '.login' in s or '#login' in s:
            continue
        if s.startswith('#app-view'):
            pref.append('#app-view.tema-erp' + s[len('#app-view'):])
        else:
            pref.append('.tema-erp ' + s)
    if not pref: return None
    return ',\n'.join(pref) + ' { ' + '; '.join(out) + '; }'

def walk(text):
    """Torna una llista de (prelude, body) de primer nivell."""
    i, n, res = 0, len(text), []
    while i < n:
        j = text.find('{', i)
        if j < 0: break
        prelude = text[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            if text[k] == '{': depth += 1
            elif text[k] == '}': depth -= 1
            k += 1
        res.append((prelude, text[j + 1:k - 1]))
        i = k
    return res

def emit(text, indent=''):
    out = []
    for prelude, body in walk(text):
        if prelude.startswith('@keyframes') or prelude.startswith('@font-face'):
            continue
        if prelude.startswith('@'):
            inner = emit(body, indent + '  ')
            if inner: out.append(f'{indent}{prelude} {{\n' + '\n'.join(inner) + f'\n{indent}}}')
            continue
        if ':root' in prelude and '{' not in body:
            continue
        if '{' in body:     # bloc niat (p.ex. :root { ... } amb regles)
            out.extend(emit(body, indent))
            continue
        r = process_rule(prelude, body)
        if r: out.append(indent + r.replace('\n', '\n' + indent))
    return out

header = ('/* GENERAT per scripts/genera-tema-erp.py a partir d\'original.css: colors foscos fixos traduïts a la\n'
          '   paleta clara de l\'ERP. No editar a mà; els retocs van a tema-erp.css. */\n')
open(DST, 'w', encoding='utf-8').write(header + '\n'.join(emit(css)) + '\n')
print('ok', DST)
