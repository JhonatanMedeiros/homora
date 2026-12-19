# Logs e verificação de saúde

O Homora escreve logs estruturados em JSON na saída do contêiner. Em uma instalação Compose, consulte-os com:

```bash
docker compose logs backend
```

`HOMORA_LOG_LEVEL` controla o nível de detalhe. Os logs ajudam a investigar inicialização, monitoramento, autenticação e integrações; não devem conter tokens, senhas ou credenciais. O texto digitado em Ferramentas também não entra no log: o cálculo roda no navegador e não envia esse texto ao Homora. Antes de compartilhar um relato, revise a saída e remova informações do seu ambiente.

Cada requisição gera uma linha quando termina, com método, caminho, rota, status, tempo em milissegundos e `client` (`/api/health` não é registrado). Respostas `4xx` saem como `warn`, `5xx` como `error`, e uma requisição de um segundo ou mais sai como `warn` com `slow request`. As consultas repetidas e bem-sucedidas à caixa de entrada, às propostas e ao estado para dispositivos só aparecem em `debug`; o restante sai como `info`.

`client` vem do cabeçalho `User-Agent` e pode ser `web`, `phone`, `watch`, `agent`, `mcp` ou `unknown`; os apps e o agente do Homora também informam `clientVersion`. Versões anteriores dos apps e do agente aparecem como `unknown`. O cabeçalho pode declarar qualquer coisa, então serve apenas para diagnóstico. Em `debug`, a linha também traz o cabeçalho completo.

Toda resposta traz o cabeçalho `X-Request-Id`, igual ao `reqId` do log, para localizar a requisição. As requisições feitas com token de dispositivo também registram `deviceId`, o identificador aleatório daquele pareamento, nunca o token nem o nome.

O endpoint `/api/health` é usado pela verificação de saúde do contêiner. Uma resposta de saúde da aplicação não garante que todos os serviços monitorados estejam disponíveis.

A tela de acesso e o menu da conta mostram a versão publicada ou o commit abreviado de uma compilação sem tag de release. Para identificar uma imagem construída a partir de um repositório Git, informe o commit durante o build:

```sh
docker build --build-arg HOMORA_BUILD_COMMIT="$(git rev-parse HEAD)" -t homora:local .
```

O commit identifica a revisão selecionada, mas não alterações ainda não commitadas. Sem um commit válido, a interface informa que o build não foi identificado. O Coolify também pode fornecer `SOURCE_COMMIT` em tempo de execução.

[Leia os campos, níveis e exemplos completos em inglês](/user-guide/logs).
