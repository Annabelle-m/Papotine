"""Étape 3 : réenregistre ce qui commence par « t » et dont l'attaque souffle (« to » s'entendait « sto »).
La syllabe est dite juste après un « a » : la bouche se ferme, et on coupe dans ce petit silence. On garde la plus nette de plusieurs prises.
Usage : reprendre.py liste.json modele.onnx dossier_actuel nouveau_dossier      (en plus de generer.py : pip install soundfile)"""
import io, json, os, struct, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import generer as G

SR, H = 22050, 110
SOURDES = 't'  # essayé aussi sur p et k : le « k » s'entendait « p »

def profil(y):
    n = len(y) // H; F = y[:n * H].reshape(n, H); e = np.sqrt((F ** 2).mean(1)); z = (np.diff(np.sign(F), axis=1) != 0).mean(1)
    return e / (e.max() + 1e-9), z
def attaque(y):
    """Durée, en ms, entre le premier bruit et la voyelle."""
    e, z = profil(y); d = int(np.argmax(e > .03)); v = np.where((e > .35) & (z < .2))[0]; v = v[v >= d]
    return (int(v[0]) - d) * 5 if len(v) else 999
def lire(o):
    import soundfile
    return soundfile.read(io.BytesIO(o), dtype='float32')[0]
def mp3(y):
    import lameenc
    e = lameenc.Encoder(); e.set_bit_rate(32); e.set_in_sample_rate(SR); e.set_out_sample_rate(SR); e.set_channels(1); e.set_quality(2); e.silence()
    return bytes(e.encode((y * 32767).astype(np.int16).tobytes()) + e.flush())

def couper(y):
    """Retire le « a » : on repart juste avant la reprise du son qui suit le premier creux."""
    e, _ = profil(y); fort = np.where(e > .4)[0]
    if not len(fort): return None
    k = int(fort[0])
    while k < len(e) and e[k] > .12: k += 1
    fin = k
    while fin < len(e) and e[fin] < .3: fin += 1
    if fin >= len(e) - 10 or fin - k < 4: return None
    creux = k + int(np.argmin(e[k:fin])); return y[max(creux, fin - 14) * H:]
def reprendre(x):
    cle, api = x; vise, mieux = 40, None
    for _ in range(10):
        y = couper(G.parler('a ' + api + '.'))
        if y is None: continue
        a = np.abs(y); i = np.where(a > a.max() * .02)[0]; y = y[i[0]:i[-1] + int(.07 * SR)].copy(); d = len(y) / SR
        if d < .13 + .035 * sum(c.isalpha() for c in api): continue
        note = abs(attaque(y) - vise)
        if mieux is None or note < mieux[0]: mieux = (note, y)
        if note <= 15: break
    if mieux is None: return cle, None, 999
    y = mieux[1]; f = int(.004 * SR); y[:f] *= np.linspace(0, 1, f); f = int(.015 * SR); y[-f:] *= np.linspace(1, 0, f)
    fort = np.sqrt(np.mean(np.sort(np.abs(y))[-len(y) // 2:] ** 2)); y = np.clip(y / fort * .16, -.97, .97)
    return cle, mp3(y), attaque(y)
def juger(x): return x[0], attaque(lire(x[1]))

if __name__ == '__main__':
    liste, modele, avant, apres = sys.argv[1:]
    sons, paquets = {}, {}
    for f in os.listdir(avant):
        b = open(f'{avant}/{f}', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; index = json.loads(b[4:4 + n]); paquets[f] = list(index)
        for c, (p, l) in index.items(): sons[c] = b[4 + n + p:4 + n + p + l]
    apis = json.load(open(liste)); cible = {c: a for c, a in apis.items() if c in sons and a.replace('ˈ', '')[0] in SOURDES}
    with ProcessPoolExecutor(os.cpu_count(), initializer=G.demarrer, initargs=(modele,)) as ex:
        note = dict(ex.map(juger, [(c, sons[c]) for c in cible], chunksize=50))
        mauvais = [c for c in cible if note[c] > 75]
        print(len(cible), 'sons commencent par une occlusive,', len(mauvais), 'à reprendre', flush=True); refaits = 0; restants = []
        for i, (c, o, n) in enumerate(ex.map(reprendre, [(c, cible[c]) for c in mauvais], chunksize=20)):
            if o and n < note[c]: sons[c] = o; refaits += 1
            if min(n, note[c]) > 90: restants.append((c, note[c], n))
            if i % 500 == 0: print(i, '/', len(mauvais), flush=True)
    print(refaits, 'refaits, encore douteux :', len(restants), restants[:25]); os.makedirs(apres, exist_ok=True)
    for f, cles in paquets.items(): G.ecrire(f'{apres}/{f}', [(c, sons[c]) for c in cles])
