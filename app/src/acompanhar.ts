/* Aba Acompanhar. Só leitura, pensada primeiro para o iPhone */
import { E, NAO, salvar } from './estado'
import { acumulado, categoria, ciclo, corDe, diaADia, fixoVariavel, iconeDe, iso, mesAnterior, mesesDisponiveis, MESES, nomeMes, parcelados, parcelasNaFatura, parcelasPorMes, pedacosDoMes, planejadoRestante, plano, porCategoria, renda, type Grupo } from './calculo'
import { barraComposicao, barrasDiarias, brl, brl2, esc, linhaAcumulada, mapaDeAreas, minilinha, type Seg } from './graficos'
import { icone } from './icones'
import { num } from './leitores'
import { curto, delta, ligarSeletor, mesesDoAno, seletorDeAno, textoSobre, ui } from './comum'
import { abrirFolha, ligarTrocas, linhaEditavel } from './folha'

const COR_CARTAO: Record<string, string> = { nubank: 'var(--nubank)', mercadopago: 'var(--mp)' }
const SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const grande = (v: number, cls = '') => `<div class="numero ${cls}">${v < 0 ? '−' : ''}${brl(Math.abs(v))}</div>`
const dm = (d: Date) => `${d.getDate()} de ${MESES[d.getMonth()]}`
const bolinha = (cat: string, tam = 30) => `<span class="ico" style="width:${tam}px;height:${tam}px;background:${corDe(cat)};color:${textoSobre(corDe(cat))}">${icone(iconeDe(cat), Math.round(tam * 0.55))}</span>`
const segmento = (nome: string, opcoes: [string, string][], atual: string) =>
  `<div class="segmento" role="tablist">${opcoes.map(([v, l]) => `<button role="tab" data-${nome}="${v}" aria-selected="${v === atual}">${l}</button>`).join('')}</div>`
let diaSel: number | null = null, parcSel: string | null = null
const largo = () => innerWidth >= 760

export function acompanhar(raiz: HTMLElement) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  const meses = mesesDisponiveis()
  if (!meses.length) { raiz.innerHTML = `<section class="faixa"><div class="cartao vazio"><h2>Nada para mostrar ainda</h2><p>Importe os arquivos na aba Alimentar.</p></div></section>`; return }
  if (!ui.mes || !meses.includes(ui.mes)) ui.mes = meses[meses.length - 1]
  const m = ui.mes
  const R = renda(), P = plano(hoje, 1), mesP = MESES[P.mes.getMonth()]
  const abertas = P.cartoes.filter((x) => x.aberta)
  const pl = planejadoRestante(abertas)
  const somar = !!E.somarPlanejado && pl.restante > 0
  const comprometido = P.total + (somar ? pl.restante : 0), sobra = R.v - comprometido
  const segs: Seg[] = [{ rotulo: 'Fixas pela conta', v: P.fixoConta, cor: 'var(--fixo)' },
    ...P.cartoes.map((x) => ({ rotulo: `${x.c.name}${x.como === 'fechada' ? ', fechada' : x.como === 'aberta' ? ', digitado' : ', previsto'}`, v: x.v, cor: COR_CARTAO[x.c.id] || 'var(--suave)', tracejado: x.como === 'prevista' })),
    ...(somar ? [{ rotulo: 'Planejado a gastar', v: pl.restante, cor: 'var(--variavel)', tracejado: true }] : []),
    sobra >= 0 ? { rotulo: 'Sobra', v: sobra, cor: 'var(--pos)' } : { rotulo: 'Falta', v: -sobra, cor: 'var(--neg)' }]

  const fv = fixoVariavel(m)
  const ant = meses.includes(mesAnterior(m)) ? mesAnterior(m) : null, fvAnt = ant ? fixoVariavel(ant) : null
  const todas = porCategoria(m)
  const cats: Grupo[] = todas.map((g) => ({ ...g, v: ui.filtroFV === 'fixo' ? g.fixo : ui.filtroFV === 'variavel' ? g.v - g.fixo : g.v })).filter((g) => g.v >= 1).sort((a, b) => b.v - a.v)
  const totCats = cats.reduce((s, c) => s + c.v, 0)
  if (ui.categoria && !cats.some((c) => c.cat === ui.categoria)) ui.categoria = null
  const tetos = E.categorias.filter((c) => c.teto && !c.arquivada && c.nome !== NAO)
  const tetoTotal = tetos.reduce((s, c) => s + (c.teto || 0), 0), tetoRitmo = soVariavelTeto(tetos, ritmoSoVariavel())
  const atual = m === iso(hoje).slice(0, 7)
  const soVar = ritmoSoVariavel(), dias = diasDoRitmo(m, soVar)
  const parc = parcelados().filter((p) => !ui.cartaoParc || p.cartaoId === ui.cartaoParc)

  raiz.innerHTML = `
  <section class="faixa">
    <div class="cartao heroi">
      <div class="kpis par"><div><span class="rotulo">Sobra</span>${grande(sobra, sobra >= 0 ? 'pos' : 'neg')}<span class="sub">em ${mesP}, de ${brl(R.v)} de renda</span></div>
        <div><span class="rotulo">Comprometido</span>${grande(comprometido)}<span class="sub">em ${mesP}, ${somar ? 'fixas, cartões e o planejado' : 'fixas mais o que já está nos cartões'}</span></div></div>
      ${barraComposicao(segs, Math.max(R.v, comprometido))}
      <label class="chave"><span><b>Somar o planejado</b><small>${pl.tetoVar ? `${brl(pl.restante)} de ${brl(pl.tetoVar)} do variável planejado ainda por gastar. O que você digita acima do previsto sai daqui` : 'Defina tetos na aba Alimentar'}</small></span><input type="checkbox" role="switch" id="somar" ${E.somarPlanejado ? 'checked' : ''} ${pl.tetoVar ? '' : 'disabled'}></label>
      <div class="campos">${abertas.map((x) => `<label class="campo"><span>Fatura ${esc(x.c.name)} aberta, vence ${dm(x.vence)}</span>
        <div class="dinheiro"><b>R$</b><input data-parcial="${x.c.id}" inputmode="decimal" value="${x.digitado != null ? x.digitado.toLocaleString('pt-BR') : ''}" placeholder="previsto ${Math.round(x.previsto).toLocaleString('pt-BR')}"></div><small class="sub">O previsto vem das parcelas e fixas do cartão. Digite o parcial do app do banco.</small></label>`).join('')}</div>
    </div>
  </section>

  <section class="faixa">
    <div class="cabeca"><h2>${MESES[+m.slice(5, 7) - 1][0].toUpperCase() + MESES[+m.slice(5, 7) - 1].slice(1)} de ${m.slice(0, 4)}</h2></div>
    <div class="grade">
      <div class="cartao fv"><span class="rotulo">Fixo contra variável</span>
        <div class="kpis tres">${(['fixo', 'variavel', 'total'] as const).map((k) => `<div><span class="sub">${{ fixo: 'Fixo', variavel: 'Variável', total: 'Total' }[k]}</span><div class="numero medio">${brl(fv[k])}</div>${delta(fv[k], fvAnt ? fvAnt[k] : null, ant ? curto(ant) : '')}</div>`).join('')}</div>
        <div class="fv-barra">${barraComposicao([{ rotulo: `Fixo ${Math.round((fv.fixo / (fv.total || 1)) * 100)}%`, v: fv.fixo, cor: 'var(--fixo)' }, { rotulo: `Variável ${Math.round((fv.variavel / (fv.total || 1)) * 100)}%`, v: fv.variavel, cor: 'var(--variavel)' }])}</div>
      </div>
      <div class="cartao ritmo"><div class="cabeca-cartao"><span class="rotulo">Ritmo</span>${segmento('ritmo', [['dia', 'Dia a dia'], ['acumulado', 'Acumulado']], ui.ritmo)}</div>
        <div class="ritmo-fv">${segmento('rfv', [['tudo', 'Com fixo'], ['variavel', 'Só variável']], soVar ? 'variavel' : 'tudo')}</div>
        <div class="fig" id="ritmo"></div>
        <div class="detalhe-dia">${ui.ritmo === 'dia' ? detalheDia(m, dias, atual ? hoje.getDate() : undefined, soVar) : `<div class="legenda"><span><b style="background:var(--destaque)"></b>${nomeMes(m)}${soVar ? ', só variável' : ''}</span>${ant ? `<span><b style="background:var(--suave);height:3px;width:14px;border-radius:2px"></b>${nomeMes(ant)}</span>` : ''}${tetoRitmo ? `<span><b class="tracinho"></b>Planejado ${brl(tetoRitmo)}</span>` : ''}</div><p class="sub">Quanto já tinha saído até cada dia do mês, ${soVar ? 'só com o variável' : 'contando fixas e variáveis'}. O planejado é a soma dos tetos ${soVar ? 'das categorias que não são fixas' : 'das categorias'}.</p>`}</div>
      </div>
    </div>
  </section>

  <section class="faixa">
    <div class="grade dois">
      <div class="cartao"><div class="cabeca-cartao"><span class="rotulo">Categorias</span>${segmento('fv', [['tudo', 'Tudo'], ['fixo', 'Fixo'], ['variavel', 'Variável']], ui.filtroFV)}</div>
        <div class="fig mapa" id="mapa"></div>
        <div class="legenda-cats">${cats.map((c) => `<button class="leg${ui.categoria && ui.categoria !== c.cat ? ' apagado' : ''}" data-leg="${esc(c.cat)}" aria-pressed="${ui.categoria === c.cat}">${bolinha(c.cat, 26)}<span>${esc(c.cat)}</span><b>${brl(c.v)}</b><small>${Math.round((c.v / (totCats || 1)) * 100)}%</small></button>`).join('') || '<p class="sub">Nada neste filtro.</p>'}</div>
        <p class="sub dica">Toque numa categoria para ver e corrigir as transações.</p>
      </div>
      <div class="cartao"><span class="rotulo">Planejado contra realizado</span>
        <div class="metas">${tetos.length ? tetos.map((c) => { const g = todas.find((x) => x.cat === c.nome); const v = g?.v || 0, t = c.teto || 0, dif = v - t
          return `<div class="meta">${bolinha(c.nome, 28)}<div><div class="meta-topo"><b>${esc(c.nome)}</b><span class="${dif > 0 ? 'neg' : 'pos'}">${dif > 0 ? 'passou ' + brl(dif) : 'faltam ' + brl(-dif)}</span></div><div class="trilho"><i style="width:${Math.min(100, (v / (t || 1)) * 100)}%;background:${dif > 0 ? 'var(--neg)' : 'var(--pos)'}"></i></div><small class="sub">${brl(v)} de ${brl(t)}</small></div></div>` }).join('')
          : '<p class="sub">Defina tetos por categoria na aba Alimentar.</p>'}</div>
        ${tetos.length ? `<p class="sub total-meta">No total ${brl(todas.filter((c) => categoria(c.cat)?.teto).reduce((s, c) => s + c.v, 0))} de ${brl(tetoTotal)} planejados.</p>` : ''}
      </div>
    </div>
  </section>

  <section class="faixa">
    <div class="cartao"><div class="cabeca-cartao"><span class="rotulo">Parcelados</span>${segmento('parc', [['', 'Todos'], ...E.cartoes.map((c) => [c.id, c.name] as [string, string])], ui.cartaoParc)}</div>
      ${parcelamentos(parc)}
    </div>
  </section>

  <section class="faixa analise">
    <h2>Mês a mês</h2><p class="sub">Até doze meses de cada categoria, terminando no mês escolhido. O ponto com contorno marca o pico.</p>
    <div class="cartao"><div class="sparks">${sparks(meses, m)}</div></div>
  </section>`

  const ateDia = atual ? hoje.getDate() : undefined
  const fig = raiz.querySelector<HTMLElement>('#ritmo')!
  if (ui.ritmo === 'dia') barrasDiarias(fig, dias, ateDia, diaSel)
  else linhaAcumulada(fig, acumulado(m, soVar), ant ? acumulado(ant, soVar) : null, tetoRitmo || null, curto(m), ant ? curto(ant) : '', ateDia)
  mapaDeAreas(raiz.querySelector('#mapa')!, cats.map((c) => ({ id: c.cat, rotulo: c.cat, v: c.v, cor: corDe(c.cat), icone: iconeDe(c.cat), texto: textoSobre(corDe(c.cat)) })), ui.categoria)

  const redesenha = () => acompanhar(raiz)
  const escolher = (c: string) => { ui.categoria = c; folhaCategoria(m, () => raiz); redesenha() }
  /* Os gráficos são redesenhados quando mudam de tamanho, então o toque é ouvido na caixa */
  const mapa = raiz.querySelector<HTMLElement>('#mapa')!
  mapa.onclick = (e) => { const b = (e.target as Element).closest<SVGElement>('[data-bloco]'); if (b) escolher(b.dataset.bloco!) }
  mapa.onkeydown = (e) => { const b = (e.target as Element).closest<SVGElement>('[data-bloco]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); escolher(b.dataset.bloco!) } }
  fig.onclick = (e) => { const d = (e.target as Element).closest<SVGElement>('[data-dia]'); if (!d) return; diaSel = +d.dataset.dia!; folhaDia(m, ateDia, () => raiz); redesenha() }
  raiz.querySelectorAll<HTMLButtonElement>('[data-leg]').forEach((b) => (b.onclick = () => escolher(b.dataset.leg!)))
  raiz.querySelectorAll<HTMLButtonElement>('[data-ritmo]').forEach((b) => (b.onclick = () => { ui.ritmo = b.dataset.ritmo as typeof ui.ritmo; redesenha() }))
  raiz.querySelectorAll<HTMLButtonElement>('[data-rfv]').forEach((b) => (b.onclick = () => { try { localStorage.setItem(CHAVE_RFV, b.dataset.rfv!) } catch { /* sem armazenamento */ } ritmoFV = b.dataset.rfv!; redesenha() }))
  raiz.querySelectorAll<HTMLButtonElement>('[data-fv]').forEach((b) => (b.onclick = () => { ui.filtroFV = b.dataset.fv as typeof ui.filtroFV; redesenha() }))
  raiz.querySelectorAll<HTMLButtonElement>('[data-parc]').forEach((b) => (b.onclick = () => { ui.cartaoParc = b.dataset.parc!; parcSel = null; redesenha() }))
  raiz.querySelectorAll<HTMLButtonElement>('[data-pmes]').forEach((b) => (b.onclick = () => { parcSel = parcSel === b.dataset.pmes ? null : b.dataset.pmes!; redesenha() }))
  raiz.querySelector<HTMLButtonElement>('[data-ptodas]')?.addEventListener('click', () => { parcSel = null; redesenha() })
  raiz.querySelector<HTMLInputElement>('#somar')!.onchange = (e) => { E.somarPlanejado = (e.target as HTMLInputElement).checked; salvar() }
  raiz.querySelectorAll<HTMLInputElement>('[data-parcial]').forEach((el) => (el.onchange = () => {
    const c = E.cartoes.find((x) => x.id === el.dataset.parcial)!; const v = el.value.trim()
    if (!v) delete E.parcial[c.id]; else E.parcial[c.id] = { v: num(v), due: iso(ciclo(c, hoje).vence) }
    salvar()
  }))
}

/* Ritmo com ou sem o fixo. Sem o fixo, a média por dia é só do variável, que é o que dá para controlar */
const CHAVE_RFV = 'financeiro:ritmo-fv'
let ritmoFV = (() => { try { return localStorage.getItem(CHAVE_RFV) || 'tudo' } catch { return 'tudo' } })()
const ritmoSoVariavel = () => ritmoFV === 'variavel'
const diasDoRitmo = (m: string, soVar: boolean) => diaADia(m).map((d) => (soVar ? { fixo: 0, variavel: d.variavel } : d))
const soVariavelTeto = (tetos: typeof E.categorias, soVar: boolean) => tetos.filter((c) => !soVar || !c.fixa).reduce((s, c) => s + (c.teto || 0), 0)

function detalheDia(m: string, dias: { fixo: number; variavel: number }[], ate?: number, soVar = false) {
  const tot = dias.map((d) => d.fixo + d.variavel), usados = tot.slice(0, ate ?? tot.length)
  const media = usados.reduce((a, b) => a + b, 0) / (usados.length || 1)
  const i = diaSel ?? tot.indexOf(Math.max(...tot))
  const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, i + 1)
  return `<div class="dia-info"><span><b>${diaSel == null ? 'Maior dia, ' + SEM[d.getDay()] : SEM[d.getDay()][0].toUpperCase() + SEM[d.getDay()].slice(1)}, ${d.getDate()}</b><small>${soVar ? 'só variável' : `${dias[i].fixo ? `fixo ${brl(dias[i].fixo)}, ` : ''}variável ${brl(dias[i].variavel)}`}</small></span><b class="v">${brl(tot[i])}</b></div>
    <div class="legenda">${soVar ? '' : '<span><b style="background:var(--fixo)"></b>Fixo</span>'}<span><b style="background:var(--variavel)"></b>Variável</span><span><b class="tracinho"></b>Média ${brl(media)} por dia${soVar ? ' no variável' : ''}</span><span>Toque numa barra para ver as transações do dia</span></div>`
}

/* Folha da categoria. Lista do mês com o dia da semana, troca de categoria e atalho para as outras categorias */
function folhaCategoria(m: string, pagina: () => HTMLElement) {
  abrirFolha('Categoria', (corpo) => {
    const todas = porCategoria(m), ant = mesAnterior(m), antes = mesesDisponiveis().includes(ant) ? porCategoria(ant) : null
    const cat = ui.categoria!, g = todas.find((x) => x.cat === cat)
    const itens = (g?.itens || []).filter((p) => ui.filtroFV === 'tudo' || (ui.filtroFV === 'fixo') === p.fixa).sort((a, b) => (a.tx.date < b.tx.date ? 1 : a.tx.date > b.tx.date ? -1 : b.v - a.v))
    const v = itens.reduce((s, p) => s + p.v, 0)
    corpo.innerHTML = `<div class="folha-cab">${bolinha(cat, 44)}<div><h2>${esc(cat)}</h2><p class="sub">${nomeMes(m)} ${m.slice(0, 4)}${ui.filtroFV !== 'tudo' ? `, só ${ui.filtroFV === 'fixo' ? 'fixo' : 'variável'}` : ''}</p></div><div class="folha-total"><div class="numero medio">${brl(v)}</div>${delta(g?.v || 0, antes ? antes.find((x) => x.cat === cat)?.v || 0 : null, curto(ant))}</div></div>
      <div class="trilha-cats">${todas.map((x) => `<button class="chip${x.cat === cat ? ' on' : ''}" data-ir="${esc(x.cat)}" style="--c:${corDe(x.cat)}"><i></i>${esc(x.cat)}</button>`).join('')}</div>
      <div class="lista-folha">${itens.map((p, i) => linhaEditavel(p, i)).join('') || '<p class="sub">Nada nesta categoria.</p>'}</div>`
    ligarTrocas(corpo, itens)
    corpo.querySelectorAll<HTMLButtonElement>('[data-ir]').forEach((b) => (b.onclick = () => { ui.categoria = b.dataset.ir!; folhaCategoria(m, pagina); acompanhar(pagina()) }))
    corpo.querySelector('.trilha-cats .on')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, () => { ui.categoria = null; acompanhar(pagina()) })
}

/* Folha do dia a dia. O gráfico fica no alto e as transações do dia tocado aparecem embaixo */
function folhaDia(m: string, ateDia: number | undefined, pagina: () => HTMLElement) {
  abrirFolha('Dia a dia', (corpo) => {
    const soVar = ritmoSoVariavel(), dias = diasDoRitmo(m, soVar), i = diaSel ?? 0
    const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, i + 1)
    const itens = pedacosDoMes(m).filter((p) => p.cat !== NAO && !(soVar && p.fixa) && +p.tx.date.slice(8, 10) === i + 1).sort((a, b) => b.v - a.v)
    const tot = itens.reduce((s, p) => s + p.v, 0)
    corpo.innerHTML = `<div class="folha-fixo"><div class="folha-cab"><div><h2>Dia a dia</h2><p class="sub">${nomeMes(m)} ${m.slice(0, 4)}${soVar ? ', só variável' : ''}. Toque noutra barra para trocar o dia.</p></div></div>
      <div class="fig" id="folha-ritmo"></div>
      <div class="dia-info"><span><b>${SEM[d.getDay()][0].toUpperCase() + SEM[d.getDay()].slice(1)}, ${d.getDate()} de ${MESES[d.getMonth()]}</b><small>${itens.length} ${itens.length === 1 ? 'transação' : 'transações'}</small></span><b class="v">${brl(tot)}</b></div></div>
      <div class="lista-folha">${itens.map((p, k) => linhaEditavel(p, k, false)).join('') || '<p class="sub">Nenhum gasto neste dia.</p>'}</div>`
    const f = corpo.querySelector<HTMLElement>('#folha-ritmo')!
    barrasDiarias(f, dias, ateDia, i)
    f.onclick = (e) => { const b = (e.target as Element).closest<SVGElement>('[data-dia]'); if (!b) return; diaSel = +b.dataset.dia!; folhaDia(m, ateDia, pagina); acompanhar(pagina()) }
    ligarTrocas(corpo, itens)
  }, () => { diaSel = null; acompanhar(pagina()) })
}

function parcelamentos(lista: ReturnType<typeof parcelados>) {
  if (!lista.length) return '<p class="sub">Nenhuma compra parcelada em aberto.</p>'
  const porMes = parcelasPorMes(parcelados(true).filter((p) => !ui.cartaoParc || p.cartaoId === ui.cartaoParc)), max = Math.max(...porMes.map((x) => x.v), 1)
  const restante = lista.reduce((s, p) => s + p.restante, 0), agora = parcelasNaFatura(ui.cartaoParc || undefined)
  const fim = lista.reduce((a, p) => (p.termina > a ? p.termina : a), '')
  const sel = parcSel ? porMes.find((x) => x.mes === parcSel) : null
  const k = (rot: string, v: string, sub = '') => `<div><span class="sub">${rot}</span><div class="numero medio">${v}</div>${sub ? `<small>${sub}</small>` : ''}</div>`
  return `<div class="kpis quatro">${k('Última parcela', `${curto(fim)} ${fim.slice(2, 4)}`, `daqui a ${Math.max(0, (+fim.slice(0, 4) * 12 + +fim.slice(5, 7)) - (new Date().getFullYear() * 12 + new Date().getMonth() + 1))} meses`)}${k('Compras', String(lista.length), 'parceladas em aberto')}${k(`Na fatura de ${agora.mes ? curto(agora.mes) : ''}`, brl(agora.v), 'em parcelas')}${k('Ainda a pagar', brl(restante), 'somando tudo')}</div>
    <div class="colunas" role="group" aria-label="Parcelas nos próximos meses" style="grid-template-columns:repeat(${porMes.length},minmax(0,1fr))">${porMes.map((x) => `<button data-pmes="${x.mes}" aria-pressed="${x.mes === parcSel}" class="${parcSel && x.mes !== parcSel ? 'apagado' : ''}" ${x.v ? '' : 'disabled'} aria-label="${curto(x.mes)} ${x.mes.slice(0, 4)} ${brl(x.v)}"><span class="col-v">${x.v ? (x.v / 1000).toFixed(1).replace('.', ',') + 'k' : ''}</span><i style="height:${(x.v / max) * 100}%"></i><small>${curto(x.mes)}</small></button>`).join('')}</div>
    ${sel ? `<div class="cabeca-cartao sel-parc"><h3>${MESES[+sel.mes.slice(5, 7) - 1]} ${sel.mes.slice(0, 4)}, ${brl2(sel.v)}</h3><button class="link" data-ptodas>Ver todas</button></div>
      <div class="parcelas">${sel.itens.map(({ p, n }) => `<div class="parcela">${bolinha(p.cat, 30)}<span><b>${esc(p.nome)}</b><small>${esc(p.cartao)}, parcela ${n} de ${p.de}</small></span><span class="v"><b>${brl2(p.valor)}</b></span></div>`).join('')}</div>`
    : `<p class="sub">Toque num mês para ver as parcelas dele.</p>
    <div class="parcelas">${lista.map((p) => `<div class="parcela">${bolinha(p.cat, 30)}<span><b>${esc(p.nome)}</b><small>${esc(p.cartao)}, parcela ${p.parcela} de ${p.de}, até ${curto(p.termina)} ${p.termina.slice(2, 4)}</small></span><span class="v"><b>${brl2(p.valor)}</b><small>faltam ${brl(p.restante)}</small></span></div>`).join('')}</div>`}`
}

function sparks(meses: string[], m: string) {
  const idx = meses.indexOf(m), janela = meses.slice(Math.max(0, idx - 11), idx + 1)
  const por = janela.map((k) => porCategoria(k))
  const cats = E.categorias.filter((c) => por.some((p) => p.some((g) => g.cat === c.nome)))
  const linhas = cats.map((c) => { const vals = por.map((p) => p.find((g) => g.cat === c.nome)?.v || 0); const pico = vals.indexOf(Math.max(...vals)); return { c, vals, pico, atual: vals[vals.length - 1] } }).sort((a, b) => b.atual - a.atual)
  const per = janela.length > 1 ? `${curto(janela[0])} ${janela[0].slice(2, 4)} a ${curto(janela[janela.length - 1])} ${janela[janela.length - 1].slice(2, 4)}` : ''
  const quando = (l: (typeof linhas)[0]) => (l.pico === l.vals.length - 1 ? 'neste mês' : `em ${curto(janela[l.pico])} ${janela[l.pico].slice(2, 4)}`)
  const W = largo() ? 220 : 112
  return `<div class="spark cab"><span></span><span>Categoria</span><span class="col-pico">Pico</span><span class="col-mes">${curto(m)} ${m.slice(2, 4)}</span><span>${per}</span></div>` + linhas.map((l) => `<div class="spark">${bolinha(l.c.nome, 30)}
    <span><b>${esc(l.c.nome)}</b><small class="so-celular"><em>Pico ${brl(l.vals[l.pico])}</em> ${quando(l)}</small><small class="so-celular">${curto(m)} ${brl(l.atual)}</small></span>
    <span class="col-pico"><b>${brl(l.vals[l.pico])}</b><small>${quando(l)}</small></span>
    <span class="col-mes"><b>${brl(l.atual)}</b><small>${l.atual >= l.vals[l.pico] - 0.5 ? 'é o pico' : `${Math.round((l.atual / (l.vals[l.pico] || 1)) * 100)}% do pico`}</small></span>
    ${minilinha(l.vals, l.c.cor, W, 40, l.pico)}</div>`).join('')
}
