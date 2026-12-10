/* Aba Acompanhar. Só leitura, pensada primeiro para o iPhone */
import { E, NAO, salvar } from './estado'
import { acumulado, categoria, ciclo, corDe, diaADia, fixoVariavel, iconeDe, iso, mesAnterior, mesesDisponiveis, MESES, nomeMes, parcelados, parcelasPorMes, planejadoRestante, plano, porCategoria, renda, type Grupo } from './calculo'
import { barraComposicao, barrasDiarias, brl, brl2, esc, linhaAcumulada, mapaDeAreas, minilinha, type Seg } from './graficos'
import { icone } from './icones'
import { num } from './leitores'
import { curto, ligarSeletor, seletorDeMes, textoSobre, ui } from './comum'

const COR_CARTAO: Record<string, string> = { nubank: 'var(--nubank)', mercadopago: 'var(--mp)' }
const SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const grande = (v: number, cls = '') => `<div class="numero ${cls}">${v < 0 ? '−' : ''}${brl(Math.abs(v))}</div>`
const dm = (d: Date) => `${d.getDate()} de ${MESES[d.getMonth()]}`
const bolinha = (cat: string, tam = 30) => `<span class="ico" style="width:${tam}px;height:${tam}px;background:${corDe(cat)};color:${textoSobre(corDe(cat))}">${icone(iconeDe(cat), Math.round(tam * 0.55))}</span>`
const segmento = (nome: string, opcoes: [string, string][], atual: string) =>
  `<div class="segmento" role="tablist">${opcoes.map(([v, l]) => `<button role="tab" data-${nome}="${v}" aria-selected="${v === atual}">${l}</button>`).join('')}</div>`
let diaSel: number | null = null

export function acompanhar(raiz: HTMLElement) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  const meses = mesesDisponiveis()
  if (!meses.length) { raiz.innerHTML = `<section class="faixa"><div class="cartao vazio"><h2>Nada para mostrar ainda</h2><p>Importe os arquivos na aba Alimentar.</p></div></section>`; return }
  if (!ui.mes || !meses.includes(ui.mes)) ui.mes = meses[meses.length - 1]
  const m = ui.mes
  const R = renda(), P = plano(hoje, 1), mesP = MESES[P.mes.getMonth()]
  const abertas = P.cartoes.filter((x) => x.aberta)
  const pl = planejadoRestante(abertas.reduce((s, x) => s + x.previsto, 0), abertas.reduce((s, x) => s + (x.como === 'aberta' ? x.v : x.previsto), 0))
  const somar = !!E.somarPlanejado && pl.restante > 0
  const comprometido = P.total + (somar ? pl.restante : 0), sobra = R.v - comprometido
  const segs: Seg[] = [{ rotulo: 'Fixas pela conta', v: P.fixoConta, cor: 'var(--fixo)' },
    ...P.cartoes.map((x) => ({ rotulo: `${x.c.name}${x.como === 'fechada' ? ', fechada' : x.como === 'aberta' ? ', aberta' : ', previsto'}`, v: x.v, cor: COR_CARTAO[x.c.id] || 'var(--suave)', tracejado: x.como === 'prevista' })),
    ...(somar ? [{ rotulo: 'Planejado a gastar', v: pl.restante, cor: 'var(--variavel)', tracejado: true }] : []),
    sobra >= 0 ? { rotulo: 'Sobra', v: sobra, cor: 'var(--pos)' } : { rotulo: 'Falta', v: -sobra, cor: 'var(--neg)' }]

  const fv = fixoVariavel(m)
  const ant = meses.includes(mesAnterior(m)) ? mesAnterior(m) : null
  const todas = porCategoria(m)
  const cats: Grupo[] = todas.map((g) => ({ ...g, v: ui.filtroFV === 'fixo' ? g.fixo : ui.filtroFV === 'variavel' ? g.v - g.fixo : g.v })).filter((g) => g.v >= 1).sort((a, b) => b.v - a.v)
  const totCats = cats.reduce((s, c) => s + c.v, 0)
  if (ui.categoria && !cats.some((c) => c.cat === ui.categoria)) ui.categoria = null
  const aberta = ui.categoria ? cats.find((c) => c.cat === ui.categoria) : null
  const tetos = E.categorias.filter((c) => c.teto && c.nome !== NAO)
  const tetoTotal = tetos.reduce((s, c) => s + (c.teto || 0), 0)
  const atual = m === iso(hoje).slice(0, 7)
  const dias = diaADia(m)
  const parc = parcelados().filter((p) => !ui.cartaoParc || p.cartaoId === ui.cartaoParc)

  raiz.innerHTML = `
  <section class="faixa">
    <div class="cartao heroi">
      <div class="kpis"><div><span class="rotulo">Sobra em ${mesP}</span>${grande(sobra, sobra >= 0 ? 'pos' : 'neg')}<span class="sub">de ${brl(R.v)} de renda</span></div>
        <div><span class="rotulo">Comprometido em ${mesP}</span>${grande(comprometido)}<span class="sub">${somar ? 'fixas, cartões e o planejado' : 'fixas mais o que já está nos cartões'}</span></div></div>
      ${barraComposicao(segs, Math.max(R.v, comprometido))}
      <label class="chave"><span><b>Somar o planejado</b><small>${pl.tetoVar ? `${brl(pl.restante)} de variável planejado ainda por gastar` : 'Defina tetos na aba Alimentar'}</small></span><input type="checkbox" role="switch" id="somar" ${E.somarPlanejado ? 'checked' : ''} ${pl.tetoVar ? '' : 'disabled'}></label>
      <div class="campos">${abertas.map((x) => `<label class="campo"><span>Fatura ${esc(x.c.name)} aberta, vence ${dm(x.vence)}</span>
        <div class="dinheiro"><b>R$</b><input data-parcial="${x.c.id}" inputmode="decimal" value="${x.como === 'aberta' ? x.v.toLocaleString('pt-BR') : ''}" placeholder="previsto ${Math.round(x.previsto).toLocaleString('pt-BR')}"></div><small class="sub">Previsto vem das parcelas e fixas do cartão. Digite o valor parcial do app do banco.</small></label>`).join('')}</div>
    </div>
  </section>

  <section class="faixa">
    <div class="cabeca"><h2>Mês</h2>${seletorDeMes(meses, m)}</div>
    <div class="grade dois">
      <div class="cartao"><span class="rotulo">Fixo contra variável</span>
        <div class="kpis tres"><div><span class="sub">Fixo</span><div class="numero medio">${brl(fv.fixo)}</div></div><div><span class="sub">Variável</span><div class="numero medio">${brl(fv.variavel)}</div></div><div><span class="sub">Total</span><div class="numero medio">${brl(fv.total)}</div></div></div>
        ${barraComposicao([{ rotulo: `Fixo ${Math.round((fv.fixo / (fv.total || 1)) * 100)}%`, v: fv.fixo, cor: 'var(--fixo)' }, { rotulo: `Variável ${Math.round((fv.variavel / (fv.total || 1)) * 100)}%`, v: fv.variavel, cor: 'var(--variavel)' }])}
        ${ant ? comparar(fv, fixoVariavel(ant), nomeMes(ant)) : ''}
      </div>
      <div class="cartao"><div class="cabeca-cartao"><span class="rotulo">Ritmo</span>${segmento('ritmo', [['dia', 'Dia a dia'], ['acumulado', 'Acumulado']], ui.ritmo)}</div>
        <div class="fig" id="ritmo"></div>
        <div class="detalhe-dia">${ui.ritmo === 'dia' ? detalheDia(m, dias, atual ? hoje.getDate() : undefined) : `<span class="sub">Linha cheia é ${nomeMes(m)}, tracejada é ${ant ? nomeMes(ant) : 'o mês anterior'}, reta é o teto somado.</span>`}</div>
      </div>
    </div>
  </section>

  <section class="faixa">
    <div class="grade dois">
      <div class="cartao"><div class="cabeca-cartao"><span class="rotulo">Categorias</span>${segmento('fv', [['tudo', 'Tudo'], ['fixo', 'Fixo'], ['variavel', 'Variável']], ui.filtroFV)}</div>
        <div class="fig mapa" id="mapa"></div>
        <div class="legenda-cats">${cats.map((c) => `<button class="leg${ui.categoria && ui.categoria !== c.cat ? ' apagado' : ''}" data-leg="${esc(c.cat)}" aria-pressed="${ui.categoria === c.cat}">${bolinha(c.cat, 26)}<span>${esc(c.cat)}</span><b>${brl(c.v)}</b><small>${Math.round((c.v / (totCats || 1)) * 100)}%</small></button>`).join('') || '<p class="sub">Nada neste filtro.</p>'}</div>
        ${aberta ? `<div class="lista-cat"><div class="cabeca-cartao"><h3>${esc(aberta.cat)}, ${brl(aberta.v)}</h3><button class="link" data-fechar>Fechar</button></div>${aberta.itens.filter((p) => ui.filtroFV === 'tudo' || (ui.filtroFV === 'fixo') === p.fixa).sort((a, b) => (a.tx.date < b.tx.date ? 1 : -1)).map((p) => `<div class="linha-tx"><span class="data">${p.tx.date.slice(8, 10)}/${p.tx.date.slice(5, 7)}</span><span>${esc(p.nome)}${p.fixa ? '<i class="etq">fixa</i>' : ''}${p.parte ? '<i class="etq">parte</i>' : ''}${E.ajustes[p.tx.id]?.nota ? `<small>${esc(E.ajustes[p.tx.id].nota)}</small>` : ''}</span><span class="v">${brl2(p.v)}</span></div>`).join('')}</div>` : ''}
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
    <h2>Mês a mês</h2><p class="sub">Até doze meses de cada categoria. O ponto com contorno marca o pico.</p>
    <div class="cartao"><div class="sparks">${sparks(meses, m)}</div></div>
  </section>`

  const ateDia = atual ? hoje.getDate() : undefined
  const fig = raiz.querySelector<HTMLElement>('#ritmo')!
  if (ui.ritmo === 'dia') barrasDiarias(fig, dias, ateDia, diaSel)
  else linhaAcumulada(fig, acumulado(m), ant ? acumulado(ant) : null, tetoTotal || null, curto(m), ant ? curto(ant) : '', ateDia)
  mapaDeAreas(raiz.querySelector('#mapa')!, cats.map((c) => ({ id: c.cat, rotulo: c.cat, v: c.v, cor: corDe(c.cat), icone: iconeDe(c.cat), texto: textoSobre(corDe(c.cat)) })), ui.categoria)

  const redesenha = () => acompanhar(raiz)
  const escolher = (c: string) => { ui.categoria = ui.categoria === c ? null : c; redesenha() }
  /* Os gráficos são redesenhados quando mudam de tamanho, então o toque é ouvido na caixa */
  const mapa = raiz.querySelector<HTMLElement>('#mapa')!
  mapa.onclick = (e) => { const b = (e.target as Element).closest<SVGElement>('[data-bloco]'); if (b) escolher(b.dataset.bloco!) }
  mapa.onkeydown = (e) => { const b = (e.target as Element).closest<SVGElement>('[data-bloco]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); escolher(b.dataset.bloco!) } }
  fig.onclick = (e) => { const d = (e.target as Element).closest<SVGElement>('[data-dia]'); if (!d) return; const i = +d.dataset.dia!; diaSel = diaSel === i ? null : i; redesenha() }
  raiz.querySelectorAll<HTMLButtonElement>('[data-leg]').forEach((b) => (b.onclick = () => escolher(b.dataset.leg!)))
  raiz.querySelector<HTMLElement>('[data-fechar]')?.addEventListener('click', () => { ui.categoria = null; redesenha() })
  raiz.querySelectorAll<HTMLButtonElement>('[data-ritmo]').forEach((b) => (b.onclick = () => { ui.ritmo = b.dataset.ritmo as typeof ui.ritmo; redesenha() }))
  raiz.querySelectorAll<HTMLButtonElement>('[data-fv]').forEach((b) => (b.onclick = () => { ui.filtroFV = b.dataset.fv as typeof ui.filtroFV; redesenha() }))
  raiz.querySelectorAll<HTMLButtonElement>('[data-parc]').forEach((b) => (b.onclick = () => { ui.cartaoParc = b.dataset.parc!; redesenha() }))
  ligarSeletor(raiz, meses, (k) => { ui.mes = k; ui.categoria = null; diaSel = null; redesenha() })
  raiz.querySelector<HTMLInputElement>('#somar')!.onchange = (e) => { E.somarPlanejado = (e.target as HTMLInputElement).checked; salvar() }
  raiz.querySelectorAll<HTMLInputElement>('[data-parcial]').forEach((el) => (el.onchange = () => {
    const c = E.cartoes.find((x) => x.id === el.dataset.parcial)!; const v = el.value.trim()
    if (!v) delete E.parcial[c.id]; else E.parcial[c.id] = { v: num(v), due: iso(ciclo(c, hoje).vence) }
    salvar()
  }))
}

function detalheDia(m: string, dias: { fixo: number; variavel: number }[], ate?: number) {
  const tot = dias.map((d) => d.fixo + d.variavel), usados = tot.slice(0, ate ?? tot.length)
  const media = usados.reduce((a, b) => a + b, 0) / (usados.length || 1)
  const i = diaSel ?? tot.indexOf(Math.max(...tot))
  const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, i + 1)
  return `<div class="dia-info"><span><b>${diaSel == null ? 'Maior dia, ' + SEM[d.getDay()] : SEM[d.getDay()][0].toUpperCase() + SEM[d.getDay()].slice(1)}, ${d.getDate()}</b><small>${dias[i].fixo ? `fixo ${brl(dias[i].fixo)}, ` : ''}variável ${brl(dias[i].variavel)}</small></span><b class="v">${brl(tot[i])}</b></div>
    <div class="legenda"><span><b style="background:var(--fixo)"></b>Fixo</span><span><b style="background:var(--variavel)"></b>Variável</span><span><b class="tracinho"></b>Média ${brl(media)} por dia</span><span>Toque numa barra para ver o dia</span></div>`
}

function comparar(a: { fixo: number; variavel: number; total: number }, b: { fixo: number; variavel: number; total: number }, nome: string) {
  const d = (x: number, y: number) => { const v = x - y; return `<b class="${v > 0 ? 'neg' : 'pos'}">${v > 0 ? '+' : '−'}${brl(Math.abs(v))}</b>` }
  return `<div class="compara"><span>Contra ${nome}</span><span>Fixo ${d(a.fixo, b.fixo)}</span><span>Variável ${d(a.variavel, b.variavel)}</span><span>Total ${d(a.total, b.total)}</span></div>`
}

function parcelamentos(lista: ReturnType<typeof parcelados>) {
  if (!lista.length) return '<p class="sub">Nenhuma compra parcelada em aberto.</p>'
  const porMes = parcelasPorMes(lista), max = Math.max(...porMes.map((x) => x.v), 1)
  const mensal = lista.reduce((s, p) => s + p.valor, 0), restante = lista.reduce((s, p) => s + p.restante, 0)
  const fim = lista.reduce((a, p) => (p.termina > a ? p.termina : a), '')
  return `<div class="kpis tres"><div><span class="sub">Compras</span><div class="numero medio">${lista.length}</div></div><div><span class="sub">Por mês agora</span><div class="numero medio">${brl(mensal)}</div></div><div><span class="sub">Ainda a pagar</span><div class="numero medio">${brl(restante)}</div></div></div>
    <div class="colunas" role="img" aria-label="Parcelas nos próximos meses">${porMes.map((x) => `<div><span class="col-v">${x.v ? (x.v / 1000).toFixed(1).replace('.', ',') + 'k' : ''}</span><i style="height:${(x.v / max) * 100}%"></i><small>${curto(x.mes)}</small></div>`).join('')}</div>
    <p class="sub">As parcelas de hoje terminam em ${curto(fim)} de ${fim.slice(0, 4)}.</p>
    <div class="parcelas">${lista.map((p) => `<div class="parcela">${bolinha(p.cat, 30)}<span><b>${esc(p.nome)}</b><small>${esc(p.cartao)}, parcela ${p.parcela} de ${p.de}, até ${curto(p.termina)} ${p.termina.slice(2, 4)}</small></span><span class="v"><b>${brl2(p.valor)}</b><small>faltam ${brl(p.restante)}</small></span></div>`).join('')}</div>`
}

function sparks(meses: string[], m: string) {
  const idx = meses.indexOf(m), janela = meses.slice(Math.max(0, idx - 11), idx + 1)
  const por = janela.map((k) => porCategoria(k))
  const cats = E.categorias.filter((c) => por.some((p) => p.some((g) => g.cat === c.nome)))
  const linhas = cats.map((c) => { const vals = por.map((p) => p.find((g) => g.cat === c.nome)?.v || 0); const pico = vals.indexOf(Math.max(...vals)); return { c, vals, pico, atual: vals[vals.length - 1] } }).sort((a, b) => b.atual - a.atual)
  const per = janela.length > 1 ? `${curto(janela[0])} ${janela[0].slice(2, 4)} a ${curto(janela[janela.length - 1])} ${janela[janela.length - 1].slice(2, 4)}` : ''
  return `<div class="spark cab"><span></span><span>Categoria</span><span>${per}</span></div>` + linhas.map((l) => `<div class="spark">${bolinha(l.c.nome, 30)}<span><b>${esc(l.c.nome)}</b><small><em>Pico ${brl(l.vals[l.pico])}</em> ${l.pico === l.vals.length - 1 ? 'neste mês' : `em ${curto(janela[l.pico])} ${janela[l.pico].slice(2, 4)}`}</small><small>${curto(m)} ${brl(l.atual)}</small></span>${minilinha(l.vals, l.c.cor, 120, 40, l.pico)}</div>`).join('')
}
