/* Moteur de lecture : découpe un mot français en syllabes orales,
   repère les lettres muettes et prépare le son de chaque syllabe.
   Un mot devient une liste de graphèmes {g: lettres, p: son, t: type}
   type : V voyelle, C consonne, G semi-voyelle (y), M muette */
const Lecture = /*@__PURE__*/ (() => {
  // Mots irréguliers : "lettres:son", "-" = muet
  const EX = {
    bientôt:'b:b i:i en:in t:t ô:o t:-', ai:'ai:é', riz:'r:r i:i z:-', œuf:'œu:eu f:f', œufs:'œu:eu fs:-', bœufs:'b:b œu:eu fs:-',
    femmes:'f:f e:a mm:m es:-', seconde:'s:s e:e c:g on:on d:d e:-', secondes:'s:s e:e c:g on:on d:d es:-', bonheur:'b:b o:o n:n h:- eu:eu r:r', comptes:'c:k om:on p:- t:t es:-', zoo:'z:z oo:o', gars:'g:g a:a rs:-', faisant:'f:f ai:e s:z an:an t:-', juin:'j:j u:w in:in',
    femme:'f:f e:a mm:m e:-', monsieur:'m:m on:e s:s i:y eu:eu r:-', messieurs:'m:m e:é ss:s i:y eu:eu rs:-',
    oui:'ou:w i:i', ouais:'ou:w ai:è s:-', eu:'eu:u', six:'s:s i:i x:s', dix:'d:d i:i x:s', sept:'s:s e:è p:- t:t', huit:'h:- ui:ui t:t',
    dixième:'d:d i:i x:z i:y è:è m:m e:-', sixième:'s:s i:i x:z i:y è:è m:m e:-', deuxième:'d:d eu:eu x:z i:y è:è m:m e:-',
    fils:'f:f i:i l:- s:s', est:'e:è st:-', et:'e:é t:-', es:'e:è s:-', automne:'au:o t:t o:o mn:n e:-', second:'s:s e:e c:g on:on d:-',
    pays:'p:p a:è y:i s:-', paysage:'p:p a:è y:i s:z a:a g:j e:-', aiguille:'ai:è g:g u:u i:i ll:y e:-', oignon:'oi:o gn:gn on:on', oignons:'oi:o gn:gn on:on s:-',
    album:'a:a l:l b:b u:o m:m', chorale:'ch:k o:o r:r a:a l:l e:-', orchestre:'o:o r:r ch:k e:è s:s t:t r:r e:-', chœur:'ch:k œu:eu r:r', écho:'é:é ch:k o:o',
    ville:'v:v i:i ll:l e:-', villes:'v:v i:i ll:l es:-', village:'v:v i:i ll:l a:a g:j e:-', villages:'v:v i:i ll:l a:a g:j es:-', mille:'m:m i:i ll:l e:-', tranquille:'t:t r:r an:an qu:k i:i ll:l e:-',
    ennui:'en:an n:n ui:ui', emmener:'em:an m:m e:e n:n er:é', emmène:'em:an m:m è:è n:n e:-', patience:'p:p a:a t:s i:y en:an c:s e:-', patient:'p:p a:a t:s i:y en:an t:-', client:'c:k l:l i:i en:an t:-',
    "aujourd'hui":"au:o j:j ou:ou r:r d':d h:- ui:ui", hier:'h:- i:y e:è r:r', pied:'p:p i:y ed:é', pieds:'p:p i:y ed:é s:-', tennis:'t:t e:è nn:n i:i s:s',
    dessous:'d:d e:e ss:s ou:ou s:-', dessus:'d:d e:e ss:s u:u s:-', ressembler:'r:r e:e ss:s em:an b:b l:l er:é', ressemble:'r:r e:e ss:s em:an b:b l:l e:-', clef:'c:k l:l ef:é', clé:'c:k l:l é:é',
    football:'f:f oo:ou t:t b:b a:o ll:l', foot:'f:f oo:ou t:t', week:'w:w ee:i k:k', end:'e:è n:n d:d', parc:'p:p a:a r:r c:k', temps:'t:t em:an ps:-', longtemps:'l:l on:on g:- t:t em:an ps:-', printemps:'p:p r:r in:in t:t em:an ps:-', corps:'c:k o:o r:r ps:-', doigt:'d:d oi:oi gt:-', doigts:'d:d oi:oi gts:-', vingt:'v:v in:in gt:-',
    pizza:'p:p i:i zz:dz a:a', maman:'m:m a:a m:m an:an', examen:'e:è x:gz a:a m:m en:in', août:'a:- oû:ou t:t', poêle:'p:p oê:oi l:l e:-', faisait:'f:f ai:e s:z ai:è t:-', faisons:'f:f ai:e s:z on:on s:-', sculpture:'s:s c:k u:u l:l p:- t:t u:u r:r e:-', compte:'c:k om:on p:- t:t e:-', compter:'c:k om:on p:- t:t er:é', gentil:'g:j en:an t:t i:i l:-', outil:'ou:ou t:t i:i l:-', fusil:'f:f u:u s:z i:i l:-', sourcil:'s:s ou:ou r:r c:s i:i l:-', yaourt:'y:y a:a ou:ou r:r t:t', suis:'s:s ui:ui s:-', ok:'o:o k:k é:é',ski:'s:s k:k i:i', maïs:'m:m a:a ï:i s:s', scie:'sc:s i:i e:-', papa:'p:p a:a p:p a:a', parfum:'p:p a:a r:r f:f um:in', lits:'l:l i:i ts:-',cahier:'c:k a:a h:- i:y er:é', cahiers:'c:k a:a h:- i:y er:é s:-', essuyer:'e:è ss:s u:ui y:y er:é', bonhomme:'b:b o:o n:n h:- o:o mm:m e:-', short:'sh:ch o:o r:r t:t', tee:'t:t ee:i', chewing:'ch:ch ew:ou i:i ng:n', cassis:'c:k a:a ss:s i:i s:s', noël:'n:n o:o ë:è l:l', œil:'œ:eu il:y', oeil:'oe:eu il:y', orgueil:'o:o r:r gu:g e:eu il:y'
  };
  // Consonnes finales qui se prononcent
  const FIN = new Set('bus ours os sens cactus hélas mars ouest net internet processus cet zut brut direct test sud gaz cap stop slip top index as autobus jadis virus maths lynx but chut cet sac'.split(' '));
  const ERC = new Set('mer fer hiver cher ver hier amer enfer super cuiller laser poster hamster tiger scooter master cancer'.split(' '));
  const NOMS_ENT = new Set('content souvent vent dent argent cent absent présent parent accident serpent différent lent intelligent urgent patient évident récent client excellent violent talent agent innocent prudent président continent couvent torrent'.split(' '));
  // Verbes au pluriel, reconnaissables même tout seuls
  const VERBES_ENT = /(ai|oi)ent$|^(peuvent|veulent|doivent|savent|disent|lisent|écrivent|boivent|vivent|suivent|mettent|prennent|apprennent|comprennent|viennent|reviennent|tiennent|mangent|jouent|parlent|chantent|dansent|regardent|arrivent|restent|passent|donnent|trouvent|cherchent|marchent|tombent|adorent|pensent|partent|sortent|sentent|attendent|entendent|perdent|courent|rigolent|pleurent|crient|rient|voient|croient)$/
  const VERBES_MENT = /^(aim|dorm|ferm|form|anim|calm|charm|arm|enferm|chôm|fum|allum|parfum|ram|sem|entam|exprim|s'exprim|réclam)ent$/;
  const VOY = 'aeiouyàâäéèêëîïôöùûüœæ';
  const isV = c => !!c && VOY.includes(c);

  function parse(w, ctx) {
    if (EX[w]) return EX[w].split(' ').map(x => { const i = x.lastIndexOf(':'), g = x.slice(0, i), p = x.slice(i + 1); return tok(g, p); });
    const T = []; let end = w.length, tail = '', m;
    const cut = n => { tail = w.slice(end - n, end) + tail; end -= n; };
    // petits mots en "es"
    if (/^(l|d|m|t|s|c)es$/.test(w)) return [tok(w[0], w[0] === 'c' ? 's' : w[0]), tok('es', 'é')];
    const pluriel = ctx && ctx.pluriel;
    const base = w.replace(/s$/, '');
    if (VERBES_ENT.test(w)) cut(3);
    else if (/[^aeiou]?ent$/.test(w) && w.length > 4 && !NOMS_ENT.has(w) && !/(i|v)ent$/.test(w.slice(0, 5)) && (VERBES_MENT.test(w) || (pluriel && !/ment$/.test(w))) ) cut(3);
    else if (FIN.has(w) || ERC.has(w)) {}
    else {
      const reste = n => /[aeiouyàâéèêëîïôùûœ]/.test(w.slice(0, end - n).replace(/^qu|(?<=g)u$/, '').replace(/^qu$/, ''));
      if (/es$/.test(w) && reste(2)) cut(2);
      else if (/e$/.test(w) && reste(1) && !/^(que)$/.test(w)) cut(1);
      else {
        if (/s$/.test(w)) cut(1); else if (/[^e]x$/.test(w) || /eux$|aux$/.test(w)) cut(1);
        const s = w.slice(0, end);
        if (/[^s]t$/.test(s) && !/^(huit|net|cet|sept)$/.test(s) && !/[ck]t$/.test(s) && !FIN.has(s)) cut(1);
        else if (/d$/.test(s) && !/^sud$/.test(s) && /[aeiourn]d$/.test(s)) cut(1);
        else if (/(p)$/.test(s) && /(ou|o|am|a)p$/.test(s) && !FIN.has(s)) cut(1);
        else if (/ng$/.test(s)) cut(1);
        else if (/anc$|omb$/.test(s)) cut(1);
      }
    }
    let i = 0;
    const add = (g, p) => { T.push(tok(g, p)); i += g.length; };
    const prev = () => T[T.length - 1];
    while (i < end) {
      const R = w.slice(i), S = w.slice(i, end), c = w[i], n = w[i + 1], nn = w[i + 2], P = prev(), at = k => i + k >= end;
      const vb = P && P.t === 'V';
      const nas = (k, c2) => { const x = w[i + k]; if (c2 === 'm') return x ? 'bp'.includes(x) : false; return !x || !(isV(x) || x === 'n' || x === 'm'); };
      if (m = /^(eau|œu|oeu)/.exec(S)) { add(m[0], m[0] === 'eau' ? 'o' : 'eu'); continue; }
      if (/^ueil/.test(R)) { add('ue', 'eu'); continue; }
      if (S.startsWith('ill') && vb && 'a è eu ou'.split(' ').includes(P.p)) { add('ill', 'y'); continue; }
      if (/^il(s?$)/.test(R) && S.startsWith('il') && vb && 'a è eu ou'.split(' ').includes(P.p)) { add('il', 'y'); continue; }
      if (S.startsWith('ll') && P && (P.g === 'i' || P.p === 'ui') && !/^(mill|illu|illi|pupi|distill|tranq)/.test(w)) { add('ll', 'y'); continue; }
      if (c === 'a' && /^(ail(s?$)|aill)/.test(R)) { add('a', 'a'); continue; }
      if (c === 'e' && /^(eil(s?$)|eill)/.test(R)) { add('e', 'è'); continue; }
      if (S.startsWith('oin') && !isV(w[i + 3])) { add('oin', 'oin'); continue; }
      if (/^o[iî]/.test(S)) { add(S.slice(0, 2), 'oi'); continue; }
      if (S.startsWith('oyen') && at(4)) { add('o', 'oi'); add('y', 'y'); add('en', 'in'); continue; }
      if (S.startsWith('oo')) { add('oo', 'ou'); continue; }
      if (/^emment/.test(R)) { add('e', 'a'); continue; }
      if (S.startsWith('oy') && isV(nn)) { add('o', 'oi'); add('y', 'y'); continue; }
      if (S.startsWith('ay') && isV(nn)) { add('a', 'è'); add('y', 'y'); continue; }
      if (S.startsWith('uy') && isV(nn)) { add('u', 'ui'); add('y', 'y'); continue; }
      if (/^(ain|ein)/.test(S) && nas(3)) { add(S.slice(0, 3), 'in'); continue; }
      if (/^aim$/.test(S) && end === w.length || /^aims$/.test(R)) { add('aim', 'in'); continue; }
      if (/^(a[iî]|ei)/.test(S)) { add(S.slice(0, 2), 'è'); continue; }
      if (S.startsWith('au')) { add('au', 'o'); continue; }
      if (/^o[uùû]/.test(S)) { add(S.slice(0, 2), 'ou'); continue; }
      if (/^e[uû]/.test(S)) { add(S.slice(0, 2), 'eu'); continue; }
      if (c === 'œ') { add('œ', 'eu'); continue; }
      if (S.startsWith('en') && nas(2)) {
        const ien = P && /[ié]$/.test(P.g) && (at(2)) && !/(quot|cl|pat|sc)i/.test(w);
        add('en', ien ? 'in' : 'an'); continue; }
      if (S.startsWith('an') && nas(2)) { add('an', 'an'); continue; }
      if (/^[ae]m/.test(S) && nas(2, 'm')) { add(S.slice(0, 2), 'an'); continue; }
      if (/^[iy]n/.test(S) && nas(2) || /^[iy]m/.test(S) && nas(2, 'm')) { add(S.slice(0, 2), 'in'); continue; }
      if (S.startsWith('un') && nas(2)) { add('un', 'un'); continue; }
      if (S.startsWith('on') && nas(2) || S.startsWith('om') && (nas(2, 'm') || i + 2 >= w.replace(/s$/, '').length)) { add(S.slice(0, 2), 'on'); continue; }
      if (S.startsWith('ui')) { add('ui', 'ui'); continue; }
      if (c === 'e') {
        if (at(1)) { const f = w[end];
          if (T.length === 1 && T[0].t === 'C' && !f || w === 'que' || w === 'ne') { add('e', 'e'); continue; }
          add('e', f === 't' || f === 's' ? 'è' : 'e'); continue; }
        if (S === 'ez') { add('ez', 'é'); continue; }
        if (S === 'er' && /^s?$/.test(tail) && !ERC.has(base) && !/^(vers|envers|divers|univers|travers)$/.test(w)) { add('er', 'é'); continue; }
        const a = w[i + 1], b = w[i + 2];
        if (/^ech[nr]/.test(R)) { add('e', 'è'); continue; }
        if (i === 1 && /^ress/.test(w)) { add('e', 'e'); continue; }
        if (!isV(a) && (a === 'x' || i + 2 >= end || a === b)) { add('e', 'è'); continue; }
        if (!isV(a) && !isV(b) && !/^([bcdfgptv][rl]|ch|ph|th|gn)/.test(w.slice(i + 1))) { add('e', 'è'); continue; }
        add('e', 'e'); continue;
      }
      if (c === 'é') { add('é', 'é'); continue; }
      if ('èêë'.includes(c)) { add(c, 'è'); continue; }
      if ('aàâ'.includes(c)) { add(c, 'a'); continue; }
      if ('oôö'.includes(c)) { add(c, 'o'); continue; }
      if (c === 'y' && isV(n) && (!P || vb)) { add('y', 'y'); continue; }
      if ('iîïy'.includes(c)) {
        const P2 = T[T.length - 2];
        const dur = P && P2 && P.t === 'C' && 'lr'.includes(P.p) && P2.t === 'C' && 'bcdfgkptv'.includes(P2.p);
        if (i + 1 < end && isV(n) && P && P.t === 'C' && !dur) add(c, 'y'); else add(c, 'i');
        continue; }
      if ('uùûü'.includes(c)) { add(c, 'u'); continue; }
      // consonnes
      if (S.startsWith('sch')) { add('sch', 'ch'); continue; }
      if (S.startsWith('ch')) { add('ch', 'rn'.includes(w[i + 2] || '-') ? 'k' : 'ch'); continue; }
      if (S.startsWith('sh')) { add('sh', 'ch'); continue; }
      if (S.startsWith('ph')) { add('ph', 'f'); continue; }
      if (S.startsWith('th')) { add('th', 't'); continue; }
      if (S.startsWith('rh')) { add('rh', 'r'); continue; }
      if (S.startsWith('gn')) { add('gn', 'gn'); continue; }
      if (S.startsWith('cqu')) { add('cqu', 'k'); continue; }
      if (S.startsWith('qu') || w.slice(i, i + 2) === 'qu') { add('qu', 'k'); continue; }
      if (S.startsWith('ck')) { add('ck', 'k'); continue; }
      if (/^sc[eiéèêy]/.test(R)) { add('sc', 's'); continue; }
      if (/^cc[eiéè]/.test(R)) { add('cc', 'ks'); continue; }
      if (/^gu[eiéèêy]/.test(R)) { add('gu', 'g'); continue; }
      if (/^ge[aâou]/.test(R)) { add('ge', 'j'); continue; }
      if (/^ti(on|en[ct]|el)/.test(R) && P && P.p !== 's' && !/^t/.test(w.slice(i - 1, i))) { add('t', 's'); continue; }
      if (c === 's' && n !== 's' && isV(w[i - 1]) && isV(n)) { add('s', 'z'); continue; }
      if (c === n && /[bcdfglmnprstz]/.test(c)) { add(c + c, c === 'c' ? 'k' : c); continue; }
      if (c === 'c') { add('c', /[eiéèêîy]/.test(n || '') ? 's' : 'k'); continue; }
      if (c === 'ç') { add('ç', 's'); continue; }
      if (c === 'g') { add('g', /[eiéèêîy]/.test(n || '') ? 'j' : 'g'); continue; }
      if (c === 'h') { add('h', '-'); continue; }
      if (c === 'q') { add('q', 'k'); continue; }
      if (c === 'x') { add('x', w.startsWith('ex') && i === 1 && isV(n) ? 'gz' : 'ks'); continue; }
      add(c, c);
    }
    if (tail) T.push(tok(tail, '-'));
    return T;
  }
  const VS = new Set('a é è i o u ou eu an on in un e oi oin ui'.split(' '));
  function tok(g, p) { return { g, p, t: p === '-' ? 'M' : VS.has(p) ? 'V' : p === 'y' ? 'G' : 'C' }; }

  // Regroupe les graphèmes autour de chaque voyelle
  function couper(T) {
    const noy = T.map((x, i) => x.t === 'V' ? i : -1).filter(i => i >= 0);
    if (noy.length < 2) return [T];
    const cuts = [];
    for (let k = 1; k < noy.length; k++) {
      const a = noy[k - 1], b = noy[k], idx = [];
      for (let i = a + 1; i < b; i++) if (T[i].t !== 'M') idx.push(i);
      let s = b;
      if (idx.length) {
        let j = idx.length - 1; s = idx[j];
        if (T[s].t === 'G' && j > 0) { j--; s = idx[j]; }
        if (j > 0 && 'lr'.includes(T[s].p) && 'bdfgkptv'.includes(T[idx[j - 1]].p)) s = idx[j - 1];
      }
      while (s - 1 > a && T[s - 1].t === 'M' && T[s - 1].g === 'h') s--;
      cuts.push(s);
    }
    const out = []; let p = 0;
    for (const c of cuts) { out.push(T.slice(p, c)); p = c; }
    out.push(T.slice(p)); return out;
  }
  // Écrit la syllabe comme la voix doit la lire
  const AVANT = new Set(['é', 'è', 'i', 'e', 'eu', 'in', 'ui']);
  function son(S) {
    const vi = S.findIndex(x => x.t === 'V'); if (vi < 0) return S.map(x => x.g).join('');
    const v = S[vi].p, on = S.slice(0, vi).filter(x => x.t !== 'M').map(x => x.p), co = S.slice(vi + 1).filter(x => x.t !== 'M').map(x => x.p);
    let r = on.map((p, i) => {
      const last = i === on.length - 1;
      if (p === 'k') return last && AVANT.has(v) && v !== 'ui' ? 'qu' : 'c';
      if (p === 'g') return last && AVANT.has(v) ? 'gu' : 'g';
      if (p === 'ks') return 'x'; if (p === 'w') return 'ou';
      if (p === 'y') return i ? 'i' : 'y'; return p; }).join('');
    if (!r && !co.length) return ({ a: 'ah', o: 'oh', eu: 'euh', e: 'euh', oi: 'oua' })[v] || v;
    r += v === 'e' ? 'eu' : v === 'in' && r.endsWith('i') ? 'en' : v === 'è' && co.length === 1 && co[0] === 'y' ? 'e' : v;
    if (co.length) r += co.map((p, i) => {
      if (i < co.length - 1) return p === 'k' && co[i + 1] === 's' ? '' : p === 'k' ? 'c' : p;
      if (p === 's' && co[i - 1] === 'k') return 'xe';
      return { k: 'que', g: 'gue', s: co.length > 1 ? 'se' : 'sse', y: v === 'i' ? 'lle' : 'ille', ks: 'xe', t: co.length > 1 ? 'te' : 'tte' }[p] || p + 'e'; }).join('');
    return r;
  }
  // Clé des sons de la syllabe, pour retrouver son enregistrement : « ch.o », « l.a »
  function sons(S) {
    const T = S.filter(x => x.t !== 'M'), v = T.findIndex(x => x.t === 'V'), fin = T[v + 1] && T[v + 1].p;
    return T.map((x, i) => i !== v || !fin || fin === 'z' ? x.p : x.p === 'o' && x.g.toLowerCase() === 'o' ? 'O' : x.p === 'eu' ? 'EU' : x.p).join('.');
  }
  const cache = new Map();
  function mot(brut, ctx) {
    const key = brut + (ctx && ctx.pluriel ? '|p' : ''); if (cache.has(key)) return cache.get(key);
    const w = brut.toLowerCase().replace(/’/g, "'"); let T, m;
    if (EX[w]) T = parse(w);
    else if (m = /^(qu|[ldjcmtsn])'(.+)$/.exec(w)) T = [tok(m[1] + "'", m[1] === 'qu' ? 'k' : m[1] === 'c' ? 's' : m[1])].concat(parse(m[2], ctx));
    else T = parse(w, ctx);
    let i = 0; T.forEach(x => { x.g = brut.substr(i, x.g.length); i += x.g.length; });
    const res = couper(T).map(S => ({ parts: S.map(x => ({ g: x.g, muet: x.t === 'M' })), son: son(S), ph: sons(S) }));
    if (cache.size > 3000) cache.clear(); cache.set(key, res); return res;
  }
  const MOT = /[\p{L}]+(?:['’][\p{L}]+)*/gu;
  // Découpe une phrase : [{txt}] ou [{mot, syl}]
  function phrase(txt) {
    const out = []; let p = 0, plur = false;
    for (const m of txt.matchAll(MOT)) {
      const entre = txt.slice(p, m.index); if (entre) out.push({ txt: entre });
      if (/[.!?\n]/.test(entre)) plur = false;
      const l = m[0].toLowerCase();
      out.push({ mot: m[0], syl: mot(m[0], { pluriel: plur }) });
      if (/^(ils|elles|les|des|mes|tes|ses|nos|vos|leurs|ces|enfants)$/.test(l)) plur = true;
      p = m.index + m[0].length;
    }
    if (p < txt.length) out.push({ txt: txt.slice(p) }); return out;
  }
  // Clé sonore : deux mots qui se prononcent pareil ont la même clé
  function cle(w) { return mot(w).map(s => s.son).join('').replace(/ille$/, 'y').replace(/([^aeiouyéè])\1/g, '$1').replace(/qu|c(?![h])/g, 'k').replace(/un|in/g, '1').replace(/è|é/g, 'E').replace(/eu(?!h)/g, '2').replace(/(tt|ss|[a-z])e$/, '$1').replace(/euh/g, '2').replace(/ah/g, 'a').replace(/oh/g, 'o').replace(/([a-z])\1/g, '$1'); }
  return { mot, phrase, cle, MOT };
})();
export default Lecture;
