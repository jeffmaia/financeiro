/* Arquivar, mesclar e excluir categorias sem bagunçar o histórico.
   Arquivar tira a categoria das escolhas e do planejamento, mas os meses passados continuam iguais.
   Mesclar move todas as transações para outra categoria e guarda o que mudou, para poder desfazer.
   Excluir de vez só existe quando nenhuma transação usa a categoria. */
import { E, transacoes } from './estado'
import { iso, usoDaCategoria } from './calculo'
import { chave } from './leitores'
import type { Mesclagem } from './tipos'

export const podeExcluir = (cat: string) => cat !== 'Outros' && usoDaCategoria(cat).total === 0

export function arquivar(cat: string) { const c = E.categorias.find((x) => x.nome === cat); if (c && cat !== 'Outros') c.arquivada = iso(new Date()) }
export function reativar(cat: string) { const c = E.categorias.find((x) => x.nome === cat); if (c) delete c.arquivada }
export function excluir(cat: string) { if (podeExcluir(cat)) E.categorias = E.categorias.filter((c) => c.nome !== cat) }

export function mesclar(de: string, para: string): Mesclagem | null {
  const c = E.categorias.find((x) => x.nome === de)
  if (!c || de === para || de === 'Outros') return null
  const m: Mesclagem = { quando: new Date().toISOString(), de, para, n: usoDaCategoria(de).total, regras: [], partes: [], restos: [], cor: c.cor, icone: c.icone, teto: c.teto, fixa: c.fixa, pos: E.categorias.indexOf(c) }
  for (const [k, r] of Object.entries(E.regras)) if (r.cat === de) { r.cat = para; r.src = 'voce'; m.regras.push(k) }
  /* Estabelecimento sem regra que caía nessa categoria pelo palpite ganha uma regra, marcada para o desfazer apagar */
  for (const imp of Object.values(E.imports)) for (const t of transacoes(imp)) {
    const k = chave(t.merchant)
    if (!E.regras[k] && t.auto === de) { E.regras[k] = { cat: para, src: 'voce', nome: t.merchant }; m.regras.push('novo:' + k) }
  }
  for (const [id, a] of Object.entries(E.ajustes)) {
    a.partes?.forEach((p, i) => { if (p.cat === de) { p.cat = para; m.partes.push([id, i]) } })
    if (a.resto?.cat === de) { a.resto.cat = para; m.restos.push(id) }
  }
  E.categorias = E.categorias.filter((x) => x !== c)
  E.mesclagens = [m, ...(E.mesclagens || [])].slice(0, 20)
  return m
}

export function desfazer(m: Mesclagem) {
  if (!E.categorias.some((c) => c.nome === m.de)) E.categorias.splice(m.pos ?? E.categorias.length, 0, { nome: m.de, cor: m.cor, icone: m.icone, teto: m.teto, fixa: m.fixa })
  for (const k of m.regras) {
    if (k.startsWith('novo:')) delete E.regras[k.slice(5)]
    else if (E.regras[k]) E.regras[k].cat = m.de
  }
  for (const [id, i] of m.partes) { const p = E.ajustes[id]?.partes?.[i]; if (p) p.cat = m.de }
  for (const id of m.restos) { const r = E.ajustes[id]?.resto; if (r) r.cat = m.de }
  E.mesclagens = (E.mesclagens || []).filter((x) => x.quando !== m.quando)
}
