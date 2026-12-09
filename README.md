# Raio-X do Cartão

Página onde qualquer pessoa envia a fatura do próprio cartão de crédito e o **Raio**, o mascote, mostra para onde vai o dinheiro. A página mostra o mês típico, as assinaturas, as compras por impulso, a saúde do cartão, uma auditoria de cobranças e as metas de economia.

**Acesse:** https://ludlobo.github.io/raioxdocartao/

## Como funciona

1. A pessoa escolhe ou arrasta as faturas e clica em **Escolher faturas**.
2. O Raio lê a fatura **no navegador da própria pessoa**:
   - **PDF do Bradesco e do BTG Pactual:** leitura automática, sem custo. A soma é conferida com o total impresso na fatura.
   - **CSV ou OFX de qualquer banco:** leitura automática, sem custo.
   - **PDF de outros bancos:** a pessoa pode usar a **própria** chave da Anthropic, opcional. O texto vai direto do navegador dela para a Anthropic.
3. A análise fica salva só naquele navegador. O botão **Apagar tudo** remove os dados.

## Privacidade

- Não existe servidor do Raio. Este repositório tem só a página, sem nenhum dado de ninguém.
- O Raio nunca pede senha do banco nem número completo do cartão.
- A nota de saúde é um diagnóstico do Raio, não um score oficial de crédito.
- Uma suspeita na auditoria é para conferir com o banco, não é prova de fraude.
- Os números são um diagnóstico, não orientação financeira.

## Arquivos

- `index.html`: a página
- `app.js`: análise, gráficos e telas
- `leitor.js`: leitura de PDF (Bradesco e BTG), CSV e OFX no navegador
- `pdf.min.js` e `pdf.worker.min.js`: [pdf.js](https://mozilla.github.io/pdf.js/) da Mozilla (licença Apache 2.0)
- Fontes Anton e Inter Tight (licença SIL OFL)
- `raio-mascote*.webp`: o mascote Raio
