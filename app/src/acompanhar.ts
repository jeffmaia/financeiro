/* Aba Acompanhar. Só leitura, para abrir todo dia */
import { E, NAO, salvar } from './estado'
import { acumulado, categoria, ciclo, corDe, fixoVariavel, iso, mesAnterior, mesesDisponiveis, MESES, nomeMes, plano, porCategoria, renda } from './calculo'
import { barraComposicao, brl, brl2, esc, linhaAcumulada, mapaDeAreas, minilinha, type Seg } from './graficos'
import { num } from './leitores'
import { pilulasDeMes, ui } from './comum'

const COR_CARTAO: Record<string, string> = { nubank: 'var(--nubank)', mercadopago: 'var(--mp)' }
const grande = (v: number, cls = '') => `<div class="numero ${cls} ${v < 0 ? 'neg' : ''}">${brl(v)}</div>`
const dm = (d: Date) => `${d.getDate()} de ${MESES[d.getMonth()]}`

export function acompanhar(raiz: HTMLElement) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  const meses = mesesDisponiveis()
  if (!meses.length) { raiz.innerHTML = `<section class="faixa"><div class="cartao vazio"><h2>Nada para mostrar ainda</h2><p>Importe os arquivos na aba Alimentar.</p></div></section>`; return }
  if (!ui.mes || !meses.includes(ui.mes)) ui.mes = meses[meses.length - 1]
  const R = renda(), P = plano(hoje, 1), mesP = MESES[P.mes.getMonth()], sobra = R.v - P.total
  const segs: Seg[] = [{ rotulo: 'Fixas pela conta', v: P.fixoConta, cor: 'var(--fixo)' },
    ...P.cartoes.map((x) => ({ rotulo: `${x.c.name}${x.como === 'fechada' ? ', fatura fechada' : x.como === 'aberta' ? ', fatura aberta' : ', previsto'}`, v: x.v, cor: COR_CARTAO[x.c.id] || 'var(--suave)', tracejado: x.como === 'prevista' })),
    sobra >= 0 ? { rotulo: 'Sobra', v: sobra, cor: 'var(--pos)' } : { rotulo: 'Falta', v: -sobra, cor: 'var(--neg)' }]
  const abertas = P.cartoes.filter((x) => x.aberta)
  const m = ui.mes, fv = fixoVariavel(m), cats = porCategoria(m)
  const ant = meses.includes(mesAnterior(m)) ? mesAnterior(m) : null
  const tetos = E.categorias.filter((c) => c.teto && c.nome !== NAO)
  const tetoTotal = tetos.reduce((s, c) => s + (c.teto || 0), 0)
  const aberta = ui.categoria && cats.find((c) => c.cat === ui.categoria)

  raiz.innerHTML = `
  <section class="faixa topo">
    <div class="cartao heroi">
      <div class="kpis"><div><span class="rotulo">Sobra em ${mesP}</span>${grande(sobra, sobra >= 0 ? 'pos' : 'neg')}<span class="sub">de ${brl(R.v)} de renda</span></div>
        <div><span class="rotulo">Comprometido em ${mesP}</span>${grande(P.total)}<span class="sub">fixas mais o que já está nos cartões</span></div></div>
      ${barraComposicao(segs, Math.max(R.v, P.total))}
      <div class="campos">${abertas.map((x) => `<label class="campo"><span>Fatura ${esc(x.c.name)} aberta, fecha ${ciclo(x.c, hoje).fecha.getDate()}/${ciclo(x.c, hoje).fecha.getMonth() + 1} e vence ${dm(x.vence)}</span>
        <div class="dinheiro"><b>R$</b><input id="parcial-${x.c.id}" data-parcial="${x.c.id}" inputmode="decimal" value="${x.como === 'aberta' ? x.v.toLocaleString('pt-BR') : ''}" placeholder="previsto ${Math.round(x.previsto).toLocaleString('pt-BR')}"></div></label>`).join('')}</div>
    </div>
  </section>

  <section class="faixa">
    <div class="cabeca"><h2>Mês de ${nomeMes(m)}</h2>${pilulasDeMes(meses, m)}</div>
    <div class="grade dois">
      <div class="cartao"><span class="rotulo">Fixo contra variável</span>
        <div class="kpis pequenos"><div><span class="sub">Fixo</span><div class="numero medio">${brl(fv.fixo)}</div></div><div><span class="sub">Variável</span><div class="numero medio">${brl(fv.variavel)}</div></div><div><span class="sub">Total</span><div class="numero medio">${brl(fv.total)}</div></div></div>
        ${barraComposicao([{ rotulo: `Fixo ${Math.round((fv.fixo / (fv.total || 1)) * 100)}%`, v: fv.fixo, cor: 'var(--fixo)' }, { rotulo: `Variável ${Math.round((fv.variavel / (fv.total || 1)) * 100)}%`, v: fv.variavel, cor: 'var(--variavel)' }])}
        ${ant ? comparar(fv, fixoVariavel(ant), nomeMes(ant)) : ''}
      </div>
      <div class="cartao"><span class="rotulo">Ritmo do mês contra ${ant ? nomeMes(ant) : 'o anterior'}</span><div class="fig" id="ritmo"></div></div>
    </div>
  </section>

  <section class="faixa">
    <div class="grade dois">
      <div class="cartao coluna"><span class="rotulo">Categorias, toque para ver as transações</span><div class="fig alta" id="mapa"></div>
        <div class="legenda">${cats.map((c) => `<span><b style="background:${corDe(c.cat)}"></b>${esc(c.cat)} <em>${brl(c.v)}</em></span>`).join('')}</div>
        ${aberta ? `<div class="lista-cat"><div class="cabeca"><h3>${esc(aberta.cat)} ${brl(aberta.v)}</h3><button class="link" data-fechar>Fechar</button></div>${aberta.itens.sort((a, b) => (a.tx.date < b.tx.date ? 1 : -1)).map((p) => `<div class="linha-tx"><span class="data">${p.tx.date.slice(8, 10)}/${p.tx.date.slice(5, 7)}</span><span>${esc(p.nome)}${p.fixa ? '<i class="etq">fixa</i>' : ''}${p.parte ? '<i class="etq">parte</i>' : ''}${E.ajustes[p.tx.id]?.nota ? `<small>${esc(E.ajustes[p.tx.id].nota)}</small>` : ''}</span><span class="v">${brl2(p.v)}</span></div>`).join('')}</div>` : ''}
      </div>
      <div class="cartao"><span class="rotulo">Planejado contra realizado</span>
        <div class="metas">${tetos.length ? tetos.map((c) => { const g = cats.find((x) => x.cat === c.nome); const v = g?.v || 0, t = c.teto || 0, dif = v - t
          return `<div class="meta"><div class="meta-topo"><span><b>${esc(c.nome)}</b> <span class="sub">${brl(v)} de ${brl(t)}</span></span><span class="${dif > 0 ? 'neg' : 'pos'}">${dif > 0 ? 'passou ' + brl(dif) : 'faltam ' + brl(-dif)}</span></div><div class="trilho"><i style="width:${Math.min(100, (v / (t || 1)) * 100)}%;background:${dif > 0 ? 'var(--neg)' : 'var(--pos)'}"></i></div></div>` }).join('')
          : '<p class="sub">Defina tetos por categoria na aba Alimentar.</p>'}</div>
        ${tetos.length ? `<p class="sub total-meta">No total ${brl(cats.filter((c) => categoria(c.cat)?.teto).reduce((s, c) => s + c.v, 0))} de ${brl(tetoTotal)} planejados.</p>` : ''}
      </div>
    </div>
  </section>

  <section class="faixa analise">
    <h2>Mês a mês</h2><p class="sub">Os últimos seis meses de cada categoria. O ponto é o mês aberto acima.</p>
    <div class="cartao"><div class="sparks">${sparks(meses, m)}</div></div>
  </section>`

  const ate = m === iso(hoje).slice(0, 7) ? hoje.getDate() : undefined
  linhaAcumulada(raiz.querySelector('#ritmo')!, acumulado(m), ant ? acumulado(ant) : null, tetoTotal || null, nomeMes(m).slice(0, 3), ant ? nomeMes(ant).slice(0, 3) : '', ate)
  mapaDeAreas(raiz.querySelector('#mapa')!, cats.map((c) => ({ id: c.cat, rotulo: c.cat, v: c.v, cor: corDe(c.cat) })), ui.categoria)

  /* O mapa é redesenhado quando muda de tamanho, então o clique é ouvido na caixa e não em cada bloco */
  const mapa = raiz.querySelector<HTMLElement>('#mapa')!
  const abrir = (e: Event) => { const b = (e.target as Element).closest<SVGElement>('[data-bloco]'); if (!b) return; const c = b.dataset.bloco!; ui.categoria = ui.categoria === c ? null : c; acompanhar(raiz); raiz.querySelector('.lista-cat')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
  mapa.onclick = abrir
  mapa.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(e) } }
  raiz.querySelector<HTMLElement>('[data-fechar]')?.addEventListener('click', () => { ui.categoria = null; acompanhar(raiz) })
  raiz.querySelectorAll<HTMLButtonElement>('[data-mes]').forEach((b) => (b.onclick = () => { ui.mes = b.dataset.mes!; ui.categoria = null; acompanhar(raiz) }))
  raiz.querySelectorAll<HTMLInputElement>('[data-parcial]').forEach((el) => (el.onchange = () => {
    const c = E.cartoes.find((x) => x.id === el.dataset.parcial)!; const v = el.value.trim()
    if (!v) delete E.parcial[c.id]; else E.parcial[c.id] = { v: num(v), due: iso(ciclo(c, hoje).vence) }
    salvar()
  }))
}

function comparar(a: { fixo: number; variavel: number; total: number }, b: { fixo: number; variavel: number; total: number }, nome: string) {
  const d = (x: number, y: number) => { const v = x - y; return `<b class="${v > 0 ? 'neg' : 'pos'}">${v > 0 ? 'mais ' : 'menos '}${brl(Math.abs(v))}</b>` }
  return `<div class="compara"><span>Contra ${nome}</span><span>Fixo ${d(a.fixo, b.fixo)}</span><span>Variável ${d(a.variavel, b.variavel)}</span><span>Total ${d(a.total, b.total)}</span></div>`
}

function sparks(meses: string[], m: string) {
  const idx = meses.indexOf(m), janela = meses.slice(Math.max(0, idx - 5), idx + 1)
  const por = janela.map((k) => porCategoria(k))
  const cats = E.categorias.filter((c) => por.some((p) => p.some((g) => g.cat === c.nome)))
  const linhas = cats.map((c) => { const vals = por.map((p) => p.find((g) => g.cat === c.nome)?.v || 0); const pico = vals.indexOf(Math.max(...vals)); return { c, vals, pico, atual: vals[vals.length - 1] } })
    .sort((a, b) => b.atual - a.atual)
  return `<div class="spark cab"><span>Categoria</span><span>${janela.length > 1 ? `${nomeMes(janela[0]).slice(0, 3)} a ${nomeMes(janela[janela.length - 1]).slice(0, 3)}` : ''}</span><span class="v">${nomeMes(m).slice(0, 3)}</span><span class="v">Pico</span></div>` +
    linhas.map((l) => `<div class="spark"><span>${esc(l.c.nome)}</span>${minilinha(l.vals, l.c.cor, innerWidth < 600 ? 96 : 132)}<span class="v">${brl(l.atual)}</span><span class="v sub">${l.pico === l.vals.length - 1 ? 'agora' : nomeMes(janela[l.pico]).slice(0, 3)}</span></div>`).join('')
}
