# PFM - Personal Finance Manager

Personal Finance Manager: lê faturas de cartão de crédito e categoriza os gastos.

Tudo roda no navegador: nenhum arquivo é enviado a servidor. Os dados ficam no IndexedDB do próprio aparelho.

- App estático (GitHub Pages), instalável como PWA
- Endereço: https://pfm.cash (os dados ficam por domínio: ao mudar de endereço, leve-os com o backup)
- Material 3 (Material Web via esm.run)
- Detecção automática do tipo de arquivo e do banco
- Versão atual: 0.50

## Suporte por banco

Legenda: **Funcional** = validado com fatura real, soma confere com o total; **Pronto, não validado** = parser escrito, mas ainda sem arquivo real para testar; **Planejado** = ainda não começou.

| Banco | Formato | Status |
| --- | --- | --- |
| Nubank | PDF | Funcional |
| Nubank | CSV | Pronto, não validado com CSV real |
| C6 Bank | PDF | Funcional |
| C6 Bank | CSV | Pronto, não validado (data e decimal do CSV real não confirmados) |
| Bradesco (Bradescard/Amazon) | PDF | Funcional |
| Bradesco (Amex e outros cartões) | PDF | Funcional |
| RecargaPay | PDF | Funcional |
| Mercado Pago | PDF (fatura detalhada) | Funcional |
| Mercado Pago | PDF (só boleto) | Sem lançamentos: o app avisa e pede a fatura detalhada |
| Itaú | PDF (texto, gerado no app) e PDF imagem (e-mail, via OCR) | Funcional; no OCR a data de alguns lançamentos pode ficar aproximada (a tela avisa) e a conferência do total sinaliza diferenças. Valor com um dígito perdido pelo OCR é completado quando o total da fatura fecha a conta. Também funciona com o PDF salvo por "Imprimir" no Android (vira imagem) |
| Santander | PDF imagem (via OCR) | Funcional (OCR por colunas; conferido com o total da fatura); o reconhecimento tolera OCR ruim, como em PDF salvo por "Imprimir" |
| Banco do Brasil (Ourocard) | PDF | Funcional |
| Caixa | PDF | Funcional |
| Inter | PDF (imagem, via OCR) | Parser validado com fatura real (soma confere) usando OCR no computador; a leitura por OCR dentro do navegador (tesseract.js) ainda **não foi testada**. O PDF do Inter é só imagem; na primeira vez o app baixa o leitor de OCR (alguns MB, precisa de internet). Se o OCR errar uma linha, a soma não bate e o app avisa |
| Itaú, Banco do Brasil, Caixa, Inter, Santander | CSV / OFX | Planejado |
| PicPay | PDF / CSV | Planejado |

**Ao criar um parser novo, atualize esta tabela.**

Cada parser PDF confere a soma dos lançamentos com o total declarado na fatura e o app avisa se divergir.
Datas sem ano são resolvidas pelo fechamento/vencimento; em compra parcelada a fatura mostra a data
da compra original, então o ano é inferido recuando (parcela - 1) meses.

## Rodar localmente

```
python3 -m http.server 8000
```

Abra http://localhost:8000 (service worker exige localhost ou HTTPS).

## Versionamento

Tudo na branch `main`. A cada subida: commit, ajuste de `VERSION` em `sw.js` e `README.md`, e uma branch de backup `backup/0.XX` (sem o "v"), criada a partir da `main`.

## Testes

```
node tests/run.mjs
```

## Dados de teste e privacidade

Em `tests/`: faturas 100% sintéticas (Itaú em texto, CSVs de exemplo e faturas em PDF montadas no próprio
`run.mjs`). **Nunca suba fatura real, nome, CPF, endereço ou final de cartão** neste repositório, nem em
comentários de código: use exemplos inventados.

## Faturas, categorias e logos (0.03)

- Cada fatura enviada vira uma pílula (banco · mês · valor) com ×, que remove a fatura e seus lançamentos. O total acumulado soma todas.
- Clique numa categoria para ver os lançamentos dela.
- Logos de empresas conhecidas ficam embutidos no app (nenhuma requisição externa, então nenhum servidor fica sabendo onde você compra). Marcas sem logo disponível usam uma sigla colorida; o restante usa o ícone da categoria.
- Origem dos desenhos: [Simple Icons](https://simpleicons.org) (CC0 1.0) via react-icons; Amazon, Xbox e Microsoft de [Font Awesome Free](https://fontawesome.com/license/free) (CC BY 4.0). Logos e nomes são marcas registradas de seus donos e servem apenas para identificar o estabelecimento.

## PDF com senha e leitura demorada (0.08)

- Se o PDF tiver senha, o app abre uma janela pedindo a senha. Ela é usada só para abrir aquele arquivo, fica apenas na memória e nunca é salva. Senha errada reabre a janela com aviso; cancelar pula o arquivo.
- Enquanto o app lê (principalmente o OCR do Inter), a linha de status mostra uma ampulheta animada.

## Editar cobranças (0.10)

Clique numa linha de lançamento para selecioná-la; aparece um lápis ao lado do valor. No modal você muda o
nome/apelido, a categoria (lista com as existentes; digitando uma nova aparece o **+** para criá-la) e o ícone.
O nome original da fatura nunca é alterado: a edição fica guardada à parte e vale para toda fatura futura com o
mesmo nome. As edições entram no backup (versão 3). `data/defaults.json` traz edições padrão do projeto
(as suas prevalecem). Só entram ali marcas grandes e genéricas (Adidas, Nuuvem, Samsung...). Não coloque dados pessoais, como comércios do seu bairro, escola, saúde ou pets: o repositório é público. Essas edições ficam só no seu aparelho e vão no backup.

## Marca e fonte

A barra de título mostra o ícone do app (celular) ou ícone + "PFM" (computador). O nome usa Poppins Bold (Google Fonts, licença OFL), guardada em `fonts/` para funcionar sem internet.

## Histórico por mês (0.19)

Com faturas de mais de um mês, aparece o "Histórico por mês": um cartão por mês (mês da fatura) com o total e uma barra.
Ao abrir, o mês atual (ou o mais recente com fatura) já vem selecionado e em destaque. Clique num mês para ver só as categorias e lançamentos dele; "Todos os meses" volta ao acumulado. Cada fatura nova entra
no histórico sozinha e, com o backup, ele segue com você (sem limite de meses).

## Gráficos (0.20)

- **Pizza (rosca) do mês:** categorias do mês escolhido, ou do mais recente quando nenhum está escolhido.
- **Evolução por categoria:** barras empilhadas, uma coluna por mês; clicar numa coluna filtra o mês.
Os gráficos são SVG desenhados pelo próprio app (sem biblioteca), então funcionam offline.

## Idiomas (0.32)

A interface sai em português ou inglês, conforme o idioma do navegador (qualquer variante de português vira português; o resto, inglês).
Para testar, abra com `?lang=en` ou `?lang=pt`. Os textos ficam em `js/i18n.js`; avisos dos parsers, nomes das categorias padrão,
meses, datas e valores seguem o idioma. Categorias criadas por você mantêm o nome que você digitou.

Com mais de 6 faturas, as pílulas ficam numa seção "Faturas (N)" recolhida; ao expandir, aparecem todas (0.32).

## Evolução por categoria e ano do histórico (0.43)

(0.50: clicar na fatia da rosca agora tem o mesmo efeito de clicar na legenda (expande/recolhe o valor); antes o destaque movia a fatia no DOM e o clique se perdia, e agora uma cópia ampliada fica por cima, sem receber o mouse. (0.49: ao clicar de novo na categoria já marcada (legenda, barra ou rosca) ela é desmarcada e todas as cores voltam, mesmo com o mouse ainda em cima. (0.48: clicar na cor de uma categoria na barra destaca a categoria e mostra o valor na legenda (no mês já selecionado alterna; noutro mês também seleciona o mês); clicar em qualquer outra área do cartão (fora da legenda, das barras e do menu) desmarca a categoria. (0.47: linha suave de piso sob as barras. (0.45: sem grade nem fundo nas colunas; passar o mouse (ou foco) na legenda ou num trecho da barra destaca a categoria e esmaece as outras; clicar/tocar na legenda a fixa e mostra o total dela no período; clicar num trecho da barra só seleciona o mês (o clique de categoria é só na legenda, como na rosca). A legenda da rosca fica alinhada à direita no desktop.)

(0.44: sem rótulos de valor no eixo esquerdo, menus arredondados, títulos de cartão com o mesmo tamanho e espaçamento, legenda da rosca no tamanho da legenda das barras.)

- **Histórico por mês** tem um menu de ano no canto superior direito. O padrão é o ano atual, se tiver fatura; senão o anterior; senão o seguinte. "Todos os meses" soma só o ano escolhido, e a rosca, o total e as categorias seguem o ano.
- **Evolução por categoria**: barras empilhadas em HTML/CSS que ocupam a largura do cartão, com largura máxima por barra (a de 2 meses). Eixo vertical com grade tracejada, linha de média com etiqueta, mês selecionado em destaque (clique/toque numa barra seleciona o mês) e menu de período ("Ano 2026: R$ ..." ou "Todos os meses" se houver mais de um ano). A partir de 8 meses os valores viram milhares abreviados (R$ 5,4k, truncado); a partir de 11 meses as barras perdem o "R$".

## Instalação do PWA (0.41)

No Chrome do celular, `getInstalledRelatedApps` responde vazio e `beforeinstallprompt` continua disparando mesmo com o PWA instalado, então o app lembra sozinho: ao rodar como PWA ou ao aceitar a instalação grava a marca `pfm.pwaInstalled` em localStorage (compartilhado com o navegador). Com a marca, o botão "Instalar app" fica escondido no navegador e o rodapé mostra "· Instalar de novo" (para quem desinstalou): ele apaga a marca e oferece a instalação. Uma página web não consegue abrir o PWA instalado, então não há botão "Abrir app".

Para diagnóstico, abra o site com `?debug` no endereço: aparece uma faixa com a origem, o modo de exibição e a resposta do navegador sobre a instalação.
