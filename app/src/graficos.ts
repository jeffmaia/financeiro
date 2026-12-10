/* Linguagem única dos gráficos. Toda regra visual mora aqui, para os gráficos falarem a mesma língua.
   Traço de 2,5px, cantos de 6px, 3px de respiro entre segmentos, um só marcador (círculo de raio 4,5
   com contorno da cor do fundo), referência tracejada em cinza e números em Inter Tight tabular. */
export const G = { traco: 2.5, raio: 6, respiro: 3, marcador: 4.5, tracejado: '4 4' }

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const brl2 = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export const marcador = (x: number, y: number, cor: string) =>
  `<circle cx="${x}" cy="${y}" r="${G.marcador}" fill="${cor}" stroke="var(--fundo-cartao)" stroke-width="2"/>`
export const texto = (x: number, y: number, t: string, o: { a?: 'start' | 'middle' | 'end'; cls?: string; cor?: string } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${o.a || 'start'}" class="${o.cls || ''}"${o.cor ? ` style="fill:${o.cor}"` : ''}>${esc(t)}</text>`

/* Desenha num svg do tamanho real da caixa e redesenha quando ela muda */
const observadores = new WeakMap<Element, ResizeObserver>()
export function figura(el: HTMLElement, desenhar: (W: number, H: number) => string) {
  let svg = el.querySelector(':scope > svg') as SVGSVGElement | null
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); el.appendChild(svg) }
  const s = svg
  const pintar = () => { const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return; s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.innerHTML = desenhar(W, H) }
  observadores.get(el)?.disconnect()
  const ro = new ResizeObserver(pintar); ro.observe(el); observadores.set(el, ro)
  pintar()
}

/* Barra de composição, usada no topo (A1) e em fixo contra variável (B1) */
export type Seg = { rotulo: string; v: number; cor: string; tracejado?: boolean }
export function barraComposicao(segs: Seg[], base?: number) {
  const tot = base || segs.reduce((s, x) => s + Math.max(0, x.v), 0) || 1
  return `<div class="composicao" role="img" aria-label="${esc(segs.map((s) => s.rotulo + ' ' + brl(s.v)).join(', '))}">${segs.filter((s) => s.v > 0).map((s) => `<i style="flex-grow:${s.v / tot};background:${s.cor}"${s.tracejado ? ' class="prevista"' : ''}></i>`).join('')}</div>
  <div class="legenda">${segs.map((s) => `<span><b style="background:${s.cor}"></b>${esc(s.rotulo)} <em>${brl(s.v)}</em></span>`).join('')}</div>`
}

/* Mapa de áreas (C3), com divisão quadrada para os blocos não ficarem finos */
export type Bloco = { id: string; rotulo: string; v: number; cor: string }
function squarify(itens: Bloco[], x: number, y: number, w: number, h: number) {
  const out: (Bloco & { x: number; y: number; w: number; h: number })[] = []
  let resto = itens.slice()
  const soma = (a: Bloco[]) => a.reduce((s, i) => s + i.v, 0)
  let area = w * h, total = soma(resto)
  const pior = (linha: Bloco[], lado: number) => { const s = soma(linha) * area / total; let m = 0; for (const i of linha) { const a = i.v * area / total; m = Math.max(m, (lado * lado * a) / (s * s), (s * s) / (lado * lado * a)) } return m }
  while (resto.length) {
    const lado = Math.min(w, h); const linha = [resto[0]]; let i = 1
    while (i < resto.length && pior([...linha, resto[i]], lado) <= pior(linha, lado)) { linha.push(resto[i]); i++ }
    const s = soma(linha) * area / total
    if (w >= h) { const lw = s / h; let yy = y; for (const it of linha) { const hh = (it.v * area / total) / lw; out.push({ ...it, x, y: yy, w: lw, h: hh }); yy += hh } x += lw; w -= lw }
    else { const lh = s / w; let xx = x; for (const it of linha) { const ww = (it.v * area / total) / lh; out.push({ ...it, x: xx, y, w: ww, h: lh }); xx += ww } y += lh; h -= lh }
    resto = resto.slice(i); total = soma(resto); area = w * h
  }
  return out
}
export function mapaDeAreas(el: HTMLElement, itens: Bloco[], ativo: string | null) {
  figura(el, (W, H) => squarify(itens.filter((i) => i.v > 0), 0, 0, W, H).map((b) => {
    const r = G.respiro / 2, w = Math.max(0, b.w - G.respiro), h = Math.max(0, b.h - G.respiro)
    const largura = b.rotulo.length * 7.6 + 20, cabeNome = w > largura && h > 26, cabe = cabeNome && h > 46 && w > 84
    return `<g class="bloco${ativo && ativo !== b.id ? ' apagado' : ''}" data-bloco="${esc(b.id)}" tabindex="0" role="button" aria-label="${esc(b.rotulo + ' ' + brl(b.v))}">
      <rect x="${b.x + r}" y="${b.y + r}" width="${w}" height="${h}" rx="${G.raio}" fill="${b.cor}"/>
      ${cabeNome ? `<text x="${b.x + r + 10}" y="${b.y + r + 20}" class="rot-bloco">${esc(b.rotulo)}</text>` : ''}
      ${cabe ? `<text x="${b.x + r + 10}" y="${b.y + r + 38}" class="val-bloco">${brl(b.v)}</text>` : ''}</g>`
  }).join(''))
}

/* Linha acumulada do mês (E1). Série principal com área, mês anterior e teto como referência */
export function linhaAcumulada(el: HTMLElement, atual: number[], anterior: number[] | null, teto: number | null, rotAtual: string, rotAnterior: string, ateDia?: number) {
  figura(el, (W, H) => {
    const esq = 4, dir = W < 520 ? 92 : 112, topo = 18, base = 28
    const dias = Math.max(atual.length, anterior?.length || 0)
    const cur = ateDia ? atual.slice(0, ateDia) : atual
    const max = Math.max(cur[cur.length - 1] || 0, anterior?.[anterior.length - 1] || 0, teto || 0) * 1.06 || 1
    const X = (i: number) => esq + (i / (dias - 1)) * (W - esq - dir), Y = (v: number) => H - base - (v / max) * (H - topo - base)
    const caminho = (a: number[]) => a.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join('')
    let o = `<line x1="${esq}" x2="${W - dir}" y1="${Y(0)}" y2="${Y(0)}" class="eixo"/>`
    for (const d of [1, 10, 20, dias]) o += texto(X(d - 1), H - 6, `dia ${d}`, { a: d === 1 ? 'start' : d === dias ? 'end' : 'middle', cls: 'suave' })
    /* Rótulos à direita, afastados uns dos outros para nunca se sobreporem */
    const rot: { y: number; t: string; cls: string }[] = []
    if (teto) { o += `<line x1="${esq}" x2="${W - dir}" y1="${Y(teto)}" y2="${Y(teto)}" class="ref" stroke-dasharray="${G.tracejado}"/>`; rot.push({ y: Y(teto), t: `teto ${brl(teto)}`, cls: 'suave' }) }
    if (anterior) { const u = anterior.length - 1; o += `<path d="${caminho(anterior)}" class="serie-ref" stroke-dasharray="${G.tracejado}"/>` + marcador(X(u), Y(anterior[u]), 'var(--suave)'); rot.push({ y: Y(anterior[u]), t: `${rotAnterior} ${brl(anterior[u])}`, cls: 'suave' }) }
    const ult = cur.length - 1
    o += `<path d="${caminho(cur)}L${X(ult)},${Y(0)}L${X(0)},${Y(0)}Z" class="area"/><path d="${caminho(cur)}" class="serie"/>` + marcador(X(ult), Y(cur[ult]), 'var(--destaque)')
    if (!ateDia) rot.push({ y: Y(cur[ult]), t: `${rotAtual} ${brl(cur[ult])}`, cls: 'forte' })
    else o += texto(X(ult) + 10, Y(cur[ult]) - 10, `${rotAtual} ${brl(cur[ult])}`, { cls: 'forte' })
    rot.sort((a, b) => a.y - b.y)
    for (let i = 1; i < rot.length; i++) if (rot[i].y - rot[i - 1].y < 17) rot[i].y = rot[i - 1].y + 17
    for (const r of rot) o += texto(W - dir + 10, r.y + 4, r.t.length * 7 > dir ? r.t.split(' ')[0] : r.t, { cls: r.cls })
    return o
  })
}

/* Linha pequena por categoria (G2). Mesmo traço e mesmo marcador da linha acumulada */
export function minilinha(valores: number[], cor: string, W = 132, H = 36) {
  const max = Math.max(...valores, 1), min = Math.min(...valores, 0)
  const X = (i: number) => 7 + (i / Math.max(1, valores.length - 1)) * (W - 14), Y = (v: number) => H - 7 - ((v - min) / (max - min || 1)) * (H - 14)
  const u = valores.length - 1
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><polyline points="${valores.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="${cor}" stroke-width="${G.traco}" stroke-linejoin="round" stroke-linecap="round"/>${marcador(X(u), Y(valores[u]), cor)}</svg>`
}
