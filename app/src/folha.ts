/* Folha que sobe ocupando quase a tela toda, para ver e corrigir transações sem sair do Acompanhar */
import { aoMudar, E, NAO, salvar } from './estado'
import { corDe, iconeDe, type Pedaco } from './calculo'
import { brl2, esc } from './graficos'
import { icone } from './icones'
import { chave } from './leitores'
import { textoSobre } from './comum'

let desenho: ((corpo: HTMLElement) => void) | null = null
let fundo: HTMLElement | null = null
let aoFechar: (() => void) | null = null
let quieto = false
/* Folha aberta por cima de outra. Fechar volta para a de baixo, do jeito que estava */
const pilha: { desenho: (corpo: HTMLElement) => void; aoFechar: (() => void) | null; rotulo: string; y: number }[] = []
export function abrirSobre(rotulo: string, desenhar: (corpo: HTMLElement) => void) {
  if (!fundo || !desenho) { abrirFolha(rotulo, desenhar); return }
  const f = fundo.querySelector<HTMLElement>('.folha')!
  pilha.push({ desenho, aoFechar, rotulo: f.getAttribute('aria-label') || '', y: fundo.querySelector<HTMLElement>('.folha-corpo')!.scrollTop })
  desenho = desenhar; aoFechar = null
  f.setAttribute('aria-label', rotulo); botaoFechar()
  redesenhar(true)
}
const botaoFechar = () => { const b = fundo?.querySelector<HTMLButtonElement>('.fechar'); if (b) b.textContent = pilha.length ? 'Voltar' : 'Fechar' }
/* Salva sem redesenhar a folha, para quem está digitando não perder o campo nem o teclado */
export function salvarQuieto() { quieto = true; try { salvar() } finally { quieto = false } }
/* Com o teclado aberto, a folha encolhe para caber no que sobra da tela */
function caber() {
  const vv = window.visualViewport
  if (!fundo || !vv) return
  fundo.style.top = `${vv.offsetTop}px`; fundo.style.height = `${vv.height}px`; fundo.style.bottom = 'auto'
}

export function abrirFolha(rotulo: string, desenhar: (corpo: HTMLElement) => void, fechou?: () => void) {
  desenho = desenhar; aoFechar = fechou || null; pilha.length = 0
  if (!fundo) {
    fundo = document.createElement('div'); fundo.className = 'folha-fundo'
    fundo.innerHTML = `<div class="folha" role="dialog" aria-modal="true" tabindex="-1"><div class="folha-topo"><span class="alca" aria-hidden="true"></span><button class="link fechar">Fechar</button></div><div class="folha-corpo"></div></div>`
    fundo.onclick = (e) => { if (e.target === fundo) fecharFolha() }
    fundo.querySelector<HTMLButtonElement>('.fechar')!.onclick = fecharFolha
    document.body.appendChild(fundo); document.body.classList.add('com-folha')
    document.addEventListener('keydown', esc_)
    window.visualViewport?.addEventListener('resize', caber); window.visualViewport?.addEventListener('scroll', caber); caber()
    /* Campo tocado vai para o meio do que está visível, abaixo do cabeçalho fixo */
    fundo.addEventListener('focusin', (e) => { const el = e.target as HTMLElement; if (el.matches('input,textarea')) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320) })
    requestAnimationFrame(() => fundo?.classList.add('aberta'))
  }
  fundo.querySelector('.folha')!.setAttribute('aria-label', rotulo); botaoFechar()
  redesenhar(true)
  fundo.querySelector<HTMLElement>('.folha')!.focus({ preventScroll: true })
}
function redesenhar(topo = false) {
  if (!fundo || !desenho || quieto) return
  const corpo = fundo.querySelector<HTMLElement>('.folha-corpo')!, y = corpo.scrollTop
  desenho(corpo); corpo.scrollTop = topo ? 0 : y
}
const esc_ = (e: KeyboardEvent) => { if (e.key === 'Escape') fecharFolha() }
export function fecharFolha() {
  if (!fundo) return
  const ant = pilha.pop()
  if (ant) {
    desenho = ant.desenho; aoFechar = ant.aoFechar
    fundo.querySelector('.folha')!.setAttribute('aria-label', ant.rotulo); botaoFechar()
    redesenhar(true); fundo.querySelector<HTMLElement>('.folha-corpo')!.scrollTop = ant.y
    return
  }
  fundo.remove(); fundo = null; desenho = null; document.body.classList.remove('com-folha'); document.removeEventListener('keydown', esc_)
  window.visualViewport?.removeEventListener('resize', caber); window.visualViewport?.removeEventListener('scroll', caber)
  const f = aoFechar; aoFechar = null; f?.()
}
export const folhaAberta = () => !!fundo
aoMudar(() => redesenhar())

/* Uma linha de transação com o dia da semana e a categoria que dá para trocar ali mesmo */
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const opcoes = (sel: string) => [...E.categorias.filter((c) => !c.arquivada || c.nome === sel).map((c) => c.nome), NAO].map((n) => `<option${n === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')
export const bolinha = (cat: string, tam = 34) => `<span class="ico" style="width:${tam}px;height:${tam}px;background:${corDe(cat)};color:${textoSobre(corDe(cat))}">${icone(iconeDe(cat), Math.round(tam * 0.52))}</span>`
/* O ícone da categoria é o botão de trocar a categoria, em todo o app */
export const seletorIcone = (cat: string, attr: string, rot: string, tam = 34) => `<label class="ico-sel" title="Trocar categoria, agora ${esc(cat)}" style="width:${tam}px;height:${tam}px;background:${corDe(cat)};color:${textoSobre(corDe(cat))}">${icone(iconeDe(cat), Math.round(tam * 0.5))}<select ${attr} aria-label="${esc(rot)}">${opcoes(cat)}</select></label>`
export function linhaEditavel(p: Pedaco, i: number, comData = true) {
  const t = p.tx, d = new Date(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8, 10)), nota = E.ajustes[t.id]?.nota
  return `<div class="tx-folha" data-abrir-tx="${i}">${seletorIcone(p.cat, `data-trocar="${i}"`, `Categoria de ${p.nome}`)}
    <span class="nome" role="button" tabindex="0" aria-label="Abrir ${esc(p.nome)}"><b>${esc(p.nome)}</b><small>${comData ? `${SEM[d.getDay()]} ${t.date.slice(8, 10)}/${t.date.slice(5, 7)}, ` : ''}${esc(t.fonteNome)}${p.fixa ? ', fixa' : ''}${p.parte ? ', parte de uma divisão' : ''}${t.pof ? `, parcela ${t.pn} de ${t.pof}` : ''}</small>${nota ? `<small class="nota-curta">${esc(nota)}</small>` : ''}</span>
    <span class="v">${brl2(p.v)}</span></div>`
}
/* Trocar a categoria de um pedaço. Transação inteira vira regra do estabelecimento; parte muda só a parte */
export function ligarTrocas(raiz: HTMLElement, lista: Pedaco[]) {
  /* Tocar na linha abre a transação por cima, com categoria, fixa, observação e divisão. Voltar retorna à lista */
  raiz.querySelectorAll<HTMLElement>('[data-abrir-tx]').forEach((el) => {
    const abrir = () => abrirTx?.(lista[+el.dataset.abrirTx!].tx)
    el.onclick = (e) => { if (!(e.target as HTMLElement).closest('.ico-sel')) abrir() }
    el.querySelector<HTMLElement>('.nome')!.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir() } }
  })
  raiz.querySelectorAll<HTMLSelectElement>('[data-trocar]').forEach((s) => (s.onchange = () => {
    const p = lista[+s.dataset.trocar!], cat = s.value
    if (p.parte && p.idx != null) {
      const a = E.ajustes[p.tx.id]
      if (p.idx >= 0) a.partes![p.idx].cat = cat; else a.resto = { ...(a.resto || {}), cat }
    } else {
      const k = chave(p.tx.merchant)
      E.regras[k] = { ...(E.regras[k] || { nome: p.tx.merchant }), cat, src: 'voce' }
    }
    salvar()
  }))
}

/* A folha da transação mora em outro módulo, que importa este. Ela se registra aqui para não criar ciclo */
let abrirTx: ((t: Pedaco['tx']) => void) | null = null
export const registrarTransacao = (f: (t: Pedaco['tx']) => void) => { abrirTx = f }
