# Financeiro

App pessoal de controle financeiro do Jeff Maia. Lê a fatura e o extrato do Nubank e a fatura do Mercado Pago exatamente como os bancos mandam, e responde quanto sobra no mês que vem.

## Duas abas

| Aba | Para quê |
| --- | --- |
| Acompanhar | Só leitura. Sobra e comprometido do mês que vem, campos das faturas abertas, fixo contra variável, ritmo do mês, categorias, planejado contra realizado e o mês a mês |
| Alimentar | Onde se mexe. Importar arquivos, renda, transações com categoria, fixa, observação e divisão, despesas fixas, categorias e tetos, cartões |

## Rodar

Precisa de Node 20 ou mais novo.

```
cd app
npm install
npm run dev
```

## Dados

Por enquanto o app usa só dados de exemplo, gerados por `npm run demo` em app/public/demo nos mesmos formatos dos arquivos dos bancos. São seis meses, de junho a novembro de 2026, com mês folgado, mês com viagem e parcelamento e mês no vermelho. O que muda no app fica guardado no aparelho. Os dados de verdade vão para um repositório privado separado, no mesmo modelo do app de calistenia.

O formato está em [docs/dados.md](docs/dados.md) e a linguagem dos gráficos em [docs/identidade-graficos.md](docs/identidade-graficos.md).

## Publicar

A Vercel monta pelo vercel.json da raiz, com saída em app/dist.
