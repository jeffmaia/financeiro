import './estilo.css'
import { aoMudar, carregarExemplo, E } from './estado'
import { acompanhar } from './acompanhar'
import { alimentar } from './alimentar'
import { ui } from './comum'

const raiz = document.getElementById('conteudo')!
const abas = document.querySelectorAll<HTMLButtonElement>('[data-aba]')
function desenhar() {
  abas.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === ui.aba)))
  if (ui.aba === 'acompanhar') acompanhar(raiz); else alimentar(raiz)
}
abas.forEach((b) => (b.onclick = () => { ui.aba = b.dataset.aba as typeof ui.aba; history.replaceState(null, '', '#' + ui.aba); desenhar(); scrollTo({ top: 0 }) }))
if (location.hash === '#alimentar') ui.aba = 'alimentar'
aoMudar(() => { const y = scrollY; desenhar(); scrollTo({ top: y }) })

/* Por enquanto o app só usa dados de exemplo. Na primeira abertura eles são lidos de public/demo */
if (!Object.keys(E.imports).length) carregarExemplo().catch(() => desenhar())
else desenhar()
