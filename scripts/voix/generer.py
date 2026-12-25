"""Étape 2 : enregistre les mots et syllabes avec la voix « siwis » (Piper), puis les range par paquets.
Usage : generer.py liste.json modele.onnx dossier_de_sortie
Il faut : pip install onnxruntime numpy lameenc phonemizer-fork espeakng-loader"""
import json, struct, sys, unicodedata, os, re, zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np

PAQUETS = 128
# Mots que le dictionnaire phonétique prononce mal
FORCE = {'dos': 'dˈo', 'foot': 'fˈut', 'football': 'futbˈol', 'fils': 'fˈis', 'zoo': 'zˈo', 'y': 'ˈi', 'mme': 'madˈam', 'cool': 'kˈul', 'the': 'tˈe', 'gars': 'ɡˈa', 'week-end': 'wikˈɛnd', 'mr': 'møsjˈø'}
SR, S, M = 22050, None, None

def demarrer(modele):
    global S, M
    import onnxruntime as ort
    o = ort.SessionOptions(); o.intra_op_num_threads = 1
    S = ort.InferenceSession(modele, o); M = json.load(open(modele + '.json'))['phoneme_id_map']

def parler(api):
    ids = [1]
    for c in unicodedata.normalize('NFD', api):
        if c in M: ids += [0] + M[c]
    ids += [0, 2]
    return S.run(None, {'input': np.array([ids], np.int64), 'input_lengths': np.array([len(ids)], np.int64), 'scales': np.array([.3, 1.25, .5], np.float32)})[0].reshape(-1)

def sans_amorce(y, h=110):
    """Retire le petit mot dit avant : on garde ce qui suit le premier vrai silence."""
    e = np.sqrt(np.add.reduceat(y ** 2, np.arange(0, len(y), h)) / h); muet = e < e.max() * .03
    debut, blanc, r = int(np.argmax(~muet)), (0, 0), None
    for k in range(debut, len(muet)):
        if muet[k]: r = k if r is None else r
        elif r is not None:
            if (k - r) * h > .08 * SR: blanc = (r, k); break
            r = None
    return y[max(0, blanc[1] * h - int(.03 * SR)):], (blanc[1] - blanc[0]) * h / SR

def trop_court(d, api):
    n = sum(1 for c in api if c.isalpha())
    return d < .2 + .045 * n

def enregistrer(x):
    import lameenc
    cle, api = x
    for essai in range(5):
        # Cette voix attaque mollement le premier son : on lui fait dire « oui. » avant, puis on le coupe
        y, blanc = sans_amorce(parler('wˈi. ' + api + '.'))
        a = np.abs(y); i = np.where(a > a.max() * .02)[0]; y = y[i[0]:i[-1] + int(.07 * SR)].copy(); d = len(y) / SR
        if blanc and not trop_court(d, api) and d < .6 + .13 * len(api): break
    else:
        y = parler(api); a = np.abs(y); i = np.where(a > a.max() * .02)[0]; y = y[max(0, i[0] - int(.03 * SR)):i[-1] + int(.07 * SR)].copy()
    f = int(.006 * SR); y[:f] *= np.linspace(0, 1, f); f = int(.015 * SR); y[-f:] *= np.linspace(1, 0, f)
    fort = np.sqrt(np.mean(np.sort(np.abs(y))[-len(y) // 2:] ** 2)); y = np.clip(y / fort * .16, -.97, .97)
    e = lameenc.Encoder(); e.set_bit_rate(32); e.set_in_sample_rate(SR); e.set_out_sample_rate(SR); e.set_channels(1); e.set_quality(2); e.silence()
    return cle, bytes(e.encode((y * 32767).astype(np.int16).tobytes()) + e.flush()), len(y) / SR

def paquet(cle):  # même calcul que dans src/client/voix.ts
    return zlib.crc32(cle.encode()) % PAQUETS

def ecrire(fichier, sons):
    """[taille de l'index][index JSON : clé -> position, longueur][sons MP3 à la suite]"""
    index, p = {}, 0
    for c, o in sons: index[c] = [p, len(o)]; p += len(o)
    j = json.dumps(index, ensure_ascii=False, separators=(',', ':')).encode()
    with open(fichier, 'wb') as f: f.write(struct.pack('<I', len(j)) + j + b''.join(o for _, o in sons))

if __name__ == '__main__':
    liste, modele, sortie = sys.argv[1:]
    import espeakng_loader
    from phonemizer.backend import EspeakBackend
    from phonemizer.backend.espeak.wrapper import EspeakWrapper
    EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
    e = EspeakBackend('fr-fr', with_stress=True, tie='^', language_switch='remove-flags')
    L = json.load(open(liste)); mots = L['mots'] + [str(n) for n in range(101)]
    pron = [p.strip().replace('^', '').replace('-', '') for p in e.phonemize(mots)]
    travail = [('m:' + m, FORCE.get(m, p)) for m, p in zip(mots, pron) if p] + [('s:' + k, a) for k, a in L['syllabes'].items()]
    sons, durees = {}, []
    with ProcessPoolExecutor(os.cpu_count(), initializer=demarrer, initargs=(modele,)) as ex:
        for i, (c, o, d) in enumerate(ex.map(enregistrer, travail, chunksize=40)):
            sons[c] = o; durees.append((d, c))
            if i % 1000 == 0: print(i, '/', len(travail), flush=True)
    os.makedirs(sortie, exist_ok=True); durees.sort(); print('plus courts', durees[:8], 'plus longs', durees[-8:])
    base = {'m:' + m for m in L['base']} & sons.keys()
    ecrire(f'{sortie}/base.bin', [(c, sons[c]) for c in sorted(base)])
    for n in range(PAQUETS): ecrire(f'{sortie}/{n}.bin', [(c, o) for c, o in sorted(sons.items()) if c not in base and paquet(c) == n])
    print(len(sons), 'sons,', sum(map(len, sons.values())) // 1000, 'Ko')
