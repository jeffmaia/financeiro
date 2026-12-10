export type TxBruta = { date: string; title: string; merchant: string; amount: number; pn: number; pof: number; desc?: string }
export type Importacao = {
  id: string; kind: 'cartao' | 'conta'; card?: string; name: string
  due?: string; close?: string; nextClose?: string; month?: string
  tx: TxBruta[]; total?: number
}
/* Transação já unificada, de cartão ou conta, com identificador estável */
export type Tx = TxBruta & { id: string; fonte: string; fonteNome: string; auto?: string }
export type Parte = { nome: string; cat: string; v: number }
export type Ajuste = { nota?: string; partes?: Parte[]; resto?: { nome?: string; cat?: string } }
export type Regra = { cat: string; src: 'auto' | 'voce'; nome: string; fixa?: boolean; apelido?: string }
export type Categoria = { nome: string; cor: string; icone?: string; fixa?: boolean; teto?: number; arquivada?: string }
/* Registro de uma mesclagem, com o que mudou para poder desfazer */
export type Mesclagem = { quando: string; de: string; para: string; n: number; regras: string[]; partes: [string, number][]; restos: string[]; cor: string; icone?: string; teto?: number; fixa?: boolean; pos?: number }
export type Cartao = { id: string; name: string; fech: number; venc: number }
export type Estado = {
  versao: number
  cartoes: Cartao[]
  categorias: Categoria[]
  regras: Record<string, Regra>
  ajustes: Record<string, Ajuste>
  parcial: Record<string, { v: number; due: string }>
  naoRenda: Record<string, boolean>
  somarPlanejado?: boolean
  exemplo?: boolean
  mesclagens?: Mesclagem[]
  atualizadoEm?: string
  imports: Record<string, Importacao>
}
