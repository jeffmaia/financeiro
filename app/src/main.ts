import './estilo.css'
import { aoMudar, carregarExemplo, E } from './estado'
import { acompanhar } from './acompanhar'
import { alimentar } from './alimentar'
import { ui } from './comum'
import { aoMudarNuvem, ligarNuvem } from './nuvem'

const raiz = document.getElementById('conteudo')!
const abas = document.querySelectorAll<HTMLButtonElement>('[data-aba]')
function desenhar() {
  abas.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === ui.aba)))
  if (ui.aba === 'acompanhar') acompanhar(raiz); else alimentar(raiz)
}
abas.forEach((b) => (b.onclick = () => { ui.aba = b.dataset.aba as typeof ui.aba; history.replaceState(null, '', '#' + ui.aba); desenhar(); scrollTo({ top: 0 }) }))
if (location.hash === '#alimentar') ui.aba = 'alimentar'
aoMudar(() => { const y = scrollY; desenhar(); scrollTo({ top: y }) })

/* Sem nada no aparelho, abre com os dados de exemplo de public/demo. Com a cópia no GitHub ligada, ela substitui o exemplo */
aoMudarNuvem(() => { if (ui.aba === 'alimentar') { const y = scrollY; desenhar(); scrollTo({ top: y }) } })
if (!Object.keys(E.imports).length) carregarExemplo().catch(() => desenhar()).finally(ligarNuvem)
else { desenhar(); ligarNuvem() }
