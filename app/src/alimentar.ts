/* Aba Alimentar. Onde se sobe arquivo, classifica, marca fixa, escreve observação e divide transação */
import { carregarExemplo, E, importarArquivos, NAO, PALETA, salvar } from './estado'
import { categoriaDe, corDe, ehFixa, fixas, mesesDisponiveis, nomeDe, nomeMes, renda, transacoesDoMes } from './calculo'
import { brl, brl2, esc } from './graficos'
import { chave, num } from './leitores'
import { pilulasDeMes, ui } from './comum'
import type { Parte, Tx } from './tipos'

const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const opcoes = (sel: string) => [...E.categorias.map((c) => c.nome), NAO].map((n) => `<option${n === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')
let filtro = '', busca = '', rascunho: Parte[] | null = null, armado: string | null = null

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
        <label class="soltar" id="soltar"><b>Solte os arquivos aqui ou toque para escolher</b><input type="file" id="arquivos" accept=".csv,.pdf,.txt" multiple><span class="sub" id="msg-import"></span></label>
      </div>
      <div class="cartao"><h2>Renda de ${R.mes ? nomeMes(R.mes) : ''}</h2><p class="sub">O que entrou na conta. Desmarque o que não é renda, como resgate da caixinha.</p>
        ${R.itens.map((i) => `<label class="marcar"><input type="checkbox" data-renda="${esc(i.k)}" ${E.naoRenda[i.k] ? '' : 'checked'}><span>${esc(i.desc)}${i.n > 1 ? ` (${i.n} vezes)` : ''}</span><b>${brl2(i.v)}</b></label>`).join('') || '<p class="sub">Importe um extrato da conta.</p>'}
        <p class="total">Renda considerada <b>${brl2(R.v)}</b></p>
      </div>
    </div>
  </section>

  <section class="faixa">
    <div class="cabeca"><h2>Transações</h2>${m ? pilulasDeMes(meses, m) : ''}</div>
    <div class="filtros"><select id="filtro" aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>${E.categorias.map((c) => `<option${c.nome === filtro ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}<option${filtro === NAO ? ' selected' : ''}>${NAO}</option></select>
      <input id="busca" type="search" placeholder="Buscar pelo nome" value="${esc(busca)}"><span class="sub">${lista.length} de ${todas.length}</span></div>
    <div class="cartao sem-padding">${lista.map(linha).join('') || '<p class="sub vazio-lista">Nada com esse filtro.</p>'}</div>
  </section>

  <section class="faixa">
    <div class="grade dois">
      <div class="cartao"><h2>Despesas fixas</h2><p class="sub">Tudo entra como variável. Marque fixa numa transação ou numa categoria inteira. O valor vem do último arquivo.</p>
        ${fx.map((f) => `<div class="fixa"><span class="data">${String(f.dia).padStart(2, '0')}</span><span><b>${esc(f.nome)}</b><small>${esc(f.cat)}, ${esc(f.fonte)}${f.pelaCategoria ? ', pela categoria' : ''}</small></span><span class="v">${brl2(f.v)}</span>
          <button class="x" ${f.pelaCategoria ? `data-tirar-cat="${esc(f.cat)}" title="Tirar a categoria ${esc(f.cat)} das fixas"` : `data-tirar="${esc(f.merchant)}" title="Deixar como variável"`} aria-label="Deixar ${esc(f.nome)} como variável">×</button></div>`).join('') || '<p class="sub">Nenhuma fixa marcada.</p>'}
        <p class="total">Total <b>${brl2(fx.reduce((s, f) => s + f.v, 0))}</b> por mês</p>
      </div>
      <div class="cartao"><h2>Categorias e tetos</h2><p class="sub">O teto é o planejado do mês, comparado na aba Acompanhar. Toque na cor para trocar.</p>
        <div class="cats">${E.categorias.map((c, i) => `<div class="cat">
          <button class="cor" style="background:${c.cor}" data-cor="${i}" aria-label="Trocar a cor de ${esc(c.nome)}"></button>
          <input data-nome="${i}" value="${esc(c.nome)}" aria-label="Nome da categoria">
          <label class="mini-marcar"><input type="checkbox" data-catfixa="${i}" ${c.fixa ? 'checked' : ''}>fixa</label>
          <div class="dinheiro pequeno"><b>R$</b><input data-teto="${i}" inputmode="decimal" value="${c.teto ? c.teto.toLocaleString('pt-BR') : ''}" placeholder="teto" aria-label="Teto de ${esc(c.nome)}"></div>
          <button class="x" data-apagar="${i}" aria-label="Apagar ${esc(c.nome)}">${armado === 'cat' + i ? '✓' : '×'}</button></div>`).join('')}</div>
        <form class="nova" id="nova-cat"><input id="nova-nome" placeholder="Nova categoria" required><button class="botao">Adicionar</button></form>
        ${armado?.startsWith('cat') ? '<p class="sub">Toque no ✓ para apagar. As transações dela vão para Outros.</p>' : ''}
      </div>
    </div>
  </section>

  <section class="faixa">
    <div class="grade dois">
      <div class="cartao"><h2>Cartões</h2>
        <div class="cartoes">${E.cartoes.map((c, i) => `<div class="cartao-cfg"><b>${esc(c.name)}</b><label>Fecha dia<input data-c="${i}" data-k="fech" inputmode="numeric" value="${c.fech}"></label><label>Vence dia<input data-c="${i}" data-k="venc" inputmode="numeric" value="${c.venc}"></label></div>`).join('')}</div>
      </div>
      <div class="cartao"><h2>Dados de exemplo</h2><p class="sub">Tudo aqui é inventado, nos mesmos formatos dos arquivos dos bancos. Seis meses com cenários diferentes, do mês folgado ao mês no vermelho.</p>
        <button class="botao secundario" id="exemplo">${armado === 'exemplo' ? 'Confirmar, apaga o que mudou' : 'Voltar para os dados de exemplo'}</button></div>
    </div>
  </section>`

  ligar(raiz, todas)
}

function linha(t: Tx) {
  const d = new Date(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8, 10))
  const cat = categoriaDe(t), aj = E.ajustes[t.id] || {}, fixa = ehFixa(t, cat), pelaCat = !!E.categorias.find((c) => c.nome === cat)?.fixa
  const abrindo = ui.editando === t.id
  return `<div class="tx${abrindo ? ' aberta' : ''}" id="tx-${esc(t.id)}">
    <span class="data"><b>${SEM[d.getDay()]}</b> ${t.date.slice(8, 10)}/${t.date.slice(5, 7)}</span>
    <span class="nome">${esc(nomeDe(t))}<i class="etq">${esc(t.fonteNome)}</i>${t.pof ? `<i class="etq">parcela ${t.pn}/${t.pof}</i>` : ''}</span>
    <span class="v">${brl2(t.amount)}</span>
    <div class="acoes">
      <span class="ponto" style="background:${corDe(cat)}"></span><select data-cat="${esc(t.merchant)}" aria-label="Categoria de ${esc(nomeDe(t))}">${opcoes(cat)}</select>
      ${cat !== NAO && !t.pof ? `<button class="chip" data-fixa="${esc(t.merchant)}" aria-pressed="${fixa}" ${pelaCat ? 'disabled title="A categoria inteira é fixa"' : ''}>${fixa ? 'Fixa' : 'Variável'}</button>` : ''}
      <button class="chip" data-editar="${esc(t.id)}" aria-expanded="${abrindo}">${aj.nota || aj.partes?.length ? 'Editar' : 'Nota ou dividir'}</button>
    </div>
    ${!abrindo && aj.nota ? `<p class="nota">${esc(aj.nota)}</p>` : ''}
    ${!abrindo && aj.partes?.length ? `<p class="nota">Dividida em ${aj.partes.length + 1} partes, ${aj.partes.map((p) => `${esc(p.nome || p.cat)} ${brl(p.v)}`).join(', ')}, e o resto em ${esc(cat)}</p>` : ''}
    ${abrindo ? editor(t, cat) : ''}
  </div>`
}

function editor(t: Tx, cat: string) {
  const partes = rascunho ?? E.ajustes[t.id]?.partes ?? []
  const resto = t.amount - partes.reduce((s, p) => s + (p.v || 0), 0)
  return `<div class="editor">
    <label class="campo"><span>Observação</span><textarea id="nota" rows="2" placeholder="Ex. presente de aniversário da mãe">${esc(E.ajustes[t.id]?.nota || '')}</textarea></label>
    <div class="partes"><span class="rotulo">Dividir a compra</span>
      ${partes.map((p, i) => `<div class="parte"><input data-pn="${i}" value="${esc(p.nome)}" placeholder="O que foi"><select data-pc="${i}">${opcoes(p.cat)}</select><div class="dinheiro pequeno"><b>R$</b><input data-pv="${i}" inputmode="decimal" value="${p.v ? p.v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}"></div><button class="x" data-px="${i}" aria-label="Tirar a parte">×</button></div>`).join('')}
      <div class="parte resto"><span>${partes.length ? 'O resto fica em' : 'Sem divisão, tudo em'} ${esc(cat)}</span><b class="${resto < 0 ? 'neg' : ''}">${brl2(resto)}</b></div>
      ${resto < 0 ? '<p class="neg sub">As partes passam do valor da compra.</p>' : ''}
      <button class="botao secundario" id="nova-parte">Adicionar parte</button>
    </div>
    <div class="fim-editor"><button class="botao" id="salvar-tx" ${resto < 0 ? 'disabled' : ''}>Salvar</button><button class="link" id="cancelar-tx">Cancelar</button></div>
  </div>`
}

function ligar(raiz: HTMLElement, todas: Tx[]) {
  const de = <T extends Element = HTMLElement>(s: string) => Array.from(raiz.querySelectorAll<T>(s) as NodeListOf<T>)
  const redesenhar = () => alimentar(raiz)
  const arquivos = raiz.querySelector<HTMLInputElement>('#arquivos')!, soltar = raiz.querySelector<HTMLElement>('#soltar')!
  const importar = async (l: FileList | File[]) => { raiz.querySelector('#msg-import')!.textContent = 'Lendo…'; const msgs = await importarArquivos(l); const el = raiz.querySelector('#msg-import'); if (el) el.textContent = msgs.join('. ') + '.' }
  arquivos.onchange = () => arquivos.files && importar(arquivos.files)
  soltar.ondragover = (e) => { e.preventDefault(); soltar.classList.add('sobre') }
  soltar.ondragleave = () => soltar.classList.remove('sobre')
  soltar.ondrop = (e) => { e.preventDefault(); soltar.classList.remove('sobre'); if (e.dataTransfer?.files) importar(e.dataTransfer.files) }
  de<HTMLInputElement>('[data-renda]').forEach((cb) => (cb.onchange = () => { if (cb.checked) delete E.naoRenda[cb.dataset.renda!]; else E.naoRenda[cb.dataset.renda!] = true; salvar() }))
  de<HTMLButtonElement>('[data-mes]').forEach((b) => (b.onclick = () => { ui.mes = b.dataset.mes!; ui.editando = null; rascunho = null; redesenhar() }))
  raiz.querySelector<HTMLSelectElement>('#filtro')!.onchange = (e) => { filtro = (e.target as HTMLSelectElement).value; redesenhar() }
  const b = raiz.querySelector<HTMLInputElement>('#busca')!
  b.oninput = () => { busca = b.value; redesenhar(); const n = raiz.querySelector<HTMLInputElement>('#busca')!; n.focus(); n.setSelectionRange(busca.length, busca.length) }

  /* Categoria e fixa valem para o estabelecimento, nesta e nas próximas faturas */
  de<HTMLSelectElement>('[data-cat]').forEach((s) => (s.onchange = () => { const k = chave(s.dataset.cat!); E.regras[k] = { ...(E.regras[k] || { nome: s.dataset.cat! }), cat: s.value, src: 'voce' }; salvar() }))
  de<HTMLButtonElement>('[data-fixa]').forEach((bt) => (bt.onclick = () => { const m = bt.dataset.fixa!, k = chave(m); const t = todas.find((x) => x.merchant === m)!; const r = E.regras[k] || { cat: categoriaDe(t), src: 'auto', nome: m }; E.regras[k] = { ...r, fixa: !r.fixa }; salvar() }))
  de<HTMLButtonElement>('[data-editar]').forEach((bt) => (bt.onclick = () => { ui.editando = ui.editando === bt.dataset.editar ? null : bt.dataset.editar!; rascunho = null; redesenhar(); document.getElementById('tx-' + ui.editando)?.scrollIntoView({ block: 'nearest' }) }))

  if (ui.editando) {
    const t = todas.find((x) => x.id === ui.editando)
    if (t) {
      const lerRascunho = () => { rascunho = (rascunho ?? E.ajustes[t.id]?.partes ?? []).map((p, i) => ({ nome: raiz.querySelector<HTMLInputElement>(`[data-pn="${i}"]`)?.value ?? p.nome, cat: raiz.querySelector<HTMLSelectElement>(`[data-pc="${i}"]`)?.value ?? p.cat, v: num(raiz.querySelector<HTMLInputElement>(`[data-pv="${i}"]`)?.value ?? String(p.v)) })) }
      const notaAtual = () => raiz.querySelector<HTMLTextAreaElement>('#nota')?.value ?? ''
      const manterNota = (fn: () => void) => { const n = notaAtual(); fn(); redesenhar(); const el = raiz.querySelector<HTMLTextAreaElement>('#nota'); if (el) el.value = n }
      raiz.querySelector<HTMLButtonElement>('#nova-parte')!.onclick = () => manterNota(() => { lerRascunho(); rascunho!.push({ nome: '', cat: categoriaDe(t), v: 0 }) })
      de<HTMLButtonElement>('[data-px]').forEach((bt) => (bt.onclick = () => manterNota(() => { lerRascunho(); rascunho!.splice(+bt.dataset.px!, 1) })))
      de<HTMLInputElement>('[data-pv]').forEach((el) => (el.onchange = () => manterNota(lerRascunho)))
      raiz.querySelector<HTMLButtonElement>('#salvar-tx')!.onclick = () => {
        lerRascunho()
        const partes = rascunho!.filter((p) => p.v > 0), nota = notaAtual().trim()
        if (partes.length || nota) E.ajustes[t.id] = { ...(nota ? { nota } : {}), ...(partes.length ? { partes } : {}) }; else delete E.ajustes[t.id]
        ui.editando = null; rascunho = null; salvar()
      }
      raiz.querySelector<HTMLButtonElement>('#cancelar-tx')!.onclick = () => { ui.editando = null; rascunho = null; redesenhar() }
    }
  }

  /* Fixas. Tirar uma fixa de transação volta ela para variável; tirar uma da categoria desmarca a categoria */
  de<HTMLButtonElement>('[data-tirar]').forEach((bt) => (bt.onclick = () => { const k = chave(bt.dataset.tirar!); if (E.regras[k]) E.regras[k] = { ...E.regras[k], fixa: false }; salvar() }))
  de<HTMLButtonElement>('[data-tirar-cat]').forEach((bt) => (bt.onclick = () => { const c = E.categorias.find((x) => x.nome === bt.dataset.tirarCat); if (c) c.fixa = false; salvar() }))

  /* Categorias */
  de<HTMLButtonElement>('[data-cor]').forEach((bt) => (bt.onclick = () => { const c = E.categorias[+bt.dataset.cor!]; c.cor = PALETA[(PALETA.indexOf(c.cor) + 1) % PALETA.length]; salvar() }))
  de<HTMLInputElement>('[data-catfixa]').forEach((cb) => (cb.onchange = () => { E.categorias[+cb.dataset.catfixa!].fixa = cb.checked; salvar() }))
  de<HTMLInputElement>('[data-teto]').forEach((el) => (el.onchange = () => { const v = num(el.value); E.categorias[+el.dataset.teto!].teto = v > 0 ? v : undefined; salvar() }))
  de<HTMLInputElement>('[data-nome]').forEach((el) => (el.onchange = () => { const c = E.categorias[+el.dataset.nome!], novo = el.value.trim(); if (!novo || E.categorias.some((x) => x !== c && x.nome === novo)) { el.value = c.nome; return } trocarCategoria(c.nome, novo); c.nome = novo; salvar() }))
  de<HTMLButtonElement>('[data-apagar]').forEach((bt) => (bt.onclick = () => {
    const i = +bt.dataset.apagar!
    if (armado !== 'cat' + i) { armado = 'cat' + i; redesenhar(); return }
    armado = null; const c = E.categorias[i]; if (c.nome === 'Outros') { redesenhar(); return }
    trocarCategoria(c.nome, 'Outros'); E.categorias.splice(i, 1); salvar()
  }))
  raiz.querySelector<HTMLFormElement>('#nova-cat')!.onsubmit = (e) => {
    e.preventDefault(); const n = raiz.querySelector<HTMLInputElement>('#nova-nome')!.value.trim()
    if (!n || n === NAO || E.categorias.some((c) => c.nome === n)) return
    E.categorias.push({ nome: n, cor: PALETA[E.categorias.length % PALETA.length] }); salvar()
  }
  de<HTMLInputElement>('[data-c]').forEach((el) => (el.onchange = () => { E.cartoes[+el.dataset.c!][el.dataset.k as 'fech' | 'venc'] = Math.min(28, Math.max(1, parseInt(el.value) || 1)); salvar() }))
  raiz.querySelector<HTMLButtonElement>('#exemplo')!.onclick = async () => { if (armado !== 'exemplo') { armado = 'exemplo'; redesenhar(); return } armado = null; await carregarExemplo() }
}

function trocarCategoria(de: string, para: string) {
  for (const r of Object.values(E.regras)) if (r.cat === de) r.cat = para
  for (const a of Object.values(E.ajustes)) a.partes?.forEach((p) => { if (p.cat === de) p.cat = para })
}
