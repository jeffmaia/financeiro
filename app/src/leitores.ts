/* Leitores dos arquivos como saem dos bancos, sem reformatação nenhuma.
   Fatura Nubank em CSV (date,title,amount), extrato Nubank em CSV (Data,Valor,Identificador,Descrição)
   e fatura Mercado Pago, que só existe em PDF e chega aqui já como linhas de texto. */
import type { Importacao, TxBruta } from './tipos'

export const num = (s: string | number) => {
  const v = parseFloat(String(s).replace(/\s/g, '').replace(/R\$/g, '').replace(/\./g, '').replace(',', '.'))
  return isNaN(v) ? 0 : v
}
export const chave = (s: string) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')

export function linhasCsv(texto: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], f = '', q = false
  texto = texto.replace(/^﻿/, '')
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (q) { if (c === '"') { if (texto[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(f); f = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; row.push(f); if (row.some((x) => x !== '')) rows.push(row); row = []; f = '' }
    else f += c
  }
  row.push(f)
  if (row.some((x) => x !== '')) rows.push(row)
  return rows
}

export function tipoDoArquivo(texto: string): 'fatura' | 'conta' | null {
  const h = (texto.replace(/^﻿/, '').split(/\r?\n/)[0] || '').trim().toLowerCase()
  if (h === 'date,title,amount') return 'fatura'
  if (h.startsWith('data,valor,identificador')) return 'conta'
  return null
}

export function estabelecimento(titulo: string) {
  let m = titulo.replace(/\s-\sParcela.*$/i, '').trim()
  const e = m.match(/^Estorno de "(.*)"/i)
  if (e) m = e[1]
  if (/^IOF\b/i.test(m)) m = 'IOF'
  return m
}

export function lerFaturaNubank(texto: string, nome: string): Importacao {
  const v = nome.match(/(\d{4})-(\d{2})-(\d{2})/)
  const tx: TxBruta[] = linhasCsv(texto).slice(1)
    .map((r) => {
      const titulo = r[1] || ''
      const p = titulo.match(/\s-\sParcela\s(\d+)\/(\d+)\s*$/i)
      return { date: r[0], title: titulo, merchant: estabelecimento(titulo), amount: num(r[2]), pn: p ? +p[1] : 0, pof: p ? +p[2] : 0 }
    })
    .filter((t) => !/^Pagamento recebido/i.test(t.title))
  const due = v ? `${v[1]}-${v[2]}-${v[3]}` : undefined
  return { id: 'nubank_' + (due || Date.now()), kind: 'cartao', card: 'nubank', name: nome, due, tx, total: +tx.reduce((s, t) => s + t.amount, 0).toFixed(2) }
}

/* Do extrato guardamos só o tipo do movimento e o nome, sem CPF, banco ou número de conta */
export function lerExtratoNubank(texto: string, nome: string): Importacao {
  const tx: TxBruta[] = linhasCsv(texto).slice(1).map((r) => {
    const [d, m, y] = r[0].split('/')
    const desc = (r[3] || '').split(' - ')
    const resumo = desc.slice(0, 2).join(' - ')
    const banco = /mercado pago/i.test(r[3] || '') ? ' (Mercado Pago)' : ''
    return { date: `${y}-${m}-${d}`, amount: parseFloat(r[1]), desc: resumo + banco, title: '', merchant: '', pn: 0, pof: 0 }
  })
  const meses = [...new Set(tx.map((t) => t.date.slice(0, 7)))].sort()
  const mes = meses[meses.length - 1] || 'x'
  return { id: 'conta_' + mes, kind: 'conta', name: nome, month: mes, tx }
}

export function lerFaturaMercadoPago(linhas: string[], nome: string): Importacao {
  const tudo = linhas.join('\n')
  const dm = (s?: string) => { const m = s && s.match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined }
  const due = dm((tudo.match(/Vencimento:?\s*(\d{2}\/\d{2}\/\d{4})/) || tudo.match(/Vence em[\s\S]{0,80}?(\d{2}\/\d{2}\/\d{4})/) || [])[1])
  const close = dm((tudo.match(/Fechamento da fatura\s+(\d{2}\/\d{2}\/\d{4})/) || [])[1])
  const nextClose = dm((tudo.match(/Pr[oó]ximo fechamento\s+(\d{2}\/\d{2}\/\d{4})/) || [])[1])
  const ay = due ? +due.slice(0, 4) : new Date().getFullYear(), am = due ? +due.slice(5, 7) : 12
  const tx: TxBruta[] = []
  for (const bruta of linhas) {
    const l = bruta.replace(/\s+/g, ' ').trim()
    const m = l.match(/^(\d{2})\/(\d{2}) (.+?) (?:Parcela (\d+) de (\d+) )?(-?)\s?R\$ ?(-?[\d.]+,\d{2})$/)
    if (!m) continue
    const titulo = m[3].trim()
    if (/d[eé]bito autom[aá]tico da fatura|pagamento|^total/i.test(titulo)) continue
    const mes = +m[2]
    const y = mes > am ? ay - 1 : ay
    let v = num(m[7])
    if (m[6] === '-') v = -v
    tx.push({ date: `${y}-${m[2]}-${m[1]}`, title: titulo + (m[4] ? ` Parcela ${m[4]}/${m[5]}` : ''), merchant: titulo, amount: v, pn: m[4] ? +m[4] : 0, pof: m[5] ? +m[5] : 0 })
  }
  return { id: 'mercadopago_' + (due || Date.now()), kind: 'cartao', card: 'mercadopago', name: nome, due, close, nextClose, tx, total: +tx.reduce((s, t) => s + t.amount, 0).toFixed(2) }
}

/* Primeira sugestão de categoria para um estabelecimento novo. Depois disso vale a regra guardada */
const REGRAS: [RegExp, string][] = [
  [/^iof$/i, 'Taxas'],
  [/uber \*one|apple\.com|linkedin|anthropic|melimais|netflix|spotify|google|disney|hbo|prime video/i, 'Assinaturas'],
  [/mini extra|daki|pao de acucar|carrefour|frutaria|hortifruti|assai|atacad/i, 'Mercado'],
  [/petsuper|pet shop|petz|cobasi/i, 'Pet'],
  [/ifd\*|ifood|rappi/i, 'Delivery'],
  [/uber|99app|99 |metro|bilhete/i, 'Transporte'],
  [/saude|drogasil|raia|drogaria|clinica|qualidoc|consul|farma|lavoisier|hospital|psicolog/i, 'Saúde'],
  [/latam|gol linhas|azul linhas|airbnb|booking|hotel/i, 'Viagem'],
  [/inditex|fmt servicos|mercadolivre|mercadopago|^mp \*\d|amazon|shopee|kabum|fast shop|tok stok|livraria/i, 'Compras'],
]
export const categoriaSugerida = (m: string) => (REGRAS.find(([re]) => re.test(m)) || [0, 'Saídas e lazer'])[1] as string
