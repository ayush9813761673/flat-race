# Draws the yeti of the title: python3 tools/logo.py  ->  assets/logo.svg
import math, random, pathlib
random.seed(4)

def fur(cx, cy, rx, ry, a0, a1, n, long, lean=0.0):
    """A ragged edge of tufts along an ellipse, from angle a0 to a1 in degrees (0 is right, 90 is down)."""
    out = []
    for i in range(n):
        a, b = (math.radians(a0 + (a1 - a0) * k / n) for k in (i, i + 1))
        m = (a + b) / 2 + lean * (b - a); l = 1 + long * (0.75 + 0.5 * random.random())
        p = lambda t, s=1: f'{cx + rx * s * math.cos(t):.1f} {cy + ry * s * math.sin(t):.1f}'
        out.append((f'M{p(a)}' if not i else '') + f'Q{p(a + (m - a) * .55, 1 + (l - 1) * .35)} {p(m, l)}Q{p(b - (b - m) * .35, 1 + (l - 1) * .3)} {p(b)}')
    return ''.join(out)

INK = '#0c1926'
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="A yeti with a racing helmet">
<defs>
<linearGradient id="red" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#ff6a4a"/><stop offset=".45" stop-color="#e2352a"/><stop offset="1" stop-color="#a51b15"/></linearGradient>
<linearGradient id="fur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#bcd8ec"/></linearGradient>
<linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ccbee"/><stop offset="1" stop-color="#4b93c6"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".35" stop-color="#ffc93c"/><stop offset="1" stop-color="#ee7a1d"/></linearGradient>
<clipPath id="shell"><path d="M28 124C24 62 66 20 120 20s96 42 92 104c-1 10-6 16-14 16-52-16-104-16-156 0-8 0-13-6-14-16Z"/></clipPath>
</defs>
<g stroke="{INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
<path fill="url(#fur)" d="{fur(120, 138, 84, 72, -12, 192, 15, .17, .1)}Z"/>
<path fill="url(#skin)" d="M66 132c0-18 22-26 54-26s54 8 54 26c0 42-20 70-54 70s-54-28-54-70Z" stroke-width="5"/>
<path fill="#fff" d="M84 168c22 9 50 9 72 0 0 20-14 32-36 32s-36-12-36-32Z" stroke-width="5"/>
<path fill="none" stroke-width="3.5" d="M86 182c20 7 48 7 68 0M104 172v26M120 174v26M136 172v26"/>
<path fill="#fff" stroke-width="4.5" d="M88 169l9-19 9 22M152 169l-9-19-9 22"/>
<path fill="{INK}" stroke="none" d="M108 148c0-6 24-6 24 0 0 7-7 11-12 11s-12-4-12-11Z"/>
<ellipse cx="95" cy="133" rx="14" ry="13" fill="#fff" stroke-width="4.5"/><ellipse cx="145" cy="133" rx="14" ry="13" fill="#fff" stroke-width="4.5"/>
</g>
<circle cx="99" cy="134" r="6.5" fill="{INK}"/><circle cx="141" cy="134" r="6.5" fill="{INK}"/><circle cx="101.500" cy="131.500" r="2.300" fill="#fff"/><circle cx="143.500" cy="131.500" r="2.300" fill="#fff"/>
<g stroke="{INK}" stroke-linejoin="round" stroke-linecap="round">
<path fill="url(#fur)" stroke-width="5" d="M60 116l10 2 2 12 12-7 8 7 9-5 15 7 4-6 4 6 15-7 9 5 8-7 12 7 2-12 10-2-4-16H64Z"/>
<path fill="url(#red)" stroke-width="7" d="M28 124C24 62 66 20 120 20s96 42 92 104c-1 10-6 16-14 16-4 0-8-3-9-8-2-11-8-16-18-18-34-7-68-7-102 0-10 2-16 7-18 18-1 5-5 8-9 8-8 0-13-6-14-16Z"/>
</g>
<g clip-path="url(#shell)"><path fill="#f5f7f9" d="M103 16h34l5 60H98Z"/><g fill="{INK}">{''.join(f'<path d="M{103 - .083 * y + (17 if (y // 12) % 2 else 0):.1f} {20 + y}h17v12h-17Z"/>' for y in range(0, 36, 12))}</g>
<path fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="8" stroke-linecap="round" d="M48 92c3-22 15-39 33-49"/></g>
<path fill="none" stroke="{INK}" stroke-width="7" d="M28 124C24 62 66 20 120 20s96 42 92 104"/>
<g stroke="{INK}" stroke-linejoin="round">
<path fill="#24384c" stroke-width="5" d="M31 92c56-22 122-22 178 0l2 20c-58-20-124-20-182 0Z"/>
<path fill="#f5f7f9" stroke-width="6" d="M58 80c40-12 84-12 124 0 9 3 11 10 9 19-3 13-10 19-21 18-14-1-26-4-34-11-6-5-26-5-32 0-8 7-20 10-34 11-11 1-18-5-21-18-2-9 0-16 9-19Z"/>
<path fill="url(#glass)" stroke-width="4" d="M63 87c37-10 77-10 114 0 6 2 7 6 5 12-2 8-7 11-14 10-11-1-20-4-27-9-10-7-32-7-42 0-7 5-16 8-27 9-7 1-12-2-14-10-2-6-1-10 5-12Z"/>
</g>
<path fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="5" stroke-linecap="round" d="M70 93c9-2 18-3 27-4M106 88h6"/>
</svg>
'''
pathlib.Path(__file__).parent.parent.joinpath('assets/logo.svg').write_text(svg)
