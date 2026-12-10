/* Aba Alimentar. Onde se sobe arquivo, classifica, marca fixa, escreve observação e divide transação */
import { carregarExemplo, E, importarArquivos, NAO, PALETA, salvar } from './estado'
import { ativas, categoriaDe, corDe, ehFixa, fixas, historico, pedacosDoMes, usoDaCategoria, iconeDe, mesesDisponiveis, nomeDe, nomeMes, renda, transacoesDoMes } from './calculo'
import { brl, brl2, esc } from './graficos'
import { icone, iconeAcao, ICONES } from './icones'
import { chave, num } from './leitores'
import { arquivar, desfazer, excluir, mesclar, podeExcluir, reativar } from './categorias'
import { abrirFolha, fecharFolha, ligarTrocas, linhaEditavel } from './folha'
import { conectar, desconectar, estadoNuvem, sincronizar } from './nuvem'
import { curto, ligarSeletor, mesesDoAno, seletorDeAno, textoSobre, ui } from './comum'
import type { Tx } from './tipos'

const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const opcoes = (sel: string) => [...E.categorias.filter((c) => !c.arquivada || c.nome === sel).map((c) => c.nome), NAO].map((n) => `<option${n === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')
const bolinha = (cat: string, tam = 34) => `<span class="ico" style="width:${tam}px;height:${tam}px;background:${corDe(cat)};color:${textoSobre(corDe(cat))}">${icone(iconeDe(cat), Math.round(tam * 0.52))}</span>`
let msgImport = '', filtro = '', busca = '', armado: string | null = null, catAberta: number | null = null

export function alimentar(raiz: HTMLElement) {
  const meses = mesesDisponiveis()
  if (!ui.mes || !meses.includes(ui.mes)) ui.mes = meses[meses.length - 1] || null
  const m = ui.mes
  const todas = m ? transacoesDoMes(m).sort((a, b) => (a.date < b.date ? 1 : -1)) : []
  const lista = todas.filter((t) => (!filtro || categoriaDe(t) === filtro || E.ajustes[t.id]?.partes?.some((p) => p.cat === filtro)) && (!busca || chave(nomeDe(t) + t.title).includes(chave(busca))))
  const fx = fixas(), R = renda()

  raiz.innerHTML = `
  <section class="faixa">
    <div class="grade dois">
      <div class="cartao"><h2>Importar arquivos</h2>
        <p class="sub">Fatura e extrato do Nubank em CSV, e a fatura do Mercado Pago em PDF. Os arquivos entram como vieram do banco.</p>
        <label class="soltar" id="soltar"><b>Escolher arquivos</b><span class="sub">ou solte aqui no computador</span><input type="file" id="arquivos" accept=".csv,.pdf,.txt" multiple><span class="sub" id="msg-import">${esc(msgImport)}</span></label>
      </div>
      <div class="cartao"><h2>Renda de ${R.mes ? nomeMes(R.mes) : ''}</h2><p class="sub">O que entrou na conta. Desmarque o que não é renda, como resgate da caixinha.</p>
        ${R.itens.map((i) => `<label class="marcar"><input type="checkbox" data-renda="${esc(i.k)}" ${E.naoRenda[i.k] ? '' : 'checked'}><span>${esc(i.desc)}${i.n > 1 ? ` (${i.n} vezes)` : ''}</span><b>${brl2(i.v)}</b></label>`).join('') || '<p class="sub">Importe um extrato da conta.</p>'}
        <p class="total">Renda considerada <b>${brl2(R.v)}</b></p>
      </div>
    </div>
  </section>

  <section class="faixa">
    <div class="cabeca"><h2>Transações</h2>${m ? seletorDeAno(meses, m) : ''}</div>${m ? mesesDoAno(meses, m) : ''}
    <div class="filtros"><select id="filtro" aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>${E.categorias.map((c) => `<option${c.nome === filtro ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}<option${filtro === NAO ? ' selected' : ''}>${NAO}</option></select>
      <input id="busca" type="search" placeholder="Buscar pelo nome" value="${esc(busca)}"><span class="sub">${lista.length} de ${todas.length}</span></div>
    <div class="cartao lista">${lista.map(linha).join('') || '<p class="sub vazio-lista">Nada com esse filtro.</p>'}</div>
  </section>

  <section class="faixa">
    <div class="grade dois">
      <div class="cartao"><h2>Despesas fixas</h2><p class="sub">Tudo entra como variável. Marque fixa numa transação ou numa categoria inteira. O valor vem do último arquivo.</p>
        ${fx.map((f) => `<div class="fixa">${bolinha(f.cat, 30)}<span><b>${esc(f.nome)}</b><small>dia ${f.dia}, ${esc(f.fonte)}${f.pelaCategoria ? `, pela categoria ${esc(f.cat)}` : ''}</small></span><span class="v">${brl2(f.v)}</span>
          <button class="x" ${f.pelaCategoria ? `data-tirar-cat="${esc(f.cat)}" title="Tirar a categoria ${esc(f.cat)} das fixas"` : `data-tirar="${esc(f.merchant)}" title="Deixar como variável"`} aria-label="Deixar ${esc(f.nome)} como variável">×</button></div>`).join('') || '<p class="sub">Nenhuma fixa marcada.</p>'}
        <p class="total">Total por mês <b>${brl2(fx.reduce((s, f) => s + f.v, 0))}</b></p>
      </div>
      <div class="cartao"><h2>Categorias e tetos</h2><p class="sub">Arraste a barra para planejar o mês. Os botões usam a média dos últimos seis meses ou o mês passado, e o risco na barra marca a média. Toque no ícone para trocar cor e ícone.</p>
        <div class="cats">${E.categorias.map((c, i) => (c.arquivada ? '' : linhaCategoria(c, i))).join('')}</div>
        <form class="nova" id="nova-cat"><input id="nova-nome" placeholder="Nova categoria" required><button class="botao">Adicionar</button></form>
        ${extrasCategorias()}
      </div>
    </div>
  </section>

  <section class="faixa">
    <div class="grade dois">
      <div class="cartao"><h2>Cartões</h2>
        <div class="cartoes">${E.cartoes.map((c, i) => `<div class="cartao-cfg"><b>${esc(c.name)}</b><label>Fecha dia<input data-c="${i}" data-k="fech" inputmode="numeric" value="${c.fech}"></label><label>Vence dia<input data-c="${i}" data-k="venc" inputmode="numeric" value="${c.venc}"></label></div>`).join('')}</div>
      </div>
      ${cartaoNuvem()}
    </div>
  </section>
  </section>`

  ligar(raiz, todas, meses)
  raizFios = raiz; desenharFios(raiz); document.fonts?.ready.then(() => desenharFios(raiz))
}

function linha(t: Tx) {
  const d = new Date(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8, 10))
  const cat = categoriaDe(t), aj = E.ajustes[t.id] || {}, fixa = ehFixa(t, cat), pelaCat = !!E.categorias.find((c) => c.nome === cat)?.fixa
  const partes = aj.partes || [], resto = t.amount - partes.reduce((s, p) => s + (p.v || 0), 0), rc = aj.resto?.cat || cat
  const notando = ui.editando === t.id
  const valor = (v: number) => (v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '')
  const icoSel = (c: string, attr: string, rot: string) => `<label class="ico-sel" title="${esc(c)}" style="background:${corDe(c)};color:${textoSobre(corDe(c))}">${icone(iconeDe(c), 15)}<select ${attr} aria-label="${rot}">${opcoes(c)}</select></label>`
  return `<div class="tx${partes.length ? ' dividida' : ''}" id="tx-${esc(t.id)}">
    ${partes.length ? '<i class="fio" aria-hidden="true"></i>' : ''}
    <div class="tx-topo">${bolinha(cat)}<span class="nome"><b>${esc(nomeDe(t))}</b><small>${SEM[d.getDay()]} ${t.date.slice(8, 10)}/${t.date.slice(5, 7)}, ${esc(t.fonteNome)}${t.pof ? `, parcela ${t.pn} de ${t.pof}` : ''}</small></span><span class="v">${brl2(t.amount)}</span></div>
    <div class="acoes">
      <select data-cat="${esc(t.merchant)}" aria-label="Categoria de ${esc(nomeDe(t))}">${opcoes(cat)}</select>
      ${cat !== NAO && !t.pof ? `<button class="chip${fixa ? ' on' : ''}" data-fixa="${esc(t.merchant)}" aria-pressed="${fixa}" ${pelaCat ? 'disabled title="A categoria inteira é fixa"' : ''}>${fixa ? 'Fixa' : 'Variável'}</button>` : ''}
      <button class="chip icone" data-nota="${esc(t.id)}" aria-expanded="${notando}" aria-label="Observação" title="Observação">${iconeAcao('nota')}</button>
      <button class="chip icone" data-dividir="${esc(t.id)}" aria-label="Dividir em partes" title="Dividir em partes">${iconeAcao('dividir')}</button>
    </div>
    ${notando ? `<div class="editor"><label class="campo"><span>Observação</span><textarea id="nota" rows="2" placeholder="Ex. presente de aniversário da mãe">${esc(aj.nota || '')}</textarea></label><div class="fim-editor"><button class="botao" id="salvar-nota">Salvar</button><button class="link" id="cancelar-nota">Cancelar</button></div></div>` : aj.nota ? `<p class="nota">${esc(aj.nota)}</p>` : ''}
    ${partes.length ? `<div class="subs">${partes.map((p, i) => `<div class="sub-tx">
        ${icoSel(p.cat, `data-pc="${esc(t.id)}|${i}"`, 'Categoria da parte')}
        <input class="sub-nome" data-pn="${esc(t.id)}|${i}" value="${esc(p.nome)}" placeholder="O que foi" aria-label="O que foi">
        <div class="dinheiro pequeno"><b>R$</b><input data-pv="${esc(t.id)}|${i}" inputmode="decimal" value="${valor(p.v)}" placeholder="0,00" aria-label="Valor da parte"></div>
        <button class="x" data-px="${esc(t.id)}|${i}" aria-label="Juntar de volta">×</button></div>`).join('')}
      ${resto < 0 ? '<p class="neg sub">As partes passam do valor da compra.</p>' : ''}
      <div class="sub-tx resto">
        ${icoSel(rc, `data-rc="${esc(t.id)}"`, 'Categoria do restante')}
        <input class="sub-nome" data-rn="${esc(t.id)}" value="${esc(aj.resto?.nome || '')}" placeholder="Restante" aria-label="Nome do restante">
        <div class="dinheiro pequeno"><b>R$</b><input data-rv="${esc(t.id)}" inputmode="decimal" value="${valor(resto)}" aria-label="Valor do restante"></div>
        <span class="x-vazio" aria-hidden="true"></span></div></div>` : ''}
  </div>`
}

/* Categoria com teto em barra. A barra vai até um pouco acima do maior valor entre teto, média e mês passado */
function linhaCategoria(c: (typeof E.categorias)[0], i: number) {
  const h = historico(c.nome), teto = c.teto || 0
  const passo = Math.max(h.media, h.ultimo, teto) > 3000 ? 50 : 10
  const max = Math.max(passo * 10, Math.ceil((Math.max(h.media, h.ultimo, teto) * 1.4) / passo / 5) * passo * 5)
  const pct = (v: number) => Math.min(100, (v / max) * 100)
  return `<div class="cat${catAberta === i ? ' aberta' : ''}" style="--c:${c.cor}">
    <div class="cat-topo">
      <button class="ico-btn" data-abrir-cat="${i}" aria-expanded="${catAberta === i}" aria-label="Trocar cor e ícone de ${esc(c.nome)}">${bolinha(c.nome, 36)}</button>
      <input class="nome-cat" data-nome="${i}" value="${esc(c.nome)}" aria-label="Nome da categoria">
      <label class="interruptor"><span>Fixa</span><input type="checkbox" role="switch" data-catfixa="${i}" ${c.fixa ? 'checked' : ''}></label>
      ${c.nome === 'Outros' ? '<span class="x-vazio"></span>' : `<button class="x mais" data-gerir="${esc(c.nome)}" aria-label="Arquivar, mesclar ou excluir ${esc(c.nome)}" title="Arquivar, mesclar ou excluir">${iconeAcao('mais')}</button>`}
    </div>
    <div class="teto">
      <div class="barra-teto" style="--p:${pct(teto)}%">
        <input type="range" data-teto="${i}" min="0" max="${max}" step="${passo}" value="${teto}" aria-label="Teto de ${esc(c.nome)}">
        ${h.media ? `<i class="marca-hist" style="left:${pct(h.media)}%" title="Média de 6 meses"></i>` : ''}
      </div>
      <b class="valor-teto" data-valor-teto="${i}">${teto ? brl(teto) : 'sem teto'}</b>
    </div>
    <div class="usar">
      <button class="chip" data-usar="${i}" data-v="${Math.round(h.media / passo) * passo}" ${h.media ? '' : 'disabled'} title="Média dos últimos seis meses">Média <b>${brl(h.media)}</b></button>
      <button class="chip" data-usar="${i}" data-v="${Math.round(h.ultimo / passo) * passo}" ${h.ultimo ? '' : 'disabled'} title="Mês passado">${h.mesUltimo ? curto(h.mesUltimo)[0].toUpperCase() + curto(h.mesUltimo).slice(1) : 'Mês passado'} <b>${brl(h.ultimo)}</b></button>
      ${teto ? `<button class="link" data-usar="${i}" data-v="0">Tirar teto</button>` : ''}
    </div>
    ${catAberta === i ? `<div class="paleta"><span class="rotulo">Cor</span><div class="cores">${PALETA.map((p) => `<button class="cor${p === c.cor ? ' on' : ''}" style="background:${p}" data-cor="${p}" aria-label="Cor ${p}" aria-pressed="${p === c.cor}"></button>`).join('')}</div>
      <span class="rotulo">Ícone</span><div class="icones">${Object.keys(ICONES).map((n) => `<button class="${n === iconeDe(c.nome) ? 'on' : ''}" data-icone="${n}" aria-label="Ícone ${n}" aria-pressed="${n === iconeDe(c.nome)}">${icone(n, 20)}</button>`).join('')}</div></div>` : ''}
  </div>`
}

/* O fio sai do ícone da transação e desce até a última parte, passe o que passar no meio */
function desenharFios(raiz: HTMLElement) {
  raiz.querySelectorAll<HTMLElement>('.tx.dividida').forEach((tx) => {
    const fio = tx.querySelector<HTMLElement>('.fio'), ico = tx.querySelector<HTMLElement>('.tx-topo .ico'), subs = tx.querySelectorAll<HTMLElement>('.sub-tx')
    if (!fio || !ico || !subs.length) return
    const b = tx.getBoundingClientRect(), i = ico.getBoundingClientRect(), u = subs[subs.length - 1].getBoundingClientRect()
    fio.style.left = `${i.left - b.left + i.width / 2 - 1}px`; fio.style.top = `${i.bottom - b.top}px`; fio.style.height = `${Math.max(0, u.top + u.height / 2 - i.bottom)}px`
  })
}
let raizFios: HTMLElement | null = null
addEventListener('resize', () => raizFios && desenharFios(raizFios))

function ligar(raiz: HTMLElement, todas: Tx[], meses: string[]) {
  const de = <T extends Element = HTMLElement>(s: string) => Array.from(raiz.querySelectorAll<T>(s) as NodeListOf<T>)
  const redesenhar = () => alimentar(raiz)
  const arquivos = raiz.querySelector<HTMLInputElement>('#arquivos')!, soltar = raiz.querySelector<HTMLElement>('#soltar')!
  const importar = async (l: FileList | File[]) => { raiz.querySelector('#msg-import')!.textContent = 'Lendo…'; msgImport = ''; const msgs = await importarArquivos(l); msgImport = msgs.join('. ') + '.'; redesenhar() }
  arquivos.onchange = () => arquivos.files && importar(arquivos.files)
  soltar.ondragover = (e) => { e.preventDefault(); soltar.classList.add('sobre') }
  soltar.ondragleave = () => soltar.classList.remove('sobre')
  soltar.ondrop = (e) => { e.preventDefault(); soltar.classList.remove('sobre'); if (e.dataTransfer?.files) importar(e.dataTransfer.files) }
  de<HTMLInputElement>('[data-renda]').forEach((cb) => (cb.onchange = () => { if (cb.checked) delete E.naoRenda[cb.dataset.renda!]; else E.naoRenda[cb.dataset.renda!] = true; salvar() }))
  ligarSeletor(raiz, meses, (k) => { ui.mes = k; ui.editando = null; redesenhar() })
  raiz.querySelector<HTMLSelectElement>('#filtro')!.onchange = (e) => { filtro = (e.target as HTMLSelectElement).value; redesenhar() }
  const b = raiz.querySelector<HTMLInputElement>('#busca')!
  b.oninput = () => { busca = b.value; redesenhar(); const n = raiz.querySelector<HTMLInputElement>('#busca')!; n.focus(); n.setSelectionRange(busca.length, busca.length) }

  /* Categoria e fixa valem para o estabelecimento, nesta e nas próximas faturas */
  de<HTMLSelectElement>('[data-cat]').forEach((s) => (s.onchange = () => { const k = chave(s.dataset.cat!); E.regras[k] = { ...(E.regras[k] || { nome: s.dataset.cat! }), cat: s.value, src: 'voce' }; salvar() }))
  de<HTMLButtonElement>('[data-fixa]').forEach((bt) => (bt.onclick = () => { const m = bt.dataset.fixa!, k = chave(m); const t = todas.find((x) => x.merchant === m)!; const r = E.regras[k] || { cat: categoriaDe(t), src: 'auto', nome: m }; E.regras[k] = { ...r, fixa: !r.fixa }; salvar() }))

  /* Nota */
  de<HTMLButtonElement>('[data-nota]').forEach((bt) => (bt.onclick = () => { ui.editando = ui.editando === bt.dataset.nota ? null : bt.dataset.nota!; redesenhar(); raiz.querySelector<HTMLTextAreaElement>('#nota')?.focus() }))
  const sn = raiz.querySelector<HTMLButtonElement>('#salvar-nota')
  if (sn && ui.editando) sn.onclick = () => { const id = ui.editando!, n = raiz.querySelector<HTMLTextAreaElement>('#nota')!.value.trim(); const a = { ...(E.ajustes[id] || {}) }; if (n) a.nota = n; else delete a.nota; guardarAjuste(id, a); ui.editando = null; salvar() }
  raiz.querySelector<HTMLButtonElement>('#cancelar-nota')?.addEventListener('click', () => { ui.editando = null; redesenhar() })

  /* Divisão. Cada parte é uma transação filha, editada no lugar e ligada à principal */
  const parte = (ref: string) => { const [id, i] = ref.split('|'); return { id, i: +i, a: E.ajustes[id] } }
  de<HTMLButtonElement>('[data-dividir]').forEach((bt) => (bt.onclick = () => {
    const id = bt.dataset.dividir!, t = todas.find((x) => x.id === id)!; const a = { ...(E.ajustes[id] || {}) }
    a.partes = [...(a.partes || []), { nome: '', cat: categoriaDe(t), v: 0 }]; guardarAjuste(id, a); salvar()
    const ult = raiz.querySelectorAll<HTMLInputElement>(`[data-pn^="${CSS.escape(id)}|"]`); ult[ult.length - 1]?.focus()
  }))
  de<HTMLInputElement>('[data-pn]').forEach((el) => (el.onchange = () => { const { id, i, a } = parte(el.dataset.pn!); a.partes![i].nome = el.value.trim(); guardarAjuste(id, a); salvar() }))
  de<HTMLInputElement>('[data-pv]').forEach((el) => (el.onchange = () => { const { id, i, a } = parte(el.dataset.pv!); a.partes![i].v = Math.max(0, num(el.value)); guardarAjuste(id, a); salvar() }))
  de<HTMLSelectElement>('[data-pc]').forEach((el) => (el.onchange = () => { const { id, i, a } = parte(el.dataset.pc!); a.partes![i].cat = el.value; guardarAjuste(id, a); salvar() }))
  /* Restante. Nome e categoria ficam guardados; mudar o valor recalcula a última parte */
  de<HTMLSelectElement>('[data-rc]').forEach((el) => (el.onchange = () => { const a = E.ajustes[el.dataset.rc!]; a.resto = { ...(a.resto || {}), cat: el.value }; salvar() }))
  de<HTMLInputElement>('[data-rn]').forEach((el) => (el.onchange = () => { const a = E.ajustes[el.dataset.rn!]; a.resto = { ...(a.resto || {}), nome: el.value.trim() || undefined }; salvar() }))
  de<HTMLInputElement>('[data-rv]').forEach((el) => (el.onchange = () => {
    const id = el.dataset.rv!, a = E.ajustes[id], t = todas.find((x) => x.id === id)!, ps = a.partes!
    const outras = ps.slice(0, -1).reduce((s, p) => s + (p.v || 0), 0)
    ps[ps.length - 1].v = Math.max(0, +(t.amount - outras - Math.max(0, num(el.value))).toFixed(2)); salvar()
  }))
  de<HTMLButtonElement>('[data-px]').forEach((el) => (el.onclick = () => { const { id, i, a } = parte(el.dataset.px!); a.partes!.splice(i, 1); guardarAjuste(id, a); salvar() }))

  /* Fixas. Tirar uma fixa de transação volta ela para variável; tirar uma da categoria desmarca a categoria */
  de<HTMLButtonElement>('[data-tirar]').forEach((bt) => (bt.onclick = () => { const k = chave(bt.dataset.tirar!); if (E.regras[k]) E.regras[k] = { ...E.regras[k], fixa: false }; salvar() }))
  de<HTMLButtonElement>('[data-tirar-cat]').forEach((bt) => (bt.onclick = () => { const c = E.categorias.find((x) => x.nome === bt.dataset.tirarCat); if (c) c.fixa = false; salvar() }))

  /* Categorias */
  de<HTMLButtonElement>('[data-abrir-cat]').forEach((bt) => (bt.onclick = () => { const i = +bt.dataset.abrirCat!; catAberta = catAberta === i ? null : i; redesenhar() }))
  de<HTMLButtonElement>('[data-cor]').forEach((bt) => (bt.onclick = () => { E.categorias[catAberta!].cor = bt.dataset.cor!; salvar() }))
  de<HTMLButtonElement>('[data-icone]').forEach((bt) => (bt.onclick = () => { E.categorias[catAberta!].icone = bt.dataset.icone!; salvar() }))
  de<HTMLInputElement>('[data-catfixa]').forEach((cb) => (cb.onchange = () => { E.categorias[+cb.dataset.catfixa!].fixa = cb.checked; salvar() }))
  de<HTMLInputElement>('[data-teto]').forEach((el) => {
    const i = +el.dataset.teto!, rot = raiz.querySelector<HTMLElement>(`[data-valor-teto="${i}"]`)!
    el.oninput = () => { const v = +el.value; rot.textContent = v ? brl(v) : 'sem teto'; el.parentElement!.style.setProperty('--p', `${(v / +el.max) * 100}%`) }
    el.onchange = () => { const v = +el.value; E.categorias[i].teto = v > 0 ? v : undefined; salvar() }
  })
  de<HTMLButtonElement>('[data-usar]').forEach((bt) => (bt.onclick = () => { const v = +bt.dataset.v!; E.categorias[+bt.dataset.usar!].teto = v > 0 ? v : undefined; salvar() }))
  de<HTMLInputElement>('[data-nome]').forEach((el) => (el.onchange = () => { const c = E.categorias[+el.dataset.nome!], novo = el.value.trim(); if (!novo || E.categorias.some((x) => x !== c && x.nome === novo)) { el.value = c.nome; return } trocarCategoria(c.nome, novo); c.nome = novo; salvar() }))
  de<HTMLButtonElement>('[data-gerir]').forEach((bt) => (bt.onclick = () => gerirCategoria(bt.dataset.gerir!)))
  de<HTMLButtonElement>('[data-reativar]').forEach((bt) => (bt.onclick = () => { reativar(bt.dataset.reativar!); salvar() }))
  de<HTMLButtonElement>('[data-desfazer]').forEach((bt) => (bt.onclick = () => { const m = E.mesclagens?.find((x) => x.quando === bt.dataset.desfazer); if (m) { desfazer(m); salvar() } }))
  raiz.querySelector<HTMLFormElement>('#nova-cat')!.onsubmit = (e) => {
    e.preventDefault(); const n = raiz.querySelector<HTMLInputElement>('#nova-nome')!.value.trim()
    if (!n || n === NAO || E.categorias.some((c) => c.nome === n)) return
    E.categorias.push({ nome: n, cor: PALETA[E.categorias.length % PALETA.length], icone: 'outros' }); catAberta = E.categorias.length - 1; salvar()
  }
  de<HTMLInputElement>('[data-c]').forEach((el) => (el.onchange = () => { E.cartoes[+el.dataset.c!][el.dataset.k as 'fech' | 'venc'] = Math.min(28, Math.max(1, parseInt(el.value) || 1)); salvar() }))
  raiz.querySelector<HTMLButtonElement>('#exemplo')?.addEventListener('click', async () => { if (armado !== 'exemplo') { armado = 'exemplo'; redesenhar(); return } armado = null; await carregarExemplo() })
  raiz.querySelector<HTMLFormElement>('#nuvem-form')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const bt = (e.target as HTMLFormElement).querySelector('button')!; bt.disabled = true; bt.textContent = 'Conectando'
    try { await conectar(raiz.querySelector<HTMLInputElement>('#nuvem-repo')!.value, raiz.querySelector<HTMLInputElement>('#nuvem-chave')!.value); msgNuvem = '' } catch (er) { msgNuvem = (er as Error).message }
    redesenhar()
  })
  raiz.querySelector<HTMLButtonElement>('#nuvem-agora')?.addEventListener('click', () => sincronizar('sincroniza pelo botão'))
  raiz.querySelector<HTMLButtonElement>('#nuvem-sair')?.addEventListener('click', () => { if (armado !== 'nuvem') { armado = 'nuvem'; redesenhar(); return } armado = null; desconectar() })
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

/* Arquivadas e mesclagens recentes, embaixo da lista de categorias */
function extrasCategorias() {
  const arq = E.categorias.filter((c) => c.arquivada), mes = (E.mesclagens || []).slice(0, 3)
  return `${arq.length ? `<div class="extras"><span class="rotulo">Arquivadas</span>${arq.map((c) => `<div class="extra">${bolinha(c.nome, 28)}<span><b>${esc(c.nome)}</b><small>desde ${c.arquivada!.split('-').reverse().join('/')}, o histórico continua</small></span><button class="link" data-reativar="${esc(c.nome)}">Reativar</button></div>`).join('')}</div>` : ''}
  ${mes.length ? `<div class="extras"><span class="rotulo">Mesclagens recentes</span>${mes.map((m) => `<div class="extra"><span class="ico ico-vazio">${iconeAcao('mesclar')}</span><span><b>${esc(m.de)} em ${esc(m.para)}</b><small>${m.n} ${m.n === 1 ? 'transação movida' : 'transações movidas'} em ${new Date(m.quando).toLocaleDateString('pt-BR')}</small></span><button class="link" data-desfazer="${esc(m.quando)}">Desfazer</button></div>`).join('')}</div>` : ''}`
}

/* Folha para arquivar, mesclar ou excluir uma categoria, mostrando antes o que está ligado a ela */
function gerirCategoria(cat: string) {
  let feito: ReturnType<typeof mesclar> = null, destino = 'Outros', confirmar = false
  abrirFolha('Categoria', (corpo) => {
    if (feito) {
      const m = feito
      corpo.innerHTML = `<div class="folha-cab"><span class="ico ico-vazio grande">${iconeAcao('mesclar', 22)}</span><div><h2>Mesclada</h2><p class="sub">${m.n} ${m.n === 1 ? 'transação foi' : 'transações foram'} de ${esc(m.de)} para ${esc(m.para)}, em todos os meses.</p></div></div>
        <div class="cartao"><p>${esc(m.de)} saiu da lista. Se foi engano, desfazer devolve a categoria com cor, ícone, teto e todas as transações.</p><div class="fim-editor"><button class="botao secundario" id="g-desfazer">Desfazer</button><button class="link" id="g-ok">Pronto</button></div></div>`
      corpo.querySelector<HTMLButtonElement>('#g-desfazer')!.onclick = () => { desfazer(m); feito = null; salvar() }
      corpo.querySelector<HTMLButtonElement>('#g-ok')!.onclick = fecharFolha
      return
    }
    const c = E.categorias.find((x) => x.nome === cat)
    if (!c) { fecharFolha(); return }
    const m = ui.mes, uso = usoDaCategoria(cat, m)
    const itens = m ? pedacosDoMes(m).filter((p) => p.cat === cat).sort((a, b) => (a.tx.date < b.tx.date ? 1 : -1)) : []
    const alvos = ativas().filter((x) => x.nome !== cat)
    if (!alvos.some((x) => x.nome === destino)) destino = alvos[0]?.nome || 'Outros'
    corpo.innerHTML = `<div class="folha-cab">${bolinha(cat, 44)}<div><h2>${esc(cat)}</h2><p class="sub">${uso.total ? `${uso.total} ${uso.total === 1 ? 'transação' : 'transações'} em ${uso.meses} ${uso.meses === 1 ? 'mês' : 'meses'}, ${uso.noMes} em ${m ? nomeMes(m) : 'nenhum mês'}` : 'Nenhuma transação usa esta categoria'}</p></div></div>
      ${uso.total ? `<div class="cartao bloco-gerir"><h3>Mesclar em outra categoria</h3>
        <p class="sub">Move as ${uso.total} transações de todos os meses, inclusive partes de divisões, e tira ${esc(cat)} da lista. Os relatórios dos meses passados passam a mostrar a categoria nova. Dá para desfazer depois.</p>
        <div class="linha-gerir"><select id="g-destino" aria-label="Mesclar em">${alvos.map((x) => `<option${x.nome === destino ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
        <button class="botao" id="g-mesclar">${confirmar ? `Confirmar, mover ${uso.total}` : 'Mesclar'}</button></div></div>` : ''}
      <div class="cartao bloco-gerir"><h3>${c.arquivada ? 'Arquivada' : 'Arquivar'}</h3>
        <p class="sub">${c.arquivada ? `Arquivada em ${c.arquivada.split('-').reverse().join('/')}. Os meses até lá continuam com ela.` : `Os meses que já passaram continuam com ${esc(cat)}. Ela sai das escolhas, dos tetos e do planejado, e compras novas desses estabelecimentos caem em Outros. Reativar devolve tudo.`}</p>
        <button class="botao secundario" id="g-arquivar">${c.arquivada ? 'Reativar' : 'Arquivar'}</button></div>
      <div class="cartao bloco-gerir"><h3>Excluir de vez</h3>
        ${podeExcluir(cat) ? `<p class="sub">Nenhuma transação usa ${esc(cat)}, então ela pode sair sem mexer em nenhum mês.</p><button class="botao perigo" id="g-excluir">Excluir ${esc(cat)}</button>`
          : `<p class="sub">Só aparece quando nenhuma transação usa a categoria, para nenhum mês passado mudar sem você ver. Mescle, arquive ou troque as transações abaixo uma a uma.</p>`}</div>
      ${itens.length ? `<h3 class="titulo-lista">Em ${nomeMes(m!)}, ${itens.length} ${itens.length === 1 ? 'transação' : 'transações'}</h3><div class="lista-folha">${itens.map((p, i) => linhaEditavel(p, i)).join('')}</div>` : ''}`
    ligarTrocas(corpo, itens)
    const sel = corpo.querySelector<HTMLSelectElement>('#g-destino')
    if (sel) sel.onchange = () => { destino = sel.value; confirmar = false }
    corpo.querySelector<HTMLButtonElement>('#g-mesclar')?.addEventListener('click', () => {
      if (!confirmar) { confirmar = true; abrirFolhaDeNovo(); return }
      feito = mesclar(cat, destino); confirmar = false; salvar()
    })
    corpo.querySelector<HTMLButtonElement>('#g-arquivar')!.onclick = () => { if (c.arquivada) reativar(cat); else arquivar(cat); salvar() }
    corpo.querySelector<HTMLButtonElement>('#g-excluir')?.addEventListener('click', () => { excluir(cat); catAberta = null; salvar(); fecharFolha() })
  })
  function abrirFolhaDeNovo() { salvar(false) }
}

function guardarAjuste(id: string, a: { nota?: string; partes?: { nome: string; cat: string; v: number }[] }) {
  if (a.partes && !a.partes.length) delete a.partes
  if (a.nota || a.partes) E.ajustes[id] = a; else delete E.ajustes[id]
}
function trocarCategoria(de: string, para: string) {
  for (const r of Object.values(E.regras)) if (r.cat === de) r.cat = para
  for (const a of Object.values(E.ajustes)) a.partes?.forEach((p) => { if (p.cat === de) p.cat = para })
}
