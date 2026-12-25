import { refuser } from './outils.ts'

export const MAX_PHOTO = 6 * 1024 * 1024, MAX_VIDEO = 15 * 1024 * 1024, BLOC = 1024 * 1024
export type Media = { genre: 'photo' | 'video'; mime: string; octets: Uint8Array }
const ascii = (o: Uint8Array, i: number, n: number) => String.fromCharCode(...o.subarray(i, i + n))

/** On ne croit pas le type annoncé : on regarde les premiers octets, puis on retire la position GPS et les autres infos cachées. */
export function preparerMedia(o: Uint8Array): Media {
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) {
    if (o.length > MAX_PHOTO) refuser(413, 'Cette photo est trop lourde.')
    return { genre: 'photo', mime: 'image/jpeg', octets: nettoyerJpeg(o) }
  }
  if (ascii(o, 4, 4) === 'ftyp') {
    if (/^(heic|heix|mif1|msf1|avif|hevc)/.test(ascii(o, 8, 4))) refuser(415, 'Ce format de photo ne passe pas ici.')
    if (o.length > MAX_VIDEO) refuser(413, 'Cette vidéo est trop lourde (15 Mo maximum).')
    const c = o.slice(); nettoyerMp4(c, 0, c.length, 0)
    return { genre: 'video', mime: ascii(o, 8, 2) === 'qt' ? 'video/quicktime' : 'video/mp4', octets: c }
  }
  return refuser(415, 'Seules les photos JPEG et les vidéos MP4 sont acceptées.')
}

/** Recopie un JPEG sans ses blocs d'informations (EXIF, GPS, commentaires). */
function nettoyerJpeg(o: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [o.subarray(0, 2)]
  let i = 2
  while (i + 4 <= o.length) {
    if (o[i] !== 0xff) return refuser(415, 'Cette photo est abîmée.')
    const m = o[i + 1]
    if (m === 0xff) { i++; continue }
    if (m === 0xda) { parts.push(o.subarray(i)); return assembler(parts) } // début de l'image : la suite est gardée
    const l = (o[i + 2] << 8) | o[i + 3]
    if (l < 2 || i + 2 + l > o.length) break
    // APP0 (JFIF), APP2 (couleurs) et APP14 (Adobe) servent à l'affichage ; les autres APPn et commentaires partent
    const info = (m >= 0xe0 && m <= 0xef && m !== 0xe0 && m !== 0xe2 && m !== 0xee) || m === 0xfe
    const mpf = m === 0xe2 && ascii(o, i + 4, 3) === 'MPF'
    if (!info && !mpf) parts.push(o.subarray(i, i + 2 + l))
    i += 2 + l
  }
  return refuser(415, 'Cette photo est abîmée.')
}
function assembler(p: Uint8Array[]): Uint8Array {
  const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0
  for (const x of p) { r.set(x, i); i += x.length }
  return r
}

/** Dans une vidéo, le lieu est rangé dans des boîtes « udta », « meta » ou « uuid » : on les vide sans décaler le reste. */
function nettoyerMp4(o: Uint8Array, de: number, a: number, prof: number): void {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength)
  let i = de
  while (i + 8 <= a) {
    let t = v.getUint32(i), entete = 8
    const type = ascii(o, i + 4, 4)
    if (t === 1 && i + 16 <= a) { t = Number(v.getBigUint64(i + 8)); entete = 16 }
    if (t === 0) t = a - i
    if (t < entete || i + t > a) return
    if (['udta', 'meta', 'uuid'].includes(type)) { o.set([0x66, 0x72, 0x65, 0x65], i + 4); o.fill(0, i + entete, i + t) } // « free »
    else if (prof < 6 && ['moov', 'trak', 'mdia', 'minf', 'moof', 'traf'].includes(type)) nettoyerMp4(o, i + entete, i + t, prof + 1)
    i += t
  }
}
