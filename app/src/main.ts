import './estilo.css'
import { aoMudar, carregarExemplo, E } from './estado'
import { acompanhar } from './acompanhar'
import { alimentar } from './alimentar'
import { ligarSeletor, mesesDoAno, seletorDeAno, ui } from './comum'
import { configuracoes, folhaImportar } from './config'
import { mesesDisponiveis } from './calculo'
import { iconeAcao } from './icones'
import { aoMudarNuvem, ligarNuvem } from './nuvem'

const raiz = document.getElementById('conteudo')!
const abas = document.querySelectorAll<HTMLButtonElement>('[data-aba]')
const barraMes = document.getElementById('barra-mes')!
document.querySelector('[data-aba="config"]')!.innerHTML = iconeAcao('engrenagem', 18)
const imp = document.getElementById('importar-topo')!
imp.innerHTML = iconeAcao('importar', 18); imp.onclick = folhaImportar
/* Mês e ano ficam presos no topo, logo abaixo do menu, nas duas telas de uso */
function seletor() {
  const meses = mesesDisponiveis()
  if (ui.aba === 'config' || !meses.length) { barraMes.innerHTML = ''; barraMes.hidden = true; return }
  if (!ui.mes || !meses.includes(ui.mes)) ui.mes = meses[meses.length - 1]
  barraMes.hidden = false
  barraMes.innerHTML = `<div class="barra-mes-dentro">${seletorDeAno(meses, ui.mes)}${mesesDoAno(meses, ui.mes)}</div>`
  ligarSeletor(barraMes, meses, (k) => { ui.mes = k; ui.categoria = null; ui.editando = null; desenhar() })
  barraMes.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
}
function desenhar() {
  abas.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === ui.aba)))
  seletor()
  if (ui.aba === 'acompanhar') acompanhar(raiz); else if (ui.aba === 'alimentar') alimentar(raiz); else configuracoes(raiz)
}
abas.forEach((b) => (b.onclick = () => { ui.aba = b.dataset.aba as typeof ui.aba; history.replaceState(null, '', '#' + ui.aba); desenhar(); scrollTo({ top: 0 }) }))
if (location.hash === '#alimentar') ui.aba = 'alimentar'
if (location.hash === '#config') ui.aba = 'config'
aoMudar(() => { const y = scrollY; desenhar(); scrollTo({ top: y }) })

/* Sem nada no aparelho, abre com os dados de exemplo de public/demo. Com a cópia no GitHub ligada, ela substitui o exemplo */
aoMudarNuvem(() => { if (ui.aba === 'config') { const y = scrollY; desenhar(); scrollTo({ top: y }) } })
if (!Object.keys(E.imports).length) carregarExemplo().catch(() => desenhar()).finally(ligarNuvem)
else { desenhar(); ligarNuvem() }

/* O Safari do iPhone ignora user-scalable no gesto de pinça, então o gesto é barrado aqui */
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false })

/* Menu que se recolhe no celular. Some ao descer, volta ao subir ou perto do topo */
{
  const barra = document.querySelector<HTMLElement>('header.barra')!, menu = barra.querySelector<HTMLElement>('.barra-dentro')!
  const celular = matchMedia('(max-width:759px)')
  let ultimo = scrollY, pendente = false
  const medir = () => barra.style.setProperty('--alt-menu', `${menu.offsetHeight}px`)
  medir(); addEventListener('resize', medir)
  addEventListener('scroll', () => {
    if (pendente) return
    pendente = true
    requestAnimationFrame(() => {
      pendente = false
      const y = scrollY, d = y - ultimo
      if (!celular.matches || document.body.classList.contains('com-folha') || y < menu.offsetHeight + 20) barra.classList.remove('recolhida')
      else if (d > 6) barra.classList.add('recolhida')
      else if (d < -6) barra.classList.remove('recolhida')
      if (Math.abs(d) > 6 || y < 20) ultimo = y
    })
  }, { passive: true })
}
