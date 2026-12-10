/* Uma transação aberta em tela cheia, para escrever observação, dividir em partes e marcar fixa.
   Pensada para o teclado aberto ocupar metade da tela. Cabeçalho curto e fixo no topo, campos logo abaixo */
import { E, NAO, salvar } from './estado'
import { categoriaDe, ehFixa, nomeDe } from './calculo'
import { brl2, esc } from './graficos'
import { iconeAcao } from './icones'
import { chave, num } from './leitores'
import { abrirFolha, abrirSobre, folhaAberta, registrarTransacao, salvarQuieto, seletorIcone } from './folha'
import type { Ajuste, Tx } from './tipos'

const SEM = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const valor = (v: number) => (v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '')

function guardar(id: string, a: Ajuste) {
  if (a.partes && !a.partes.length) { delete a.partes; delete a.resto }
  if (a.nota || a.partes) E.ajustes[id] = a; else delete E.ajustes[id]
}

/* Abre sozinha ou por cima de uma folha que já está aberta, como a da categoria ou a do dia */
export function abrirTransacao(t: Tx, focar?: 'nota' | 'parte') {
  let foco = focar
  ;(folhaAberta() ? abrirSobre : abrirFolha)(nomeDe(t), (corpo) => {
    const cat = categoriaDe(t), aj = E.ajustes[t.id] || {}, partes = aj.partes || []
    const fixa = ehFixa(t, cat), pelaCat = !!E.categorias.find((c) => c.nome === cat)?.fixa
    const resto = t.amount - partes.reduce((s, p) => s + (p.v || 0), 0), rc = aj.resto?.cat || cat
    const d = new Date(+t.date.slice(0, 4), +t.date.slice(5, 7) - 1, +t.date.slice(8, 10))
    const podeFixa = cat !== NAO && !t.pof
    corpo.innerHTML = `
      <div class="folha-fixo tx-cab">
        ${seletorIcone(cat, 'data-t-cat', `Categoria de ${nomeDe(t)}`, 40)}
        <span class="nome"><b>${esc(nomeDe(t))}</b><small>${SEM[d.getDay()]} ${t.date.slice(8, 10)}/${t.date.slice(5, 7)}, ${esc(t.fonteNome)}${t.pof ? `, parcela ${t.pn} de ${t.pof}` : ''}</small><small>${esc(cat)}</small></span>
        <span class="v">${brl2(t.amount)}</span>
      </div>
      ${podeFixa ? `<div class="tx-fv"><div class="segmento" role="radiogroup" aria-label="Fixa ou variável">
          <button role="radio" data-t-fixa="0" aria-selected="${!fixa}" aria-checked="${!fixa}" ${pelaCat ? 'disabled' : ''}>Variável</button>
          <button role="radio" data-t-fixa="1" aria-selected="${fixa}" aria-checked="${fixa}" ${pelaCat ? 'disabled' : ''}>Fixa</button></div>
        <small class="sub">${pelaCat ? `A categoria ${esc(cat)} inteira é fixa` : 'Vale para este estabelecimento nos próximos meses'}</small></div>` : ''}
      <label class="campo tx-nota"><span class="rotulo">Observação</span>
        <textarea id="t-nota" rows="2" enterkeyhint="done" placeholder="Ex. presente de aniversário">${esc(aj.nota || '')}</textarea></label>
      <div class="tx-partes">
        <div class="cabeca-partes"><span class="rotulo">Dividir</span>${partes.length ? `<small class="sub" id="t-soma">${resto < -0.004 ? '<span class="neg">As partes passam do valor</span>' : `${partes.length + 1} partes`}</small>` : ''}</div>
        ${partes.length ? `<div class="subs folha-subs">${partes.map((p, i) => `<div class="sub-tx">
            ${seletorIcone(p.cat, `data-t-pc="${i}"`, 'Categoria da parte', 30)}
            <input class="sub-nome" data-t-pn="${i}" value="${esc(p.nome)}" placeholder="O que foi" aria-label="O que foi" enterkeyhint="next">
            <div class="dinheiro pequeno"><b>R$</b><input data-t-pv="${i}" inputmode="decimal" value="${valor(p.v)}" placeholder="0,00" aria-label="Valor da parte" enterkeyhint="done"></div>
            <button class="x" data-t-px="${i}" aria-label="Juntar de volta">×</button></div>`).join('')}
          <div class="sub-tx resto">
            ${seletorIcone(rc, 'data-t-rc', 'Categoria do restante', 30)}
            <input class="sub-nome" data-t-rn value="${esc(aj.resto?.nome || '')}" placeholder="Restante" aria-label="Nome do restante">
            <div class="dinheiro pequeno"><b>R$</b><input data-t-rv inputmode="decimal" value="${valor(resto)}" aria-label="Valor do restante" enterkeyhint="done"></div>
            <span class="x-vazio" aria-hidden="true"></span></div></div>`
          : '<p class="sub">Separe a compra em partes com categorias diferentes. O que não entrar em nenhuma parte fica como restante, na categoria da compra.</p>'}
        <button class="botao secundario largo" id="t-mais">${iconeAcao('dividir')} ${partes.length ? 'Mais uma parte' : 'Dividir em partes'}</button>
      </div>`

    const $ = <T extends HTMLElement = HTMLElement>(s: string) => corpo.querySelector<T>(s)
    const $$ = <T extends HTMLElement = HTMLElement>(s: string) => Array.from(corpo.querySelectorAll<T>(s))
    const atual = () => ({ ...(E.ajustes[t.id] || {}) }) as Ajuste

    /* Categoria da compra inteira vira regra do estabelecimento, como na lista */
    $<HTMLSelectElement>('[data-t-cat]')!.onchange = (e) => { const k = chave(t.merchant); E.regras[k] = { ...(E.regras[k] || { nome: t.merchant }), cat: (e.target as HTMLSelectElement).value, src: 'voce' }; salvar() }
    $$<HTMLButtonElement>('[data-t-fixa]').forEach((b) => (b.onclick = () => {
      const k = chave(t.merchant), r = E.regras[k] || { cat, src: 'auto' as const, nome: t.merchant }
      E.regras[k] = { ...r, fixa: b.dataset.tFixa === '1' }; salvar()
    }))

    /* Observação guarda a cada tecla, sem redesenhar a folha */
    const nota = $<HTMLTextAreaElement>('#t-nota')!
    const crescer = () => { nota.style.height = 'auto'; nota.style.height = `${Math.min(nota.scrollHeight + 2, 160)}px` }
    crescer()
    nota.oninput = () => { crescer(); const a = atual(), n = nota.value.trim(); if (n) a.nota = n; else delete a.nota; guardar(t.id, a); salvarQuieto() }
    nota.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); nota.blur() } }

    /* Partes. Texto e valor guardam sem redesenhar; só o restante e a soma são atualizados no lugar */
    const atualizarResto = () => {
      const a = E.ajustes[t.id]; if (!a?.partes) return
      const r = t.amount - a.partes.reduce((s, p) => s + (p.v || 0), 0), rv = $<HTMLInputElement>('[data-t-rv]')
      if (rv && document.activeElement !== rv) rv.value = valor(r)
      const soma = $('#t-soma'); if (soma) soma.innerHTML = r < -0.004 ? '<span class="neg">As partes passam do valor</span>' : `${a.partes.length + 1} partes`
    }
    $<HTMLButtonElement>('#t-mais')!.onclick = () => { const a = atual(); a.partes = [...(a.partes || []), { nome: '', cat, v: 0 }]; guardar(t.id, a); foco = 'parte'; salvar() }
    $$<HTMLInputElement>('[data-t-pn]').forEach((el) => (el.oninput = () => { const a = atual(); a.partes![+el.dataset.tPn!].nome = el.value.trim(); guardar(t.id, a); salvarQuieto() }))
    $$<HTMLInputElement>('[data-t-pv]').forEach((el) => {
      el.oninput = () => { const a = atual(); a.partes![+el.dataset.tPv!].v = Math.max(0, num(el.value)); guardar(t.id, a); salvarQuieto(); atualizarResto() }
      el.onblur = () => { el.value = valor(E.ajustes[t.id]?.partes?.[+el.dataset.tPv!]?.v || 0) }
    })
    $$<HTMLSelectElement>('[data-t-pc]').forEach((el) => (el.onchange = () => { const a = atual(); a.partes![+el.dataset.tPc!].cat = el.value; guardar(t.id, a); salvar() }))
    $$<HTMLButtonElement>('[data-t-px]').forEach((el) => (el.onclick = () => { const a = atual(); a.partes = a.partes!.filter((_, i) => i !== +el.dataset.tPx!); guardar(t.id, a); salvar() }))
    $<HTMLSelectElement>('[data-t-rc]')?.addEventListener('change', (e) => { const a = atual(); a.resto = { ...(a.resto || {}), cat: (e.target as HTMLSelectElement).value }; guardar(t.id, a); salvar() })
    $<HTMLInputElement>('[data-t-rn]')?.addEventListener('input', (e) => { const a = atual(); a.resto = { ...(a.resto || {}), nome: (e.target as HTMLInputElement).value.trim() || undefined }; guardar(t.id, a); salvarQuieto() })
    /* Mudar o restante recalcula a última parte */
    const rv = $<HTMLInputElement>('[data-t-rv]')
    if (rv) rv.onchange = () => {
      const a = atual(), ps = a.partes!, outras = ps.slice(0, -1).reduce((s, p) => s + (p.v || 0), 0)
      ps[ps.length - 1].v = Math.max(0, +(t.amount - outras - Math.max(0, num(rv.value))).toFixed(2)); guardar(t.id, a); salvar()
    }
    $$<HTMLInputElement>('.sub-tx input').forEach((el) => (el.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); el.blur() } }))

    if (foco === 'nota') nota.focus()
    else if (foco === 'parte') { const ns = $$<HTMLInputElement>('[data-t-pn]'); ns[ns.length - 1]?.focus() }
    foco = undefined
  })
}

registrarTransacao((t) => abrirTransacao(t))
