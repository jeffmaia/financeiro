/* Aba Alimentar. Onde se sobe arquivo, classifica, marca fixa, escreve observação e divide transação */
import { carregarExemplo, E, importarArquivos, NAO, PALETA, salvar } from './estado'
import { categoriaDe, corDe, ehFixa, fixas, iconeDe, mesesDisponiveis, nomeDe, nomeMes, renda, transacoesDoMes } from './calculo'
import { brl, brl2, esc } from './graficos'
import { icone, iconeAcao, ICONES } from './icones'
import { chave, num } from './leitores'
import { ligarSeletor, seletorDeMes, textoSobre, ui } from './comum'
import type { Tx } from './tipos'

const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const opcoes = (sel: string) => [...E.categorias.map((c) => c.nome), NAO].map((n) => `<option${n === sel ? ' selected' : ''}>${esc(n)}</option>`).join('')
const bolinha = (cat: string, tam = 34) => `<span class="ico" style="width:${tam}px;height:${tam}px;background:${corDe(cat)};color:${textoSobre(corDe(cat))}">${icone(iconeDe(cat), Math.round(tam * 0.52))}</span>`
let filtro = '', busca = '', armado: string | null = null, catAberta: number | null = null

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
        <label class="soltar" id="soltar"><b>Escolher arquivos</b><span class="sub">ou solte aqui no computador</span><input type="file" id="arquivos" accept=".csv,.pdf,.txt" multiple><span class="sub" id="msg-import"></span></label>
      </div>
      <div class="cartao"><h2>Renda de ${R.mes ? nomeMes(R.mes) : ''}</h2><p class="sub">O que entrou na conta. Desmarque o que não é renda, como resgate da caixinha.</p>
        ${R.itens.map((i) => `<label class="marcar"><input type="checkbox" data-renda="${esc(i.k)}" ${E.naoRenda[i.k] ? '' : 'checked'}><span>${esc(i.desc)}${i.n > 1 ? ` (${i.n} vezes)` : ''}</span><b>${brl2(i.v)}</b></label>`).join('') || '<p class="sub">Importe um extrato da conta.</p>'}
        <p class="total">Renda considerada <b>${brl2(R.v)}</b></p>
      </div>
    </div>
  </section>

  <section class="faixa">
    <div class="cabeca"><h2>Transações</h2>${m ? seletorDeMes(meses, m) : ''}</div>
    <div class="filtros"><select id="filtro" aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>${E.categorias.map((c) => `<option${c.nome === filtro ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}<option${filtro === NAO ? ' selected' : ''}>${NAO}</option></select>
      <input id="busca" type="search" placeholder="Buscar pelo nome" value="${esc(busca)}"><span class="sub">${lista.length} de ${todas.length}</span></div>
    <div class="cartao lista">${lista.map(linha).join('') || '<p class="sub vazio-lista">Nada com esse filtro.</p>'}</div>
  </section>

  <section class="faixa">
    <div class="grade dois">
      <div class="cartao"><h2>Despesas fixas</h2><p class="sub">Tudo entra como variável. Marque fixa numa transação ou numa categoria inteira. O valor vem do último arquivo.</p>
        ${fx.map((f) => `<div class="fixa">${bolinha(f.cat, 30)}<span><b>${esc(f.nome)}</b><small>dia ${f.dia}, ${esc(f.fonte)}${f.pelaCategoria ? `, pela categoria ${esc(f.cat)}` : ''}</small></span><span class="v">${brl2(f.v)}</span>
          <button class="x" ${f.pelaCategoria ? `data-tirar-cat="${esc(f.cat)}" title="Tirar a categoria ${esc(f.cat)} das fixas"` : `data-tirar="${esc(f.merchant)}" title="Deixar como variável"`} aria-label="Deixar ${esc(f.nome)} como variável">×</button></div>`).join('') || '<p class="sub">Nenhuma fixa marcada.</p>'}
        <p class="total">Total <b>${brl2(fx.reduce((s, f) => s + f.v, 0))}</b> por mês</p>
      </div>
      <div class="cartao"><h2>Categorias e tetos</h2><p class="sub">O teto é o planejado do mês. Toque no ícone para trocar cor e ícone.</p>
        <div class="cats">${E.categorias.map((c, i) => `<div class="cat${catAberta === i ? ' aberta' : ''}">
          <button class="ico-btn" data-abrir-cat="${i}" aria-expanded="${catAberta === i}" aria-label="Trocar cor e ícone de ${esc(c.nome)}">${bolinha(c.nome, 36)}</button>
          <input class="nome-cat" data-nome="${i}" value="${esc(c.nome)}" aria-label="Nome da categoria">
          <button class="x" data-apagar="${i}" aria-label="Apagar ${esc(c.nome)}">${armado === 'cat' + i ? '✓' : '×'}</button>
          <label class="interruptor"><input type="checkbox" role="switch" data-catfixa="${i}" ${c.fixa ? 'checked' : ''}><span>Fixa</span></label>
          <div class="dinheiro pequeno"><b>R$</b><input data-teto="${i}" inputmode="decimal" value="${c.teto ? c.teto.toLocaleString('pt-BR') : ''}" placeholder="teto" aria-label="Teto de ${esc(c.nome)}"></div>
          ${catAberta === i ? `<div class="paleta"><span class="rotulo">Cor</span><div class="cores">${PALETA.map((p) => `<button class="cor${p === c.cor ? ' on' : ''}" style="background:${p}" data-cor="${p}" aria-label="Cor ${p}" aria-pressed="${p === c.cor}"></button>`).join('')}</div>
            <span class="rotulo">Ícone</span><div class="icones">${Object.keys(ICONES).map((n) => `<button class="${n === iconeDe(c.nome) ? 'on' : ''}" data-icone="${n}" aria-label="Ícone ${n}" aria-pressed="${n === iconeDe(c.nome)}">${icone(n, 20)}</button>`).join('')}</div></div>` : ''}
        </div>`).join('')}</div>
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

  ligar(raiz, todas, meses)
}

function linha(t: Tx) {
  const d = new Date(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8, 10))
  const cat = categoriaDe(t), aj = E.ajustes[t.id] || {}, fixa = ehFixa(t, cat), pelaCat = !!E.categorias.find((c) => c.nome === cat)?.fixa
  const partes = aj.partes || [], resto = t.amount - partes.reduce((s, p) => s + (p.v || 0), 0)
  const notando = ui.editando === t.id
  return `<div class="tx" id="tx-${esc(t.id)}">
    <div class="tx-topo">${bolinha(cat)}<span class="nome"><b>${esc(nomeDe(t))}</b><small>${SEM[d.getDay()]} ${t.date.slice(8, 10)}/${t.date.slice(5, 7)}, ${esc(t.fonteNome)}${t.pof ? `, parcela ${t.pn} de ${t.pof}` : ''}</small></span><span class="v">${brl2(t.amount)}</span></div>
    <div class="acoes">
      <select data-cat="${esc(t.merchant)}" aria-label="Categoria de ${esc(nomeDe(t))}">${opcoes(cat)}</select>
      ${cat !== NAO && !t.pof ? `<button class="chip${fixa ? ' on' : ''}" data-fixa="${esc(t.merchant)}" aria-pressed="${fixa}" ${pelaCat ? 'disabled title="A categoria inteira é fixa"' : ''}>${fixa ? 'Fixa' : 'Variável'}</button>` : ''}
      <button class="chip icone" data-nota="${esc(t.id)}" aria-expanded="${notando}" aria-label="Observação" title="Observação">${iconeAcao('nota')}</button>
      <button class="chip icone" data-dividir="${esc(t.id)}" aria-label="Dividir em partes" title="Dividir em partes">${iconeAcao('dividir')}</button>
    </div>
    ${notando ? `<div class="editor"><label class="campo"><span>Observação</span><textarea id="nota" rows="2" placeholder="Ex. presente de aniversário da mãe">${esc(aj.nota || '')}</textarea></label><div class="fim-editor"><button class="botao" id="salvar-nota">Salvar</button><button class="link" id="cancelar-nota">Cancelar</button></div></div>` : aj.nota ? `<p class="nota">${esc(aj.nota)}</p>` : ''}
    ${partes.length ? `<div class="subs">${partes.map((p, i) => `<div class="sub-tx">
        ${bolinha(p.cat, 28)}
        <input data-pn="${esc(t.id)}|${i}" value="${esc(p.nome)}" placeholder="O que foi" aria-label="O que foi">
        <div class="dinheiro pequeno"><b>R$</b><input data-pv="${esc(t.id)}|${i}" inputmode="decimal" value="${p.v ? p.v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}" aria-label="Valor da parte"></div>
        <select data-pc="${esc(t.id)}|${i}" aria-label="Categoria da parte">${opcoes(p.cat)}</select>
        <button class="x" data-px="${esc(t.id)}|${i}" aria-label="Juntar de volta">×</button></div>`).join('')}
      <div class="sub-tx resto">${bolinha(cat, 28)}<span><b>Restante</b><small>fica em ${esc(cat)}</small></span><b class="v ${resto < 0 ? 'neg' : ''}">${brl2(resto)}</b></div>
      ${resto < 0 ? '<p class="neg sub">As partes passam do valor da compra.</p>' : ''}</div>` : ''}
  </div>`
}

function ligar(raiz: HTMLElement, todas: Tx[], meses: string[]) {
  const de = <T extends Element = HTMLElement>(s: string) => Array.from(raiz.querySelectorAll<T>(s) as NodeListOf<T>)
  const redesenhar = () => alimentar(raiz)
  const arquivos = raiz.querySelector<HTMLInputElement>('#arquivos')!, soltar = raiz.querySelector<HTMLElement>('#soltar')!
  const importar = async (l: FileList | File[]) => { raiz.querySelector('#msg-import')!.textContent = 'Lendo…'; const msgs = await importarArquivos(l); const el = raiz.querySelector('#msg-import'); if (el) el.textContent = msgs.join('. ') + '.' }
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
  de<HTMLButtonElement>('[data-px]').forEach((el) => (el.onclick = () => { const { id, i, a } = parte(el.dataset.px!); a.partes!.splice(i, 1); guardarAjuste(id, a); salvar() }))

  /* Fixas. Tirar uma fixa de transação volta ela para variável; tirar uma da categoria desmarca a categoria */
  de<HTMLButtonElement>('[data-tirar]').forEach((bt) => (bt.onclick = () => { const k = chave(bt.dataset.tirar!); if (E.regras[k]) E.regras[k] = { ...E.regras[k], fixa: false }; salvar() }))
  de<HTMLButtonElement>('[data-tirar-cat]').forEach((bt) => (bt.onclick = () => { const c = E.categorias.find((x) => x.nome === bt.dataset.tirarCat); if (c) c.fixa = false; salvar() }))

  /* Categorias */
  de<HTMLButtonElement>('[data-abrir-cat]').forEach((bt) => (bt.onclick = () => { const i = +bt.dataset.abrirCat!; catAberta = catAberta === i ? null : i; redesenhar() }))
  de<HTMLButtonElement>('[data-cor]').forEach((bt) => (bt.onclick = () => { E.categorias[catAberta!].cor = bt.dataset.cor!; salvar() }))
  de<HTMLButtonElement>('[data-icone]').forEach((bt) => (bt.onclick = () => { E.categorias[catAberta!].icone = bt.dataset.icone!; salvar() }))
  de<HTMLInputElement>('[data-catfixa]').forEach((cb) => (cb.onchange = () => { E.categorias[+cb.dataset.catfixa!].fixa = cb.checked; salvar() }))
  de<HTMLInputElement>('[data-teto]').forEach((el) => (el.onchange = () => { const v = num(el.value); E.categorias[+el.dataset.teto!].teto = v > 0 ? v : undefined; salvar() }))
  de<HTMLInputElement>('[data-nome]').forEach((el) => (el.onchange = () => { const c = E.categorias[+el.dataset.nome!], novo = el.value.trim(); if (!novo || E.categorias.some((x) => x !== c && x.nome === novo)) { el.value = c.nome; return } trocarCategoria(c.nome, novo); c.nome = novo; salvar() }))
  de<HTMLButtonElement>('[data-apagar]').forEach((bt) => (bt.onclick = () => {
    const i = +bt.dataset.apagar!
    if (armado !== 'cat' + i) { armado = 'cat' + i; redesenhar(); return }
    armado = null; catAberta = null; const c = E.categorias[i]; if (c.nome === 'Outros') { redesenhar(); return }
    trocarCategoria(c.nome, 'Outros'); E.categorias.splice(i, 1); salvar()
  }))
  raiz.querySelector<HTMLFormElement>('#nova-cat')!.onsubmit = (e) => {
    e.preventDefault(); const n = raiz.querySelector<HTMLInputElement>('#nova-nome')!.value.trim()
    if (!n || n === NAO || E.categorias.some((c) => c.nome === n)) return
    E.categorias.push({ nome: n, cor: PALETA[E.categorias.length % PALETA.length], icone: 'outros' }); catAberta = E.categorias.length - 1; salvar()
  }
  de<HTMLInputElement>('[data-c]').forEach((el) => (el.onchange = () => { E.cartoes[+el.dataset.c!][el.dataset.k as 'fech' | 'venc'] = Math.min(28, Math.max(1, parseInt(el.value) || 1)); salvar() }))
  raiz.querySelector<HTMLButtonElement>('#exemplo')!.onclick = async () => { if (armado !== 'exemplo') { armado = 'exemplo'; redesenhar(); return } armado = null; await carregarExemplo() }
}

function guardarAjuste(id: string, a: { nota?: string; partes?: { nome: string; cat: string; v: number }[] }) {
  if (a.partes && !a.partes.length) delete a.partes
  if (a.nota || a.partes) E.ajustes[id] = a; else delete E.ajustes[id]
}
function trocarCategoria(de: string, para: string) {
  for (const r of Object.values(E.regras)) if (r.cat === de) r.cat = para
  for (const a of Object.values(E.ajustes)) a.partes?.forEach((p) => { if (p.cat === de) p.cat = para })
}
