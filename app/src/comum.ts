import { MESES } from './calculo'
/* Escolhas de tela que valem nas duas abas */
export const ui: { mes: string | null; categoria: string | null; editando: string | null; aba: 'acompanhar' | 'alimentar'; filtroFV: 'tudo' | 'fixo' | 'variavel'; ritmo: 'dia' | 'acumulado'; cartaoParc: string } =
  { mes: null, categoria: null, editando: null, aba: 'acompanhar', filtroFV: 'tudo', ritmo: 'dia', cartaoParc: '' }

const curto = (k: string) => MESES[+k.slice(5, 7) - 1].slice(0, 3)
const longo = (k: string) => MESES[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4)

/* Seletor de mês que aguenta anos de dados. Setas para o vizinho e a lista agrupada por ano */
export function seletorDeMes(meses: string[], m: string) {
  const i = meses.indexOf(m), anos = [...new Set(meses.map((k) => k.slice(0, 4)))].reverse()
  return `<div class="seletor-mes">
    <button class="seta" data-passo="-1" ${i <= 0 ? 'disabled' : ''} aria-label="Mês anterior"><svg width="10" height="16" viewBox="0 0 10 16"><path d="M8 2L2 8l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <label class="mes-atual"><span>${longo(m)}</span><select data-mes-sel aria-label="Escolher mês">${anos.map((a) => `<optgroup label="${a}">${meses.filter((k) => k.startsWith(a)).reverse().map((k) => `<option value="${k}"${k === m ? ' selected' : ''}>${longo(k)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <button class="seta" data-passo="1" ${i >= meses.length - 1 ? 'disabled' : ''} aria-label="Próximo mês"><svg width="10" height="16" viewBox="0 0 10 16"><path d="M2 2l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  </div>`
}
export function ligarSeletor(raiz: HTMLElement, meses: string[], mudou: (m: string) => void) {
  raiz.querySelectorAll<HTMLButtonElement>('[data-passo]').forEach((b) => (b.onclick = () => { const i = meses.indexOf(ui.mes!) + +b.dataset.passo!; if (meses[i]) mudou(meses[i]) }))
  raiz.querySelectorAll<HTMLSelectElement>('[data-mes-sel]').forEach((s) => (s.onchange = () => mudou(s.value)))
}
export { curto }

/* Texto legível sobre uma cor de fundo */
export function textoSobre(hex: string) {
  const h = hex.replace('#', ''); if (h.length !== 6) return '#fff'
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.42 ? '#1c1c1e' : '#ffffff'
}
