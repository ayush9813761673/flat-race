m = lambda race, g, age, mus='average', wei='average', w=1: {f'macrodetails/{race}-{g}-{age}': 1, f'macrodetails/universal-{g}-{age}-{mus}muscle-{wei}weight': w}
JEANS = dict(to=1.95, wide=[1.1, 1.2, 1.38, 1.5, 2.0]); CHINO = dict(to=1.94, wide=[1.08, 1.15, 1.3, 1.35, 1.7], stiff=2); SHORTS = dict(to=.92, wide=[1.05, 1.2, 1.35, 1.35, 1.35]); BERMUDA = dict(to=1.05, wide=[1.05, 1.2, 1.4, 1.4, 1.4])
TEE = dict(to=.62, wide=[1.2, 1.2, 1.06, 1.0], sleeve=[1.0, 1.08, 1.3, 1.3]); HOOD = dict(to=1.9, wide=[1.18, 1.3, 1.14, 1.0], sleeve=[1.0, 1.12, 1.28, 1.35], gap=.16, stiff=5, hem=.1); SLIM = dict(to=.45, wide=[1.06, 1.08, 1.04, 1.0], sleeve=[1.0, 1.03, 1.15, 1.15]); LONG = dict(to=1.93, wide=[1.14, 1.22, 1.08, 1.0], sleeve=[1.0, 1.06, 1.18, 1.35], gap=.11)
feet = lambda a=5: {'upperleg01.L': [((0, 0, 1), -a)], 'upperleg01.R': [((0, 0, 1), a)], 'foot.L': [((0, 0, 1), a * .8), ((0, 1, 0), 9)], 'foot.R': [((0, 0, 1), -a * .8), ((0, 1, 0), -9)]}
def P(L, R, **t):
    d = feet()
    for k, v in t.items(): d[k.replace('_', '.')] = d.get(k.replace('_', '.'), []) + v
    return {'L': L, 'R': R, 'turns': d}
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1); FIST = dict(curl=(78, 95, 60), thumb=(25, 35, 45), dir=(0, 1, .05))
up = lambda e, x, y, z, **k: {'hand': (e * x, y, z), 'elbow': (e * 1, -.1, -.1), 'dir': (e * -.05, 1, .15), 'palm': (0, -.1, 1), 'curl': (4, 9, 7), 'thumb': (-6, 0, 0), **k}
down = lambda e, x=2.5, z=.6, y=-5.35: {'hand': (e * x, y, z), 'elbow': (e * .35, 0, -1), 'dir': (e * -.05, -1, .22), 'palm': (e * -1, 0, -.15), 'curl': (22, 32, 18)}
clap = lambda e, x, y=-1.9: {'hand': (e * x, y, 3.1), 'elbow': (e * 1, -.9, -.2), 'dir': (e * -.25, .7, .75), 'palm': (e * -1, .1, .1), 'curl': (6, 8, 5)}
phone = lambda e, dy=0: {'hand': (e * .95, 1.0 + dy, 3.4), 'elbow': (e * .8, -1, -.1), 'dir': (e * -.45, 1, .1), 'palm': (e * -.7, .1, .6), 'curl': (35, 45, 20)}
hip = lambda e, d=0: {'hand': (e * 2.15, -4.15 + d, .1), 'elbow': (e * 1, 0, -.45), 'dir': (e * -.55, -.55, .7), 'palm': (e * -.9, .2, -.4), 'curl': (25, 35, 20)}
CAST = {
 'ben': dict(face={'mouth-corner-puller': .8, 'mouth-open': .55}, body=m('caucasian', 'male', 'young'), top=TEE, bottom=JEANS, hair='short', haircol=(.11, .06, .03), skin=(.56, .33, .235), pose=P(up(1, 3.0, 4.6, .6, **FIST), up(-1, 2.7, 4.9, .5), head=[(X, -12)], spine02=[(X, -6)]), move=P(up(1, 3.5, 3.0, 1.2, **FIST), up(-1, 3.3, 3.2, 1.2), head=[(X, -3)])),
 'aya': dict(body=m('asian', 'female', 'young'), top=SLIM, bottom=CHINO, hair='long', haircol=(.018, .012, .01), skin=(.6, .385, .28), pose=P(clap(1, .28), clap(-1, .28), head=[(Y, 8)]), move=P(clap(1, 1.3, -1.7), clap(-1, 1.3, -2.1), head=[(Y, -4), (Z, 3)])),
 'kofi': dict(face={'mouth-corner-puller': .8, 'mouth-part-later': .4}, body=m('african', 'male', 'young', 'max'), top=HOOD, bottom=CHINO, hair='buzz', haircol=(.012, .01, .009), skin=(.13, .062, .036), pose=P(down(1), up(-1, 3.2, 4.4, .7), head=[(Y, 14)], spine02=[(Z, 3)]), move=P(down(1, 2.7, .9), up(-1, 4.5, 3.3, .8), head=[(Y, 8)], spine02=[(Z, -3)])),
 'ama': dict(face={'mouth-corner-puller': .9, 'mouth-open': .5}, body=m('african', 'female', 'young'), top=TEE, bottom=SHORTS, hair='bun', haircol=(.015, .01, .008), skin=(.2, .1, .06), pose=P(up(1, 2.2, 5.0, .2), up(-1, 1.9, 5.1, .2), head=[(X, -14)], spine02=[(X, -5)]), move=P(up(1, 3.1, 3.5, 1), up(-1, 2.8, 3.8, 1), head=[(X, -6)])),
 'sepp': dict(body=m('caucasian', 'male', 'old', 'average', 'max', .8), top=LONG, bottom=CHINO, hair='cap', haircol=(.42, .4, .38), skin=(.55, .31, .23), pose=P(hip(1), hip(-1), head=[(Y, -10)]), move=P(hip(1, .1), hip(-1, -.1), head=[(Y, 14)], spine02=[(Y, 4)])),
 'mia': dict(phone=1, body=m('caucasian', 'female', 'young'), top=LONG, bottom=JEANS, hair='tail', haircol=(.3, .17, .07), skin=(.63, .395, .295), pose=P(phone(1), phone(-1), head=[(X, 2)]), move=P(phone(1, .15), phone(-1, .15), head=[(Y, 6)], spine02=[(Y, 7)])),
 'raj': dict(face={'mouth-corner-puller': .5}, body=m('asian', 'male', 'young', 'average', 'max', .45), top=TEE, bottom=BERMUDA, hair='short', haircol=(.02, .014, .011), skin=(.34, .18, .11), pose=P(down(1, 2.8, .9), down(-1, 2.7, .7), head=[(Y, 9)], spine02=[(Z, 2)]), move=P(down(1, 2.9, 1.2), down(-1, 2.8, .4), head=[(Y, -16)], spine02=[(Z, -2), (Y, 4)])),
 'lena': dict(body=m('caucasian', 'female', 'old'), top=HOOD, bottom=CHINO, hair='cap', haircol=(.35, .22, .12), skin=(.58, .36, .27), pose=P({'hand': (2.6, 1.6, 4.3), 'elbow': (1, -.5, 0), 'dir': (.15, .25, 1), 'palm': (-.3, -1, 0), 'curl': ((3, 5, 4), (55, 70, 30), (60, 75, 30), (60, 75, 30))}, hip(-1), head=[(Y, 16)]), move=P({'hand': (3.1, 1.2, 4.0), 'elbow': (1, -.5, 0), 'dir': (.25, .2, 1), 'palm': (-.3, -1, 0), 'curl': ((3, 5, 4), (55, 70, 30), (60, 75, 30), (60, 75, 30))}, hip(-1), head=[(Y, 22)])),
}

# A third pose: what the cheering ones do while no car is near, and what the calm ones do when one comes.
fist = lambda e, x, y, z: up(e, x, y, z, **FIST); hug = lambda e, x=.55, y=-2.5: {'hand': (e * x, y, 2.6), 'elbow': (e * 1, -.9, -.2), 'dir': (e * -.75, .35, .5), 'palm': (e * -.5, -.2, -.8), 'curl': (30, 40, 20)}
THIRD = {
 'ben': P(hug(1), hug(-1, .5, -2.3), head=[(Y, 6)]), 'ama': P(hug(1, .4, -1.6), hug(-1, .4, -1.7), head=[(Y, -7)]), 'aya': P(down(1, 2.0, .9), down(-1, 2.0, .8), head=[(Y, 5)]), 'kofi': P(down(1), down(-1, 2.6, .5), head=[(Y, 8)]),
 'sepp': P(fist(1, 2.9, 3.6, 1.2), up(-1, 2.9, 3.2, 1.2), head=[(X, -8)]), 'mia': P(fist(1, 2.6, 4.2, .8), phone(-1, .5), head=[(X, -6)]), 'raj': P(up(1, 2.7, 4.3, .6), fist(-1, 2.6, 4.5, .7), head=[(X, -10)], spine02=[(X, -4)]), 'lena': P(up(1, 2.7, 3.9, .9), up(-1, 2.6, 4.1, .8), head=[(X, -8)]),
}
for n, p in THIRD.items(): CAST[n]['third'] = p

grip = lambda e: {'hand': (e * 1.72, -1.05, 4.75), 'elbow': (e * .75, -1, -.1), 'dir': (e * -.12, .24, 1), 'palm': (-e, 0, -.12), 'curl': (52, 86, 50), 'thumb': (8, 22, 30)}
CAST['driver'] = dict(body=m('caucasian', 'male', 'young'), top=dict(to=1.97, wide=[1.06, 1.1, 1.06, 1.0], sleeve=[1.0, 1.05, 1.12, 1.16], gap=.09, hem=-.5, stiff=3), bottom=CHINO, hair='none', haircol=(.1, .06, .03), skin=(.5, .3, .22), pose=P(grip(1), grip(-1)), move=P(grip(1), grip(-1)), settle=20)
