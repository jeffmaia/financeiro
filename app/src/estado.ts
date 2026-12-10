/* Estado do app guardado no aparelho, com cópia opcional num repositório privado do GitHub (nuvem.ts) */
import type { Estado, Importacao, Tx } from './tipos'
import { ICONE_PADRAO } from './icones'
import { categoriaSugerida, chave, lerExtratoNubank, lerFaturaMercadoPago, lerFaturaNubank, tipoDoArquivo } from './leitores'

export const NAO = 'Não é gasto'
/* Cores do sistema do iPhone, na ordem em que as categorias novas recebem */
export const PALETA = ['#5856d6', '#ff9500', '#34c759', '#ff2d55', '#007aff', '#ff3b30', '#af52de', '#a2845e', '#00c7be', '#ffcc00', '#30b0c7', '#8e8e93', '#bf5af2', '#ff6482', '#66d4cf', '#ac8e68', '#5ac8fa', '#0a84ff', '#64d2ff', '#ffd60a']
const CATS_INICIAIS = ['Casa', 'Mercado', 'Delivery', 'Saídas e lazer', 'Transporte', 'Saúde', 'Pet', 'Compras', 'Viagem', 'Assinaturas', 'Contas e serviços', 'Taxas', 'Outros']
const CHAVE = 'financeiro:v1'

export function estadoVazio(): Estado {
  return {
    versao: 2,
    cartoes: [{ id: 'nubank', name: 'Nubank', fech: 1, venc: 8 }, { id: 'mercadopago', name: 'Mercado Pago', fech: 8, venc: 13 }],
    categorias: CATS_INICIAIS.map((nome, i) => ({ nome, cor: PALETA[i % PALETA.length], icone: ICONE_PADRAO[nome], fixa: nome === 'Assinaturas' })),
    regras: {}, ajustes: {}, parcial: {}, naoRenda: {}, imports: {},
  }
}

export let E: Estado = carregar()
function carregar(): Estado {
  try { const t = localStorage.getItem(CHAVE); if (t) { const v = JSON.parse(t); if (v.versao === 2) return { ...estadoVazio(), ...v } } } catch { /* sem armazenamento */ }
  return estadoVazio()
}
/* Troca o estado inteiro, usado quando a cópia do GitHub é mais nova que a do aparelho */
export function substituir(novo: Estado) { E = { ...estadoVazio(), ...novo }; salvar(false) }
const ouvintes: (() => void)[] = []
export const aoMudar = (f: () => void) => ouvintes.push(f)
export function salvar(tocar = true) {
  if (tocar) E.atualizadoEm = new Date().toISOString()
  try { localStorage.setItem(CHAVE, JSON.stringify(E)) } catch { /* sem armazenamento */ }
  ouvintes.forEach((f) => f())
}

/* Saídas da conta viram transações como as do cartão. O nome é o que vem depois do tipo do movimento */
const PREFIXO = /^(pagamento de boleto efetuado|transfer[eê]ncia enviada pelo pix|transfer[eê]ncia enviada|d[eé]bito autom[aá]tico|compra no d[eé]bito|pagamento de conta|pagamento efetuado)\s*-\s*/i
export const nomeDaConta = (d: string) => d.replace(PREFIXO, '').split(' - ')[0].trim() || d
export function categoriaDaConta(desc: string, nome: string) {
  if (/pagamento de fatura|\brdb\b|aplica[cç][aã]o|resgate|mercado pago/i.test(desc)) return NAO
  if (/enel|sabesp|comgas|condominio|aluguel|imobili/i.test(nome)) return 'Casa'
  if (/claro|vivo|tim |oi |net |mei|das /i.test(nome + ' ')) return 'Contas e serviços'
  const c = categoriaSugerida(nome)
  return c === 'Saídas e lazer' ? 'Outros' : c
}
const idTx = (fonte: string, t: { date: string; title?: string; desc?: string; amount: number }, n: number) =>
  fonte + ':' + t.date + ':' + chave(t.title || t.desc || '') + ':' + Math.round(t.amount * 100) + ':' + n

/* Todas as transações de uma importação, de cartão ou conta, com id estável */
export function transacoes(imp: Importacao): Tx[] {
  const vistos: Record<string, number> = {}
  const id = (fonte: string, t: { date: string; title?: string; desc?: string; amount: number }) => {
    const base = idTx(fonte, t, 0); const n = (vistos[base] = (vistos[base] ?? -1) + 1); return idTx(fonte, t, n)
  }
  if (imp.kind === 'conta') return imp.tx.filter((t) => t.amount < 0).map((t) => {
    const n = nomeDaConta(t.desc || '')
    return { ...t, id: id('conta', t), title: n, merchant: n, amount: -t.amount, fonte: 'conta', fonteNome: 'Conta', auto: categoriaDaConta(t.desc || '', n) }
  })
  const nomeCartao = E.cartoes.find((c) => c.id === imp.card)?.name || imp.card || ''
  return imp.tx.map((t) => ({ ...t, id: id(imp.card || 'cartao', t), fonte: imp.card || 'cartao', fonteNome: nomeCartao }))
}

export function aprender(txs: Tx[]) {
  for (const t of txs) {
    const k = chave(t.merchant)
    if (!E.regras[k]) { const c = t.auto || categoriaSugerida(t.merchant); E.regras[k] = { cat: E.categorias.find((x) => x.nome === c)?.arquivada ? 'Outros' : c, src: 'auto', nome: t.merchant } }
    if (!E.categorias.some((c) => c.nome === E.regras[k].cat) && E.regras[k].cat !== NAO)
      E.categorias.push({ nome: E.regras[k].cat, cor: PALETA[E.categorias.length % PALETA.length], icone: ICONE_PADRAO[E.regras[k].cat] || 'outros' })
  }
}

export function guardarImportacao(imp: Importacao) {
  E.imports[imp.id] = imp
  aprender(transacoes(imp))
  if (imp.card === 'mercadopago' && imp.nextClose && imp.due) {
    const mp = E.cartoes.find((c) => c.id === 'mercadopago')
    if (mp) { mp.fech = +imp.nextClose.slice(8, 10); mp.venc = +imp.due.slice(8, 10) }
  }
}

/* Lê um arquivo como veio do banco. Devolve uma frase curta sobre o que entrou */
export function importarTexto(nome: string, texto: string): string {
  const tipo = tipoDoArquivo(texto)
  if (tipo === 'fatura') { const i = lerFaturaNubank(texto, nome); guardarImportacao(i); return `Fatura Nubank com vencimento ${i.due?.split('-').reverse().join('/')}` }
  if (tipo === 'conta') { const i = lerExtratoNubank(texto, nome); guardarImportacao(i); return `Extrato da conta de ${i.month?.split('-').reverse().join('/')}` }
  if (/mercado ?pago/i.test(texto)) { const i = lerFaturaMercadoPago(texto.split(/\r?\n/), nome); guardarImportacao(i); return `Fatura Mercado Pago com vencimento ${i.due?.split('-').reverse().join('/')}` }
  return `${nome} não é um formato conhecido`
}

/* Mercado Pago só manda PDF. O texto é lido aqui mesmo, agrupando os pedaços pela altura na página */
export async function linhasDoPdf(arquivo: File): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist')
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise
  const saida: string[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const c = await (await doc.getPage(p)).getTextContent()
    const porY: Record<number, { x: number; s: string }[]> = {}
    for (const it of c.items as { str: string; transform: number[] }[]) {
      if (!it.str.trim()) continue
      const y = Math.round(it.transform[5] / 3) * 3
      ;(porY[y] = porY[y] || []).push({ x: it.transform[4], s: it.str })
    }
    Object.keys(porY).map(Number).sort((a, b) => b - a).forEach((y) => saida.push(porY[y].sort((a, b) => a.x - b.x).map((i) => i.s).join(' ')))
  }
  return saida
}

export async function importarArquivos(lista: FileList | File[]): Promise<string[]> {
  const msgs: string[] = []
  /* O primeiro arquivo de verdade tira os dados de exemplo. Categorias, cores, tetos e cartões ficam */
  if (E.exemplo) { const { categorias, cartoes } = E; E = { ...estadoVazio(), categorias, cartoes }; msgs.push('Os dados de exemplo saíram') }
  for (const f of Array.from(lista)) {
    try {
      if (/\.pdf$/i.test(f.name)) {
        const linhas = await linhasDoPdf(f)
        if (!/mercado ?pago/i.test(linhas.join(' '))) { msgs.push(`${f.name} não parece fatura do Mercado Pago`); continue }
        const i = lerFaturaMercadoPago(linhas, f.name); guardarImportacao(i); msgs.push(`Fatura Mercado Pago com ${i.tx.length} lançamentos`)
      } else msgs.push(importarTexto(f.name, await f.text()))
    } catch { msgs.push(`Não consegui ler ${f.name}`) }
  }
  salvar()
  return msgs
}

/* Carrega os arquivos de exemplo, os mesmos formatos dos bancos */
export async function carregarExemplo() {
  E = estadoVazio()
  const nomes: string[] = await (await fetch(`${import.meta.env.BASE_URL}demo/lista.json`, { cache: 'no-store' })).json()
  for (const n of nomes) importarTexto(n, await (await fetch(`${import.meta.env.BASE_URL}demo/${n}`)).text())
  /* Marcações que um uso real já teria feito */
  const marcar = (nome: string, extra: Partial<Estado['regras'][string]>) => { const k = chave(nome); if (E.regras[k]) E.regras[k] = { ...E.regras[k], ...extra, src: 'voce' } }
  marcar('IMOBILIARIA EXEMPLO', { fixa: true, apelido: 'Aluguel' })
  marcar('CONDOMINIO EDIFICIO EXEMPLO', { fixa: true, apelido: 'Condomínio' })
  marcar('ENEL SP', { fixa: true, apelido: 'Enel' })
  marcar('PSICOLOGA EXEMPLO', { cat: 'Saúde', fixa: true, apelido: 'Análise' })
  marcar('CLARO SA', { fixa: true, apelido: 'Claro' })
  marcar('DAS MEI', { fixa: true, apelido: 'MEI' })
  marcar('Latam Airlines', { cat: 'Viagem' })
  const tetos: Record<string, number> = { Casa: 4300, Mercado: 1500, Delivery: 450, 'Saídas e lazer': 1200, Transporte: 500, Saúde: 900, Pet: 300, Compras: 700, Viagem: 1000, Assinaturas: 460, 'Contas e serviços': 230 }
  E.categorias.forEach((c) => { if (tetos[c.nome]) c.teto = tetos[c.nome] })
  for (const k of Object.keys(E.imports)) if (E.imports[k].kind === 'conta') E.imports[k].tx.forEach((t) => { if (t.amount > 0 && /rdb|resgate/i.test(t.desc || '')) E.naoRenda[chave(t.desc || '')] = true })
  E.exemplo = true
  salvar()
}
