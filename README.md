# App Físico

App de Treino, Nutrição, Sono e Evolução, em português e inglês. Uma página só, sem servidor: os registros ficam no aparelho de quem usa e, com uma chave salva em Evolução › Dados, também num repositório particular do GitHub que junta os aparelhos (`base.js`). Nenhum registro nem chave entra neste repositório. No primeiro uso, digite seu peso e sua meta em Nutrição › Peso.

- `index.html`: o app inteiro.
- `sw.js`: guarda o app para abrir sem internet. A cada versão nova, subir o número de `VERSION`.
- `manifest.webmanifest` e `icons/`: nome e ícone na tela de início.

O print do sono (tela Sono do app Saúde, no Dia) é lido no próprio aparelho por `leitor/`: a imagem não é enviada a nenhum serviço, e nada é salvo se os números não fecharem com o total e com o gráfico.

## Créditos

- Fotos do Davi de Michelangelo: Jianxiang Wu (tela inicial) e Iryna Limborska (página Treino), no Unsplash, licença Unsplash.
- Mosaico de Tabgha: foto de Berthold Werner, domínio público, Wikimedia Commons.
- Escada de Jacó: William Blake, domínio público.
- Letras Cinzel, Cormorant Garamond e Inter: licença SIL OFL 1.1, em `fonts/`.
- As outras imagens foram criadas com IA para este app.

### Corpo em 3D

O corpo, o coração e os pulmões dos bonecos e a figura da página Água são adaptados de [Z-Anatomy, The libre 3D atlas of anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), baseado em BodyParts3D, © The Database Center for Life Science, licensed under [CC Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Os arquivos vieram do pacote `@authorod/svitylo-3d-anatomy-data` 1.2.0.

O que mudou: só músculos, coração e pulmões; malha simplificada, metade do corpo espelhada, músculos agrupados por região, cores novas e uma imagem parada para a página Água.

Os modelos adaptados (os dois blocos de dados em `DADOS_B`, em `index.html`) e a figura da página Água seguem a licença CC BY-SA 4.0: podem ser copiados e adaptados com o mesmo crédito e a mesma licença.

### Tabela de exercícios e músculos

Adaptada de [muscle-map](https://github.com/founden-bot/muscle-map) 1.2.2, licença MIT, feita sobre o [free-exercise-db](https://github.com/yuhonas/free-exercise-db), Unlicense. O texto da licença MIT está em `LICENCAS.md`.

### Leitor de texto

[Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0, com tesseract.js-core e os dados de idioma do Tesseract (`eng`), licença Apache 2.0, em `leitor/`. `leitor/leitor.js` é deste app.
