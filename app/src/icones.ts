/* Ícones das categorias, da biblioteca Lucide. Só os usados entram no app */
import { createElement, Settings, Upload, Ellipsis, Merge, NotebookPen, Split, Ban, Baby, Bike, BookOpen, Briefcase, Bus, Car, CircleDashed, Coffee, Droplet, Dumbbell, Film, Fuel, Gamepad2, Gift, GraduationCap, HeartPulse, House, Landmark, Martini, Music, PawPrint, Percent, PiggyBank, Pill, Plane, Receipt, Repeat, Scissors, Shirt, ShoppingBag, ShoppingCart, Smartphone, Sofa, Sparkles, Stethoscope, Utensils, Wifi, Wrench, Zap } from 'lucide'

export const ICONES = {
  casa: House, mercado: ShoppingCart, compras: ShoppingBag, saude: HeartPulse, lazer: Martini, assinatura: Repeat, carro: Car, entrega: Bike,
  pet: PawPrint, viagem: Plane, conta: Receipt, taxa: Percent, outros: CircleDashed, presente: Gift, estudo: GraduationCap, bebe: Baby,
  academia: Dumbbell, roupa: Shirt, jogo: Gamepad2, livro: BookOpen, cafe: Coffee, restaurante: Utensils, combustivel: Fuel, onibus: Bus,
  celular: Smartphone, internet: Wifi, energia: Zap, agua: Droplet, movel: Sofa, reparo: Wrench, beleza: Scissors, trabalho: Briefcase,
  poupanca: PiggyBank, banco: Landmark, musica: Music, cinema: Film, remedio: Pill, medico: Stethoscope, cuidado: Sparkles, nao: Ban,
}
/* Ícones de ação, fora da escolha de categoria */
const ACOES = { nota: NotebookPen, dividir: Split, mais: Ellipsis, mesclar: Merge, engrenagem: Settings, importar: Upload }
export function iconeAcao(n: keyof typeof ACOES, tam = 17) { const el = createElement(ACOES[n]); el.setAttribute('width', String(tam)); el.setAttribute('height', String(tam)); el.setAttribute('aria-hidden', 'true'); return el.outerHTML }
export type NomeIcone = keyof typeof ICONES
export const ICONE_PADRAO: Record<string, NomeIcone> = {
  Casa: 'casa', Mercado: 'mercado', Delivery: 'entrega', 'Saídas e lazer': 'lazer', Transporte: 'carro', Saúde: 'saude', Pet: 'pet',
  Compras: 'compras', Viagem: 'viagem', Assinaturas: 'assinatura', 'Contas e serviços': 'conta', Taxas: 'taxa', Outros: 'outros', 'Não é gasto': 'nao',
}
const cache: Record<string, string> = {}
export function icone(nome: string | undefined, tam = 18): string {
  const n = (nome && nome in ICONES ? nome : 'outros') as NomeIcone
  const k = n + tam
  if (!cache[k]) { const el = createElement(ICONES[n]); el.setAttribute('width', String(tam)); el.setAttribute('height', String(tam)); el.setAttribute('aria-hidden', 'true'); cache[k] = el.outerHTML }
  return cache[k]
}
/* Desenha o ícone dentro de um svg, para o mapa de áreas */
export function iconeSvg(nome: string | undefined, x: number, y: number, tam: number, cor: string): string {
  return `<g transform="translate(${x} ${y}) scale(${tam / 24})" style="color:${cor}" class="ico-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icone(nome, 24).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`
}
