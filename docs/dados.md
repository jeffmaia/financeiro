# Dados

## Arquivos de entrada

| Arquivo | Formato |
| --- | --- |
| Nubank_AAAA-MM-DD.csv | Fatura. Colunas date,title,amount, data ISO, valor no formato 1.333,33, estorno com sinal, parcela no título como " - Parcela 3/6". A data do nome é o vencimento. Pagamento recebido é ignorado |
| NU_conta_01MMMAAAA_30MMMAAAA.csv | Extrato. Data dd/mm/aaaa, valor com ponto e sinal, identificador, descrição. Do extrato o app guarda só o tipo do movimento e o nome |
| Fatura Mercado Pago em PDF | Lida no aparelho com pdf.js. Os exemplos são .txt com o texto que o PDF teria |

## Regras

- Competência de uma fatura é o mês anterior ao vencimento.
- Saídas da conta viram transações como as do cartão. Pagamento de fatura, aplicação e resgate da caixinha e Pix para o Mercado Pago ficam em Não é gasto.
- A categoria vale por estabelecimento. A primeira sugestão fica congelada e o que o Jeff muda prevalece sempre.
- Tudo entra como variável. Fixa é marcada por estabelecimento ou por categoria inteira.
- Uma transação pode ter observação e ser dividida em partes de categorias diferentes. O resto fica na categoria da transação.
- A renda do mês é o que entrou na conta, menos o que foi desmarcado como não renda.

## Cópia no repositório privado

Os dados lidos e classificados ficam no aparelho e, com a cópia ligada na aba Alimentar, também no arquivo dados.json do repositório privado jeffmaia/financeiro-dados. A conexão usa uma chave fine grained do GitHub, só para esse repositório, com leitura e escrita em Contents, guardada apenas no aparelho. Cada mudança vira um commit, então o histórico guarda todas as versões. Ao abrir o app, se a cópia do GitHub for mais nova, ela substitui a do aparelho. Dados de exemplo nunca são enviados e saem sozinhos quando o primeiro arquivo de verdade é importado.
