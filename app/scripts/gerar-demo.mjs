/* Gera os arquivos de exemplo no mesmo formato que os bancos mandam.
   O app lê esses arquivos com os mesmos leitores dos arquivos de verdade.
   Seis meses de competência, de junho a novembro de 2026, com cenários diferentes.
   Rode com node scripts/gerar-demo.mjs e os arquivos vão para public/demo. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SAIDA = resolve(import.meta.dirname, '../public/demo')
mkdirSync(SAIDA, { recursive: true })
let semente = 42
const rnd = () => (semente = (semente * 16807) % 2147483647) / 2147483647
const entre = (a, b) => a + rnd() * (b - a)
const pad = (n) => String(n).padStart(2, '0')
const br = (v) => (v < 0 ? '- ' : '') + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const MES3 = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']
const fimDoMes = (a, m) => new Date(a, m, 0).getDate()

/* Estabelecimentos por categoria, com faixa de valor e quantas vezes aparecem no mês */
const LOJAS = {
  Mercado: [['Mini Extra', 40, 160, 5], ['Daki', 60, 220, 3], ['Ifd*Frutaria e Lanchon', 30, 90, 2], ['Carrefour', 180, 420, 1]],
  Delivery: [['Ifd*Mussa Esfiha', 45, 90, 2], ['Ifd*Hamburgueria Santa', 55, 110, 2], ['Rappi*Sushi Bar', 80, 150, 1]],
  'Saídas e lazer': [['Bar do Teixeira', 60, 220, 3], ['Ronin Cafe', 18, 45, 4], ['Ingresse*Show', 120, 380, 1], ['Cinemark', 40, 90, 1]],
  Transporte: [['Dl *Uberrides', 14, 48, 12], ['99app *99app', 12, 35, 4]],
  Saúde: [['Drogasil1276', 30, 160, 2], ['Qualidoc *App', 90, 180, 1]],
  Pet: [['Ifd*Petsupermarket Com', 90, 240, 1], ['Toby Pet Shop e Acess', 40, 120, 1]],
  Compras: [['Amazon Marketplace', 60, 340, 1], ['Inditex Brasil', 120, 380, 1]],
}
const ASSINATURAS = [['Uber *One Membership U', 3, 19.9], ['Linkedin', 4, 69.99], ['Mp *Melimais', 11, 149], ['Anthropic* Claude Sub', 12, 113.85], ['Apple.Com/Bill', 28, 54.9], ['Netflix.Com', 15, 44.9]]

/* Cenários por mês de competência. fator mexe no variável, extras são compras fora da curva */
const CENARIOS = [
  { a: 2026, m: 6, fator: 1.0, extras: [] },
  { a: 2026, m: 7, fator: 0.7, extras: [], bonus: 2400 },
  { a: 2026, m: 8, fator: 1.25, extras: [['Latam Airlines', 2860, 'Saídas e lazer'], ['Airbnb * Hmjk', 1940, 'Saídas e lazer']], parcela: ['Fast Shop Notebook', 4790, 10] },
  { a: 2026, m: 9, fator: 0.95, extras: [] },
  { a: 2026, m: 10, fator: 1.4, extras: [['Hospital Sirio Libanes', 3200, 'Saúde'], ['Livraria Cultura', 410, 'Compras']], parcela: ['Tok Stok Sofa', 3600, 6] },
  { a: 2026, m: 11, fator: 0.8, extras: [] },
]

const parcelas = [] // {nome, total, n, inicio: indice do cenario}
const faturas = []
CENARIOS.forEach((c, i) => {
  const linhas = []
  const dia = (d) => `${c.a}-${pad(c.m)}-${pad(Math.min(d, fimDoMes(c.a, c.m)))}`
  for (const [cat, lojas] of Object.entries(LOJAS))
    for (const [nome, min, max, vezes] of lojas) {
      const n = Math.max(0, Math.round(vezes * c.fator + entre(-1, 1)))
      for (let k = 0; k < n; k++) linhas.push([dia(1 + Math.floor(rnd() * 28)), nome, +(entre(min, max) * (0.85 + c.fator * 0.15)).toFixed(2)])
    }
  for (const [nome, d, v] of ASSINATURAS) linhas.push([dia(d), nome, v])
  for (const [nome, v] of c.extras) linhas.push([dia(5 + Math.floor(rnd() * 20)), nome, v])
  if (c.parcela) parcelas.push({ nome: c.parcela[0], total: c.parcela[1], n: c.parcela[2], inicio: i, dia: 6 + i })
  for (const p of parcelas) {
    const k = i - p.inicio + 1
    if (k >= 1 && k <= p.n) linhas.push([dia(p.dia), `${p.nome} - Parcela ${k}/${p.n}`, +(p.total / p.n).toFixed(2)])
  }
  if (rnd() > 0.5) { const estorno = linhas.find((l) => l[1] === 'Amazon Marketplace'); if (estorno) linhas.push([dia(26), 'Estorno de "Amazon Marketplace"', -estorno[2]]) }
  linhas.sort((x, y) => (x[0] < y[0] ? -1 : 1))
  const total = +linhas.reduce((s, l) => s + l[2], 0).toFixed(2)
  const venc = `${c.m === 12 ? c.a + 1 : c.a}-${pad((c.m % 12) + 1)}-08`
  if (i > 0) linhas.unshift([`${c.a}-${pad(c.m)}-08`, 'Pagamento recebido', -faturas[i - 1].total])
  faturas.push({ venc, total })
  writeFileSync(resolve(SAIDA, `Nubank_${venc}.csv`), 'date,title,amount\n' + linhas.map((l) => `${l[0]},${l[1].includes(',') || l[1].includes('"') ? '"' + l[1].replace(/"/g, '""') + '"' : l[1]},${br(l[2])}`).join('\n') + '\n')
})

/* Mercado Pago, só o texto que o PDF teria, linha por linha */
const mp = [['Kabum', 1890, 10, 0], ['Mercadolivre*Cadeira', 640, 5, 2]]
CENARIOS.forEach((c, i) => {
  const vm = c.m === 12 ? 1 : c.m + 1, va = c.m === 12 ? c.a + 1 : c.a
  const linhas = ['Mercado Pago', `Vencimento: 13/${pad(vm)}/${va}`, `Fechamento da fatura 08/${pad(vm)}/${va}`, `Próximo fechamento 08/${pad(vm % 12 + 1)}/${vm === 12 ? va + 1 : va}`]
  for (const [nome, total, n, ini] of mp) { const k = i - ini + 1; if (k >= 1 && k <= n) linhas.push(`${pad(10 + ini)}/${pad(c.m)} ${nome} Parcela ${k} de ${n} R$ ${br(total / n)}`) }
  if (rnd() > 0.4) linhas.push(`${pad(3 + Math.floor(rnd() * 20))}/${pad(c.m)} Mp *Feira do Rolo R$ ${br(+entre(30, 120).toFixed(2))}`)
  writeFileSync(resolve(SAIDA, `mercadopago_${va}-${pad(vm)}-13.txt`), linhas.join('\n') + '\n')
})

/* Extrato da conta. Renda no dia 5, fixas da casa, Pix da análise, fatura paga no dia 8 */
CENARIOS.forEach((c, i) => {
  const L = []
  const d = (n) => `${pad(Math.min(n, fimDoMes(c.a, c.m)))}/${pad(c.m)}/${c.a}`
  const id = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, () => Math.floor(rnd() * 16).toString(16))
  L.push([d(5), 13720, 'Transferência recebida pelo Pix - EMPRESA EXEMPLO LTDA - 00.000.000/0001-00 - BANCO EXEMPLO'])
  if (c.bonus) L.push([d(20), c.bonus, 'Transferência recebida pelo Pix - EMPRESA EXEMPLO LTDA - 00.000.000/0001-00 - BANCO EXEMPLO'])
  L.push([d(6), -520, 'Transferência enviada pelo Pix - PSICOLOGA EXEMPLO - •••.000.000-•• - BANCO EXEMPLO'])
  if (i > 0) L.push([d(8), -faturas[i - 1].total, 'Pagamento de fatura'])
  L.push([d(9), -3460.9, 'Pagamento de boleto efetuado - IMOBILIARIA EXEMPLO'])
  L.push([d(10), -(590 + Math.round(rnd() * 20)), 'Pagamento de boleto efetuado - CONDOMINIO EDIFICIO EXEMPLO'])
  L.push([d(13), -+(85 + rnd() * 50).toFixed(2), 'Débito automático - ENEL SP'])
  L.push([d(13), -254, 'Transferência enviada pelo Pix - Jeff Exemplo - •••.000.000-•• - MERCADO PAGO IP LTDA.'])
  L.push([d(15), -94.94, 'Débito automático - CLARO SA'])
  L.push([d(28), -126.13, 'Pagamento de boleto efetuado - DAS MEI'])
  if (c.fator < 1) L.push([d(20), -1500, 'Aplicação RDB'])
  if (c.fator > 1.2) L.push([d(18), 2000, 'Resgate RDB'])
  L.sort((x, y) => (x[0].split('/').reverse().join() < y[0].split('/').reverse().join() ? -1 : 1))
  const nome = `NU_00000000_01${MES3[c.m - 1]}${c.a}_${fimDoMes(c.a, c.m)}${MES3[c.m - 1]}${c.a}.csv`
  writeFileSync(resolve(SAIDA, nome), 'Data,Valor,Identificador,Descrição\n' + L.map((l) => `${l[0]},${l[1].toFixed(2)},${id()},${l[2]}`).join('\n') + '\n')
})
writeFileSync(resolve(SAIDA, 'lista.json'), JSON.stringify((await import('node:fs')).readdirSync(SAIDA).filter((f) => f !== 'lista.json').sort()))
console.log('arquivos de exemplo gerados em', SAIDA)
