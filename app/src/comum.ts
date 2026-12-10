import { nomeMes } from './calculo'
/* Escolhas de tela que valem nas duas abas */
export const ui: { mes: string | null; categoria: string | null; editando: string | null; aba: 'acompanhar' | 'alimentar' } = { mes: null, categoria: null, editando: null, aba: 'acompanhar' }
export const pilulasDeMes = (meses: string[], m: string) =>
  `<div class="pilulas" role="tablist" aria-label="Mês">${meses.map((k) => `<button role="tab" data-mes="${k}" aria-selected="${k === m}" class="${k === m ? 'on' : ''}">${nomeMes(k).slice(0, 3)} ${k.slice(2, 4)}</button>`).join('')}</div>`
