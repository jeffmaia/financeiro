/* Linguagem única dos gráficos. Toda regra visual mora aqui, para os gráficos falarem a mesma língua.
   Traço de 2,5px, cantos de 6px, 3px de respiro entre segmentos, um só marcador (círculo de raio 4,5
   com contorno da cor do fundo), referência tracejada em cinza e números em Inter Tight tabular. */
import { iconeSvg } from './icones'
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
function squarify<T extends Bloco>(itens: T[], x: number, y: number, w: number, h: number) {
  const out: (T & { x: number; y: number; w: number; h: number })[] = []
  let resto = itens.slice()
  const soma = (a: T[]) => a.reduce((s, i) => s + i.v, 0)
  let area = w * h, total = soma(resto)
  const pior = (linha: T[], lado: number) => { const s = soma(linha) * area / total; let m = 0; for (const i of linha) { const a = i.v * area / total; m = Math.max(m, (lado * lado * a) / (s * s), (s * s) / (lado * lado * a)) } return m }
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
export function mapaDeAreas(el: HTMLElement, itens: (Bloco & { icone?: string; texto: string })[], ativo: string | null) {
  figura(el, (W, H) => squarify(itens.filter((i) => i.v > 0), 0, 0, W, H).map((b) => {
    const r = G.respiro / 2, w = Math.max(0, b.w - G.respiro), h = Math.max(0, b.h - G.respiro)
    const it = b
    const larg = (t: string, px: number) => t.length * px * 0.56 + 20
    const val = brl(b.v)
    const cabeIco = w >= 34 && h >= 34
    const cabeNome = w >= larg(b.rotulo, 13) && h >= 58, cabeVal = w >= larg(val, 13) && h >= (cabeNome ? 76 : 58)
    const x0 = b.x + r + 10, y0 = b.y + r + 10
    return `<g class="bloco${ativo && ativo !== b.id ? ' apagado' : ''}" data-bloco="${esc(b.id)}" tabindex="0" role="button" aria-label="${esc(b.rotulo + ' ' + val)}">
      <rect x="${b.x + r}" y="${b.y + r}" width="${w}" height="${h}" rx="${G.raio + 4}" fill="${b.cor}"/>
      ${cabeIco ? iconeSvg(it.icone, x0 - 1, y0 - 1, 16, it.texto) : ''}
      ${cabeNome ? `<text x="${x0}" y="${y0 + 34}" class="rot-bloco" style="fill:${it.texto}">${esc(b.rotulo)}</text>` : ''}
      ${cabeVal ? `<text x="${x0}" y="${y0 + (cabeNome ? 52 : 34)}" class="val-bloco" style="fill:${it.texto}">${val}</text>` : ''}</g>`
  }).join(''))
}

/* Barras do dia a dia, empilhando fixo e variável, com a média do mês tracejada */
export function barrasDiarias(el: HTMLElement, dias: { fixo: number; variavel: number }[], ateDia: number | undefined, sel: number | null) {
  figura(el, (W, H) => {
    const base = 24, topo = 22, n = dias.length, bw = W / n, gap = Math.max(1.5, bw * 0.22)
    /* Um dia muito acima dos outros, como o do aluguel, achataria o resto. A escala para um pouco acima
       do segundo maior dia e a barra que passa ganha um corte e o valor escrito em cima */
    const tot = dias.map((d) => d.fixo + d.variavel), ord = [...tot].sort((a, b) => b - a)
    const corta = ord[0] > ord[1] * 1.8 && ord[1] > 0, max = corta ? ord[1] * 1.3 : Math.max(ord[0], 1)
    const usados = tot.slice(0, ateDia ?? n), media = usados.reduce((a, b) => a + b, 0) / (usados.length || 1)
    const Y = (v: number) => (Math.min(v, max) / max) * (H - topo - base)
    let o = `<line x1="0" x2="${W}" y1="${H - base}" y2="${H - base}" class="eixo"/>`
    dias.forEach((d, i) => {
      const x = i * bw + gap / 2, w = bw - gap, hv = Y(d.variavel), hf = Y(d.fixo), rr = Math.min(4, w / 2)
      const apagado = sel != null && sel !== i ? ' apagado' : ''
      o += `<g class="dia${apagado}" data-dia="${i}"><rect x="${i * bw}" y="${topo}" width="${bw}" height="${H - base - topo}" fill="transparent"/>`
      if (hv > 0) o += `<rect x="${x}" y="${H - base - hf - hv}" width="${w}" height="${Math.max(2, hv - (hf ? 1.5 : 0))}" rx="${rr}" fill="var(--variavel)"/>`
      if (hf > 0) o += `<rect x="${x}" y="${H - base - hf}" width="${w}" height="${Math.max(2, hf)}" rx="${rr}" fill="var(--fixo)"/>`
      if (corta && tot[i] > max) {
        const yc = H - base - Y(max) + 10
        o += `<rect x="${x - 1}" y="${yc}" width="${w + 2}" height="3" fill="var(--fundo-cartao)" transform="rotate(-12 ${x + w / 2} ${yc + 1.5})"/>`
        o += texto(Math.min(W - 2, Math.max(2, x + w / 2)), topo - 7, brl(tot[i]), { a: x < 30 ? 'start' : x > W - 30 ? 'end' : 'middle', cls: 'forte' })
      }
      if (!hv && !hf && (ateDia == null || i < ateDia)) o += `<rect x="${x}" y="${H - base - 2}" width="${w}" height="2" rx="1" fill="var(--linha)"/>`
      o += `</g>`
    })
    o += `<line x1="0" x2="${W}" y1="${H - base - Y(media)}" y2="${H - base - Y(media)}" class="ref" stroke-dasharray="${G.tracejado}"/>`
    for (const d of [1, 10, 20, n]) o += texto(Math.min(W - 4, Math.max(4, (d - 0.5) * bw)), H - 6, String(d), { a: d === 1 ? 'start' : d === n ? 'end' : 'middle', cls: 'suave' })
    return o
  })
}

/* Linha acumulada do mês (E1). Série principal com área, mês anterior em cinza e o planejado tracejado */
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
    if (teto) { o += `<line x1="${esq}" x2="${W - dir}" y1="${Y(teto)}" y2="${Y(teto)}" class="ref" stroke-dasharray="${G.tracejado}"/>`; rot.push({ y: Y(teto), t: 'planejado', cls: 'suave' }) }
    if (anterior) { const u = anterior.length - 1; o += `<path d="${caminho(anterior)}" class="serie-ref"/>` + marcador(X(u), Y(anterior[u]), 'var(--suave)'); rot.push({ y: Y(anterior[u]), t: `${rotAnterior} ${brl(anterior[u])}`, cls: 'suave' }) }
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
export function minilinha(valores: number[], cor: string, W = 132, H = 40, pico = valores.indexOf(Math.max(...valores))) {
  const max = Math.max(...valores, 1), min = 0
  const X = (i: number) => 7 + (i / Math.max(1, valores.length - 1)) * (W - 14), Y = (v: number) => H - 7 - ((v - min) / (max - min || 1)) * (H - 14)
  const u = valores.length - 1
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><line x1="0" x2="${W}" y1="${H - 7}" y2="${H - 7}" class="eixo"/><polyline points="${valores.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="${cor}" stroke-width="${G.traco}" stroke-linejoin="round" stroke-linecap="round"/>${pico !== u ? `<circle cx="${X(u)}" cy="${Y(valores[u])}" r="2.5" fill="${cor}"/>` : ''}${marcador(X(pico), Y(valores[pico]), cor)}</svg>`
}
