/* Configurações. Importar arquivos, cartões e a cópia no GitHub, separados das telas de uso */
import { carregarExemplo, E, importarArquivos, salvar } from './estado'
import { esc } from './graficos'
import { conectar, desconectar, estadoNuvem, sincronizar } from './nuvem'
import { abrirFolha } from './folha'

let msgImport = '', armado: string | null = null

export function configuracoes(raiz: HTMLElement) {
  const redesenhar = () => configuracoes(raiz)
  raiz.innerHTML = `
  <section class="faixa">
    <h2 class="titulo-pagina">Configurações</h2>
    <div class="grade dois">
      <div class="cartao">${cartaoImportar()}</div>
      <div class="cartao"><h2>Cartões</h2><p class="sub">Dia em que cada fatura fecha e vence. O Mercado Pago se ajusta sozinho quando a fatura dele é importada.</p>
        <div class="cartoes">${E.cartoes.map((c, i) => `<div class="cartao-cfg"><b>${esc(c.name)}</b><label>Fecha dia<input data-c="${i}" data-k="fech" inputmode="numeric" value="${c.fech}"></label><label>Vence dia<input data-c="${i}" data-k="venc" inputmode="numeric" value="${c.venc}"></label></div>`).join('')}</div>
      </div>
      ${cartaoNuvem()}
    </div>
  </section>`
  ligarImportar(raiz, redesenhar)
  raiz.querySelectorAll<HTMLInputElement>('[data-c]').forEach((el) => (el.onchange = () => { E.cartoes[+el.dataset.c!][el.dataset.k as 'fech' | 'venc'] = Math.min(28, Math.max(1, parseInt(el.value) || 1)); salvar() }))
  raiz.querySelector<HTMLButtonElement>('#exemplo')?.addEventListener('click', async () => { if (armado !== 'exemplo') { armado = 'exemplo'; redesenhar(); return } armado = null; await carregarExemplo() })
  raiz.querySelector<HTMLFormElement>('#nuvem-form')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const bt = (e.target as HTMLFormElement).querySelector('button')!; bt.disabled = true; bt.textContent = 'Conectando'
    try { await conectar(raiz.querySelector<HTMLInputElement>('#nuvem-repo')!.value, raiz.querySelector<HTMLInputElement>('#nuvem-chave')!.value); msgNuvem = '' } catch (er) { msgNuvem = (er as Error).message }
    redesenhar()
  })
  raiz.querySelector<HTMLButtonElement>('#nuvem-agora')?.addEventListener('click', () => sincronizar('sincroniza pelo botão'))
  raiz.querySelector<HTMLButtonElement>('#nuvem-sair')?.addEventListener('click', () => { if (armado !== 'nuvem') { armado = 'nuvem'; redesenhar(); return } armado = null; desconectar() })
}

/* Importar. Usado aqui e na folha aberta pelo botão do topo */
function cartaoImportar() {
  return `<h2>Importar arquivos</h2>
    <p class="sub">Fatura e extrato do Nubank em CSV, e a fatura do Mercado Pago em PDF, de qualquer mês. Os arquivos entram como vieram do banco e são lidos aqui no aparelho.</p>
    <label class="soltar" id="soltar"><b>Escolher arquivos</b><span class="sub">ou solte aqui no computador</span><input type="file" id="arquivos" accept=".csv,.pdf,.txt" multiple><span class="sub" id="msg-import">${esc(msgImport)}</span></label>`
}
function ligarImportar(raiz: HTMLElement, redesenhar: () => void) {
  const arquivos = raiz.querySelector<HTMLInputElement>('#arquivos')!, soltar = raiz.querySelector<HTMLElement>('#soltar')!
  const importar = async (l: FileList | File[]) => { raiz.querySelector('#msg-import')!.textContent = 'Lendo…'; msgImport = ''; const msgs = await importarArquivos(l); msgImport = msgs.join('. ') + '.'; redesenhar() }
  arquivos.onchange = () => arquivos.files && importar(arquivos.files)
  soltar.ondragover = (e) => { e.preventDefault(); soltar.classList.add('sobre') }
  soltar.ondragleave = () => soltar.classList.remove('sobre')
  soltar.ondrop = (e) => { e.preventDefault(); soltar.classList.remove('sobre'); if (e.dataTransfer?.files) importar(e.dataTransfer.files) }
}
export function folhaImportar() {
  msgImport = ''
  abrirFolha('Importar arquivos', (corpo) => {
    corpo.innerHTML = `<div class="folha-cab"><div><h2>Importar arquivos</h2></div></div><div class="cartao">${cartaoImportar().replace('<h2>Importar arquivos</h2>', '')}</div>`
    ligarImportar(corpo, () => { const m = corpo.querySelector('#msg-import'); if (m) m.textContent = msgImport })
  })
}

/* Cópia no repositório privado. A chave fica só neste aparelho */
let msgNuvem = ''
function cartaoNuvem() {
  const n = estadoNuvem()
  const quando = n.ultimaEm ? new Date(n.ultimaEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''
  const exemplo = E.exemplo ? `<p class="sub">Os dados de hoje são de exemplo, inventados nos formatos dos bancos. Eles nunca vão para o GitHub e saem sozinhos quando você importar o primeiro arquivo seu.</p>` : ''
  if (n.ligada) return `<div class="cartao nuvem"><h2>Cópia no GitHub</h2>
    <p class="estado-nuvem ${n.erro ? 'neg' : 'pos'}"><b>${n.erro ? 'Com problema' : n.pendente ? 'Enviando' : 'Ligada'}</b> em ${esc(n.repo)}${quando && !n.erro ? `, última cópia em ${quando}` : ''}</p>
    ${n.erro ? `<p class="sub neg">${esc(n.erro)}</p>` : ''}${exemplo}
    <p class="sub">Cada mudança vira uma versão do arquivo dados.json, então nada se perde. Em outro aparelho, conecte com a mesma chave para ver os mesmos dados.</p>
    <div class="fim-editor"><button class="botao secundario" id="nuvem-agora">Sincronizar agora</button><button class="link" id="nuvem-sair">${armado === 'nuvem' ? 'Confirmar, tirar a chave deste aparelho' : 'Desconectar'}</button></div></div>`
  return `<div class="cartao nuvem"><h2>Cópia no GitHub</h2>
    <p class="sub">Guarda os arquivos lidos, as categorias, tetos, notas e divisões num repositório privado. Crie uma chave em GitHub, Settings, Developer settings, Fine grained tokens, só para o repositório de dados, com permissão de leitura e escrita em Contents.</p>
    <form id="nuvem-form" class="campos">
      <label class="campo"><span>Repositório</span><input id="nuvem-repo" class="texto" value="jeffmaia/financeiro-dados" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
      <label class="campo"><span>Chave</span><input id="nuvem-chave" class="texto" type="password" placeholder="github_pat_" autocomplete="off" required></label>
      <button class="botao">Conectar</button>
    </form>
    ${msgNuvem ? `<p class="sub neg">${esc(msgNuvem)}</p>` : ''}${exemplo}
    ${E.exemplo ? '' : `<button class="link" id="exemplo">${armado === 'exemplo' ? 'Confirmar, apaga o que está no aparelho' : 'Voltar para os dados de exemplo'}</button>`}</div>`
}

