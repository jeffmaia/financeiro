import { MESES } from './calculo'
import { brl } from './graficos'
/* Escolhas de tela que valem nas duas abas */
export const ui: { mes: string | null; categoria: string | null; editando: string | null; aba: 'acompanhar' | 'alimentar' | 'config'; filtroFV: 'tudo' | 'fixo' | 'variavel'; ritmo: 'dia' | 'acumulado'; cartaoParc: string } =
  { mes: null, categoria: null, editando: null, aba: 'acompanhar', filtroFV: 'tudo', ritmo: 'dia', cartaoParc: '' }

const curto = (k: string) => MESES[+k.slice(5, 7) - 1].slice(0, 3)

/* Seletor em duas partes, que aguenta anos de dados. O ano fica com setas, e os doze meses dele aparecem abaixo */
export function seletorDeAno(meses: string[], m: string) {
  const anos = [...new Set(meses.map((k) => k.slice(0, 4)))], a = m.slice(0, 4), i = anos.indexOf(a)
  const seta = (d: number, ok: boolean, rot: string, p: string) => `<button class="seta" data-ano="${d}" ${ok ? '' : 'disabled'} aria-label="${rot}"><svg width="10" height="16" viewBox="0 0 10 16"><path d="${p}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`
  return `<div class="seletor-ano">${seta(-1, i > 0, 'Ano anterior', 'M8 2L2 8l6 6')}<b>${a}</b>${seta(1, i < anos.length - 1, 'Próximo ano', 'M2 2l6 6-6 6')}</div>`
}
export function mesesDoAno(meses: string[], m: string) {
  const a = m.slice(0, 4)
  return `<div class="meses12" role="tablist" aria-label="Meses de ${a}">${MESES.map((n, i) => { const k = `${a}-${String(i + 1).padStart(2, '0')}`, tem = meses.includes(k)
    return `<button role="tab" data-mes-k="${k}" aria-selected="${k === m}" ${tem ? '' : 'disabled'} aria-label="${n} de ${a}">${n.slice(0, 3)}</button>` }).join('')}</div>`
}
export function ligarSeletor(raiz: HTMLElement, meses: string[], mudou: (m: string) => void) {
  raiz.querySelectorAll<HTMLButtonElement>('[data-mes-k]').forEach((b) => (b.onclick = () => mudou(b.dataset.mesK!)))
  raiz.querySelectorAll<HTMLButtonElement>('[data-ano]').forEach((b) => (b.onclick = () => {
    const anos = [...new Set(meses.map((k) => k.slice(0, 4)))], a = anos[anos.indexOf(ui.mes!.slice(0, 4)) + +b.dataset.ano!]
    if (!a) return
    const mesmo = a + ui.mes!.slice(4), doAno = meses.filter((k) => k.startsWith(a))
    mudou(meses.includes(mesmo) ? mesmo : +b.dataset.ano! < 0 ? doAno[doAno.length - 1] : doAno[0])
  }))
}
export { curto }

/* Texto legível sobre uma cor de fundo */
export function textoSobre(hex: string) {
  const h = hex.replace('#', ''); if (h.length !== 6) return '#fff'
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.42 ? '#1c1c1e' : '#ffffff'
}

/* Diferença contra o mês anterior. Gastar mais fica vermelho, gastar menos fica verde */
export function delta(atual: number, antes: number | null, rot: string) {
  if (antes == null) return ''
  const d = atual - antes
  if (Math.abs(d) < 1) return `<span class="delta igual">igual a ${rot}</span>`
  return `<span class="delta ${d > 0 ? 'neg' : 'pos'}"><b>${d > 0 ? '↑' : '↓'} ${brl(Math.abs(d))}</b> contra ${rot}</span>`
}
