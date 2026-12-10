/* Contas do app. Ciclo dos cartões, competência, fixo e variável, sobra do mês que vem */
import { E, NAO, transacoes } from './estado'
import { chave } from './leitores'
import type { Cartao, Importacao, Tx } from './tipos'

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const pd = (s: string) => { const [y, m, d] = s.split('-'); return new Date(+y, +m - 1, +d) }
const pad = (n: number) => String(n).padStart(2, '0')
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const ym = (d: Date) => d.getFullYear() * 12 + d.getMonth()
export const nomeMes = (k: string) => MESES[+k.slice(5, 7) - 1]
export const mesAnterior = (k: string) => { const d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 2, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}` }

/* Regras e marcações */
export const regraDe = (m: string) => E.regras[chave(m)]
export const categoriaDe = (t: Tx) => regraDe(t.merchant)?.cat || t.auto || 'Outros'
export const nomeDe = (t: Tx) => regraDe(t.merchant)?.apelido || t.title
export const categoria = (nome: string) => E.categorias.find((c) => c.nome === nome)
export const corDe = (nome: string) => (nome === NAO ? 'var(--suave)' : categoria(nome)?.cor || '#3f4a5a')
export const fixaPelaCategoria = (cat: string) => !!categoria(cat)?.fixa
export const ehFixa = (t: Tx, cat = categoriaDe(t)) => cat !== NAO && !t.pof && (fixaPelaCategoria(cat) || !!regraDe(t.merchant)?.fixa)

/* Competência de uma fatura é o mês anterior ao vencimento */
export const competencia = (i: Importacao) => { const d = pd(i.due!); return iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)).slice(0, 7) }
const faturas = () => Object.values(E.imports).filter((i) => i.kind === 'cartao' && i.due)
const extratos = () => Object.values(E.imports).filter((i) => i.kind === 'conta')
export const mesesDisponiveis = () => [...new Set([...faturas().map(competencia), ...extratos().map((i) => i.month!)])].sort()

/* Pedaços de um mês, já com as divisões que o Jeff fez. Cada pedaço tem categoria própria */
export type Pedaco = { tx: Tx; nome: string; cat: string; v: number; fixa: boolean; parte?: boolean }
export function transacoesDoMes(m: string): Tx[] {
  return [...faturas().filter((i) => competencia(i) === m).flatMap(transacoes), ...extratos().flatMap(transacoes).filter((t) => t.date.slice(0, 7) === m)]
}
export function pedacos(t: Tx): Pedaco[] {
  const cat = categoriaDe(t)
  const partes = E.ajustes[t.id]?.partes?.filter((p) => p.v) || []
  if (!partes.length) return [{ tx: t, nome: nomeDe(t), cat, v: t.amount, fixa: ehFixa(t, cat) }]
  const resto = t.amount - partes.reduce((s, p) => s + p.v, 0)
  return [...partes.map((p) => ({ tx: t, nome: p.nome || nomeDe(t), cat: p.cat, v: p.v, fixa: ehFixa(t, p.cat), parte: true })), ...(Math.abs(resto) >= 0.01 ? [{ tx: t, nome: nomeDe(t), cat, v: resto, fixa: ehFixa(t, cat), parte: true }] : [])]
}
export const pedacosDoMes = (m: string) => transacoesDoMes(m).flatMap(pedacos)
export type Grupo = { cat: string; v: number; fixo: number; itens: Pedaco[] }
export function porCategoria(m: string): Grupo[] {
  const g: Record<string, Grupo> = {}
  for (const p of pedacosDoMes(m)) { const x = (g[p.cat] = g[p.cat] || { cat: p.cat, v: 0, fixo: 0, itens: [] }); x.v += p.v; if (p.fixa) x.fixo += p.v; x.itens.push(p) }
  return Object.values(g).filter((x) => x.cat !== NAO && x.v >= 1).sort((a, b) => b.v - a.v)
}
export function fixoVariavel(m: string) {
  const ps = pedacosDoMes(m).filter((p) => p.cat !== NAO)
  const fixo = ps.filter((p) => p.fixa).reduce((s, p) => s + p.v, 0)
  const total = ps.reduce((s, p) => s + p.v, 0)
  return { fixo, variavel: total - fixo, total }
}
/* Gasto acumulado dia a dia, pela data da compra */
export function acumulado(m: string): number[] {
  const dias = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate()
  const por = new Array(dias).fill(0)
  for (const p of pedacosDoMes(m)) if (p.cat !== NAO) por[Math.min(dias, +p.tx.date.slice(8, 10)) - 1] += p.v
  let s = 0
  return por.map((v) => (s += v))
}

/* Renda é o que entrou na conta no mês, menos o que foi marcado como não renda */
export function renda(m?: string) {
  const c = m ? extratos().find((i) => i.month === m) : extratos().sort((a, b) => (a.month! < b.month! ? 1 : -1))[0]
  if (!c) return { v: 0, mes: undefined as string | undefined, itens: [] as { k: string; desc: string; v: number; n: number }[] }
  const g: Record<string, { k: string; desc: string; v: number; n: number }> = {}
  c.tx.filter((t) => t.amount > 0).forEach((t) => { const k = chave(t.desc || ''); const x = (g[k] = g[k] || { k, desc: t.desc || '', v: 0, n: 0 }); x.v += t.amount; x.n++ })
  const itens = Object.values(g).sort((a, b) => b.v - a.v)
  return { v: itens.filter((i) => !E.naoRenda[i.k]).reduce((s, i) => s + i.v, 0), mes: c.month, itens }
}

/* Ciclo de um cartão a partir de hoje */
export function ciclo(c: Cartao, t: Date) {
  let fecha = new Date(t.getFullYear(), t.getMonth(), c.fech)
  if (fecha <= t) fecha = new Date(t.getFullYear(), t.getMonth() + 1, c.fech)
  let vence = new Date(fecha.getFullYear(), fecha.getMonth(), c.venc)
  if (vence <= fecha) vence = new Date(fecha.getFullYear(), fecha.getMonth() + 1, c.venc)
  return { fecha, vence, faltam: Math.round((+fecha - +t) / 864e5) }
}
const ultimaFatura = (card: string) => faturas().filter((i) => i.card === card).sort((a, b) => (a.due! < b.due! ? 1 : -1))[0]
export function parcelasPara(card: string, vence: Date) {
  const imp = ultimaFatura(card)
  if (!imp) return 0
  const k = ym(vence) - ym(pd(imp.due!))
  if (k <= 0) return 0
  return imp.tx.filter((t) => t.pof && t.pn + k <= t.pof).reduce((s, t) => s + t.amount, 0)
}
/* Fixas reais tiradas dos últimos arquivos, uma linha por estabelecimento */
export type Fixa = { merchant: string; nome: string; cat: string; fonte: string; dia: number; v: number; pelaCategoria: boolean }
export function fixas(): Fixa[] {
  const out: Record<string, Fixa> = {}
  const add = (t: Tx) => {
    for (const p of pedacos(t)) {
      if (!p.fixa) continue
      const k = t.fonte + '|' + chave(t.merchant) + '|' + p.cat
      const d = +t.date.slice(8, 10)
      const o = (out[k] = out[k] || { merchant: t.merchant, nome: p.nome, cat: p.cat, fonte: t.fonteNome, dia: d, v: 0, pelaCategoria: fixaPelaCategoria(p.cat) && !regraDe(t.merchant)?.fixa })
      o.v += p.v; o.dia = Math.max(o.dia, d)
    }
  }
  const c = extratos().sort((a, b) => (a.month! < b.month! ? 1 : -1))[0]
  if (c) transacoes(c).forEach(add)
  E.cartoes.forEach((cd) => { const i = ultimaFatura(cd.id); if (i) transacoes(i).forEach(add) })
  return Object.values(out).filter((o) => o.v >= 1).sort((a, b) => a.dia - b.dia)
}
const fixasDe = (fonte: string) => fixas().filter((f) => f.fonte === fonte).reduce((s, f) => s + f.v, 0)

/* Quanto cada cartão cobra num mês: fatura fechada, senão o parcial digitado, senão parcelas e fixas previstas */
export type Cobranca = { c: Cartao; v: number; como: 'fechada' | 'aberta' | 'prevista'; vence: Date; aberta?: boolean; previsto: number }
export function cobrancaDoCartao(c: Cartao, mes: Date, hoje: Date): Cobranca {
  const cy = ciclo(c, hoje)
  const fechada = faturas().find((i) => i.card === c.id && ym(pd(i.due!)) === ym(mes) && pd(i.due!) >= new Date(hoje.getFullYear(), hoje.getMonth(), 1))
  if (fechada) return { c, v: fechada.total || 0, como: 'fechada', vence: pd(fechada.due!), previsto: 0 }
  const fixasCartao = fixasDe(c.name)
  if (ym(cy.vence) === ym(mes)) {
    const previsto = parcelasPara(c.id, cy.vence) + fixasCartao
    const p = E.parcial[c.id]
    const digitado = p && p.due === iso(cy.vence) ? p.v : null
    return { c, v: digitado ?? previsto, como: digitado != null ? 'aberta' : 'prevista', vence: cy.vence, aberta: true, previsto }
  }
  const vence = new Date(mes.getFullYear(), mes.getMonth(), c.venc)
  const previsto = parcelasPara(c.id, vence) + fixasCartao
  return { c, v: previsto, como: 'prevista', vence, previsto }
}
export function plano(hoje: Date, desloc: number) {
  const mes = new Date(hoje.getFullYear(), hoje.getMonth() + desloc, 1)
  const fixoConta = fixasDe('Conta')
  const cartoes = E.cartoes.map((c) => cobrancaDoCartao(c, mes, hoje))
  return { mes, fixoConta, cartoes, total: fixoConta + cartoes.reduce((s, x) => s + x.v, 0) }
}
