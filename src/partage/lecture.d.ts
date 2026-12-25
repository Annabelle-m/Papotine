export type Syllabe = { parts: { g: string; muet: boolean }[]; son: string; ph: string }
export type Morceau = { txt: string; mot?: undefined; syl?: undefined } | { mot: string; syl: Syllabe[]; txt?: undefined }
declare const Lecture: {
  mot(brut: string, ctx?: { pluriel: boolean }): Syllabe[]
  phrase(txt: string): Morceau[]
  cle(mot: string): string
  MOT: RegExp
}
export default Lecture
