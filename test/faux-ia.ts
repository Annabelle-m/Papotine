// Le vrai serveur, avec une fausse IA qui répond ce que le test lui demande.
import index from '../src/serveur/index.ts'
import { Coeur as Vrai } from '../src/serveur/coeur.ts'
const ia = { run: async (_m: string, o: { messages: { content: string }[] }) => {
  const t = JSON.parse(o.messages[1].content).message as string
  if (t.includes('panne')) throw new Error('panne')
  if (t.includes('gros mot')) return { response: '{"phrase":"tu es idiot","mots":[{"ecrit":"gros","propose":"idiot"},{"ecrit":"absent","propose":"x"},{"ecrit":"mot","propose":"mots"}]}' }
  return { response: 'Voici : ```json\n{"phrase":"Je mange un gâteau","mots":[{"ecrit":"manje","propose":"mange"}]}\n```' }
} }
export class Coeur extends Vrai { constructor(ctx: DurableObjectState, env: never) { super(ctx, { ...(env as object), AI: ia } as never) } }
export default index
