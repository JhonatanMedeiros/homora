# Contribuindo com o Homora

Você pode contribuir relatando problemas, sugerindo melhorias, escrevendo documentação ou propondo código.

1. Leia o [guia de contribuição no GitHub](https://github.com/JhonatanMedeiros/homora/blob/main/CONTRIBUTING.md) para configurar o ambiente e conhecer os testes e o processo de pull request. O guia está em inglês.
2. Consulte os [padrões de engenharia](/standards) e a [arquitetura](/architecture), também em inglês.
3. Para criar uma integração, siga o [guia do SDK](/adapters) e a [referência de integrações](/integrations).

## Preparar o ambiente

Instale a versão fixada em `.bun-version` seguindo o [guia de instalação do Bun (em inglês)](https://bun.com/docs/installation#installing-older-versions) e confira com `bun --version`. O build Android também usa o Node.js 24 de `.nvmrc`.

Se o checkout usava pnpm, remova os diretórios gerados `node_modules` da raiz e dos workspaces antes de instalar. Preserve seu `.env`, `data/`, backups e volumes Docker.

Execute os comandos na raiz do repositório.

| Tarefa                                                | Comando                                      |
| ----------------------------------------------------- | -------------------------------------------- |
| Instalar as dependências a partir do lockfile         | `bun install --frozen-lockfile`              |
| Iniciar o ambiente de desenvolvimento                 | `bun run dev`                                |
| Rodar lint, verificação de formatação, tipos e testes | `bun run check`                              |
| Verificar as mudanças da branch                       | `bun run check:changed`                      |
| Testar um arquivo ou diretório                        | `bun run test:unit <caminho>`                |
| Compilar o workspace                                  | `bun run build`                              |
| Construir e testar a imagem Docker                    | `bun run test:e2e:build && bun run test:e2e` |

`bun install` também instala os hooks do Git para commits e pushes. Consulte os guias de [CI (em inglês)](/maintainers/ci) e [testes ponta a ponta com Playwright (em inglês)](/maintainers/e2e).

## Versões de dependências

As versões externas ficam nos [catálogos do Bun](https://bun.com/docs/pm/catalogs), no `package.json` da raiz; os arquivos `package.json` apenas as referenciam. Para atualizar uma dependência, edite a entrada no catálogo e execute `bun install`.

- `catalog:` é o padrão da raiz, de `apps/` e de `packages/`.
- `catalog:expo` reúne o que o SDK do Expo define para o app de celular, incluindo React e TypeScript próprios, para que uma atualização da web não mova o app.
- `catalog:peer` reúne os intervalos que os pacotes do workspace aceitam como peer dependencies.

## Skills para agentes de IA

Se você usa um agente de código, o repositório inclui skills opcionais para pull requests, integrações, widgets, migrações do banco e releases. Veja a [lista de skills no guia de contribuição](https://github.com/JhonatanMedeiros/homora/blob/main/CONTRIBUTING.md#ai-agent-skills), em inglês.

Após instalar as dependências, execute `DO_NOT_TRACK=1 DISABLE_TELEMETRY=1 bun run skills:check` para verificar as skills de terceiros registradas em `skills-lock.json`. Para atualizá-las, use `DO_NOT_TRACK=1 DISABLE_TELEMETRY=1 bun run --bun skills update -p -y`; inclua nomes antes de `-p` para selecionar skills específicas. Revise as alterações e preserve instruções do Homora: a atualização da `shadcn` sobrescreve a nota do projeto, que deve ser restaurada e pode aparecer como alteração local. O guia de contribuição também explica, em inglês, como adicionar skills e gerenciar as que ficam fora do lockfile.

Respeite o [código de conduta](https://github.com/JhonatanMedeiros/homora/blob/main/CODE_OF_CONDUCT.md). Para relatar uma vulnerabilidade, use o canal privado indicado na [política de segurança](https://github.com/JhonatanMedeiros/homora/blob/main/SECURITY.md).

## Interface web e Android

As cores semânticas compartilhadas ficam em `packages/design-tokens/tokens.json`. Após alterá-las, execute `node packages/design-tokens/generate.mjs` e inclua o CSS e o JSON nativo gerados na mudança. A web usa os componentes shadcn de `packages/ui`; o aplicativo Android mantém componentes nativos próprios e atualmente usa apenas o tema escuro. Os widgets Android recebem a paleta nos dados serializados; suas imagens de prévia são arquivos estáticos. O app de celular faz parte do workspace Bun e usa `workspace:*` para consumir os tokens; instale as dependências na raiz com `bun install --frozen-lockfile`. O [guia técnico dos tokens](https://github.com/JhonatanMedeiros/homora/blob/main/packages/design-tokens/README.md) está em inglês.
