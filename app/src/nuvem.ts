/* Cópia dos dados num repositório privado do GitHub, só de dados, no mesmo modelo do app de calistenia.
   O app guarda tudo no aparelho primeiro. A cada mudança, ao abrir e quando a internet volta, envia o estado
   inteiro como dados.json. Cada envio vira uma versão no histórico do GitHub. Ao abrir, se a cópia do GitHub
   for mais nova que a do aparelho, ela substitui a do aparelho. Dados de exemplo nunca são enviados. */
import { aoMudar, E, substituir } from './estado'
import type { Estado } from './tipos'

const ARQUIVO = 'dados.json', API = 'https://api.github.com', CHAVE = 'financeiro:nuvem'
type Config = { repo?: string; token?: string; ultimaEm?: string; pendente?: boolean; erro?: string }
const ler = (): Config => { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}') } catch { return {} } }
const gravar = (c: Config) => { try { localStorage.setItem(CHAVE, JSON.stringify(c)) } catch { /* sem armazenamento */ } ouvintes.forEach((f) => f()) }
const mudar = (p: Partial<Config>) => gravar({ ...ler(), ...p })
const ouvintes: (() => void)[] = []
export const aoMudarNuvem = (f: () => void) => ouvintes.push(f)

export const estadoNuvem = () => { const c = ler(); return { ligada: !!(c.repo && c.token), repo: c.repo, ultimaEm: c.ultimaEm, pendente: !!c.pendente, erro: c.erro } }

async function chamar(caminho: string, init: RequestInit = {}) {
  const c = ler()
  const r = await fetch(`${API}/repos/${c.repo}/${caminho}`, { ...init, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${c.token}`, 'X-GitHub-Api-Version': '2022-11-28' } })
  if (r.status === 401) throw new Error('A chave do GitHub não vale mais. Crie outra e conecte de novo.')
  if (r.status === 404 && init.method !== 'PUT') return null
  if (r.status === 403 || r.status === 404) throw new Error('A chave não tem acesso a esse repositório. Confira o nome e a permissão de conteúdo.')
  if (!r.ok) throw new Error(`O GitHub respondeu ${r.status}`)
  return r.json()
}
const paraBase64 = (t: string) => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s) }
const deBase64 = (b: string) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), (c) => c.charCodeAt(0)))

async function lerRemoto(): Promise<{ dados: Estado; sha: string } | null> {
  const r = await chamar(`contents/${ARQUIVO}`)
  if (!r) return null
  /* Arquivo grande vem sem conteúdo, então busca pelo blob */
  const texto = r.content ? deBase64(r.content) : deBase64((await chamar(`git/blobs/${r.sha}`))?.content || '')
  return { dados: JSON.parse(texto), sha: r.sha }
}

let enviando: Promise<void> | null = null, timer = 0
/* Traz do GitHub se lá estiver mais novo, ou se o aparelho só tem exemplo. Depois envia o que mudou aqui */
export function sincronizar(motivo = 'atualiza dados'): Promise<void> {
  if (!estadoNuvem().ligada) return Promise.resolve()
  if (enviando) return enviando.then(() => sincronizar(motivo))
  enviando = (async () => {
    mudar({ pendente: true })
    if (!navigator.onLine) return
    try {
      const remoto = await lerRemoto()
      if (remoto && (E.exemplo || (remoto.dados.atualizadoEm || '') > (E.atualizadoEm || ''))) { substituir(remoto.dados); return concluir() }
      if (E.exemplo) return concluir()
      const conteudo = JSON.stringify(E)
      if (remoto && remoto.dados.atualizadoEm === E.atualizadoEm) return concluir()
      await chamar(`contents/${ARQUIVO}`, { method: 'PUT', body: JSON.stringify({ message: motivo, content: paraBase64(conteudo), ...(remoto ? { sha: remoto.sha } : {}) }) })
      concluir()
    } catch (e) { mudar({ erro: (e as Error).message }); console.error('[financeiro] cópia no GitHub', e) }
  })().finally(() => { enviando = null })
  return enviando
}
const concluir = () => mudar({ pendente: false, erro: undefined, ultimaEm: new Date().toISOString() })

export async function conectar(nomeRepo: string, chave: string) {
  const repo = nomeRepo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '')
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Use o formato dono/repositório, como jeffmaia/financeiro-dados')
  const r = await fetch(`${API}/repos/${repo}`, { headers: { Authorization: `Bearer ${chave.trim()}` }, cache: 'no-store' })
  if (!r.ok) throw new Error(r.status === 401 ? 'Chave inválida.' : 'Repositório não encontrado com essa chave.')
  const info = await r.json()
  if (!info.private) throw new Error('Esse repositório é público. Use um repositório privado para os dados.')
  if (info.permissions && !info.permissions.push) throw new Error('A chave não pode escrever nesse repositório.')
  gravar({ repo, token: chave.trim() })
  await sincronizar('conecta aparelho')
  const erro = estadoNuvem().erro
  if (erro) throw new Error(erro)
}
export const desconectar = () => gravar({})

export function ligarNuvem() {
  const logo = (motivo: string) => { clearTimeout(timer); timer = window.setTimeout(() => sincronizar(motivo), 2000) }
  aoMudar(() => { if (estadoNuvem().ligada && !E.exemplo) logo('atualiza dados') })
  addEventListener('online', () => estadoNuvem().pendente && logo('envia o que ficou sem internet'))
  if (estadoNuvem().ligada) sincronizar('abre o app')
}
