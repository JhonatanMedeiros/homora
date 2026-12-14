---
description: 'Ferramentas locais para endereços, arquivos e tempo. O que você digita não é enviado nem salvo.'
---

# Ferramentas

**Ferramentas** é uma página para quem já entrou. No computador ela fica na barra da esquerda; no celular, em **Mais**. O endereço é `/tools`. Cada ferramenta tem o seu, por exemplo `/tools/cidr`.

![Catálogo de ferramentas](../../screenshots/tools/catalog.png)

O catálogo pode ser buscado e filtrado por **Rede**, **Armazenamento**, **Tempo e agendas**, **Texto e configuração** e **Compartilhamento**. A estrela guarda a ferramenta em **Favoritas** neste navegador e nesta conta. O favorito é só o nome da ferramenta, não o que foi digitado. Se o navegador recusar o armazenamento, a estrela dura só até sair da página.

A paleta de comandos lista cada ferramenta pelo nome e por alguns apelidos.

## O que fica neste computador

Todo cálculo roda no navegador. O Homora não recebe o texto, o arquivo escolhido, o nome do arquivo nem o resultado. Nada disso vai para a conta, o endereço da página ou o log do servidor. Os exemplos não são segredos reais.

A ferramenta pergunta antes de descartar uma edição, a menos que o resultado tenha sido copiado ou um download tenha começado. Começar o download não prova que o arquivo foi salvo. Cancelar a pergunta mantém o trabalho. Sair da conta ou a sessão terminar apaga o conteúdo. A visita seguinte recomeça no exemplo.

**Abrir um arquivo** lê só o arquivo escolhido, e só depois de conferir o tamanho. Arquivo grande demais, que não é UTF-8, ou seleção cancelada deixa o texto atual no lugar. **Copiar resultado** usa a área de transferência do navegador. Se ele recusar, o resultado continua na página.

Colar texto não executa esse texto. O resultado aparece como texto. O Compose e o código QR acrescentam uma figura, com os mesmos dados escritos ao lado.

## Rede

A **Calculadora CIDR** (`/tools/cidr`) recebe uma rede IPv4 ou IPv6, com ou sem bits de host, e um endereço opcional para testar. Mostra a rede, o primeiro e o último endereço e a quantidade exata. Não enumera os endereços. Um prefixo IPv4 /31 ou /32 não tem broadcast. O último endereço IPv6 não é broadcast. A entrada tem no máximo 200 caracteres. Zeros à esquerda são recusados. O exemplo é `192.0.2.64/26`.

## Armazenamento

O **Conversor de armazenamento** (`/tools/storage`) converte uma quantidade entre bytes e unidades decimais (kB a PB) ou binárias (KiB a PiB). A quantidade exata de bytes aparece com `=`. Um valor arredondado aparece com `≈`. Byte fracionário é indicado. Use ponto ou vírgula como a língua escolhida escreve decimal; um separador de milhar que possa ser os dois é recusado. No máximo 40 dígitos, e o resultado precisa ficar abaixo de 10³⁰ bytes. O exemplo é `4 TB`, que são `4000000000000` bytes.

## Tempo e agendas

O **Explicador de cron** (`/tools/cron`) lê a mesma agenda de cinco campos que o Homora usa nos heartbeats. Mostra os próximos cinco horários no fuso escolhido, com o deslocamento UTC e o instante UTC. Não grava nem executa uma tarefa. `@daily`, nomes de meses e um campo de segundos são recusados. Se o dia do mês e o dia da semana estiverem ambos restritos, um horário vale quando qualquer um dos dois coincidir. A busca para depois de 366 dias. A expressão tem no máximo 200 caracteres. O instante de referência precisa trazer `Z` ou um deslocamento numérico.

O **Conversor de timestamp** (`/tools/timestamp`) converte segundos ou milissegundos Unix para UTC, o fuso do navegador e um fuso escolhido, e converte um horário de parede de volta. A unidade é sempre a que você escolhe. Perto de uma mudança de relógio, ele pergunta qual deslocamento usar e não inventa um instante. As datas precisam caber em ±8 640 000 000 000 000 milissegundos. O exemplo é 15:00 de 15 de junho de 2024 em `America/Sao_Paulo`.

## Texto e configuração

O **Formatador de JSON** (`/tools/json`) indenta com dois espaços ou compacta. Mantém o texto dos números, as escapes e as chaves repetidas, e aponta a segunda ocorrência. Não avalia o documento. Até 1 000 000 caracteres, 64 níveis e 100 000 valores. Copie ou baixe `formatted.json`. O original fica à esquerda. O exemplo conserva os dígitos `9007199254740993` e uma chave repetida.

O **Formatador de YAML** (`/tools/yaml`) reimprime YAML 1.2 com os mesmos limites, mais no máximo 100 documentos e 10 aliases. Comentários, aspas, âncoras e texto em bloco permanecem. Aliases não são expandidos, chaves de mesclagem não são aplicadas e tags personalizadas não são executadas. Não há conversão para JSON. Copie ou baixe `formatted.yaml`.

O **Testador de expressões regulares** (`/tools/regex`) executa um padrão JavaScript num worker descartável, fora da thread da página. As flags são `d`, `g`, `i`, `m`, `s`, `u`, `v` e `y`, cada uma no máximo uma vez. `u` e `v` não podem juntas. Sem `g`, só a primeira correspondência entra. A substituição segue o JavaScript (`$&`, `$1`, `$<name>`) e nunca é executada como código. O padrão tem no máximo 2 000 caracteres, o texto 100 000, a substituição 10 000, e o resultado guarda no máximo 1 000 correspondências. Uma busca com mais de 200 milissegundos é interrompida. O exemplo encontra as portas em `port 8080 and port 443`.

O **Visualizador de Compose** (`/tools/compose`) lê um arquivo Compose e desenha os nomes dos serviços, as dependências, as redes e os volumes. Os mesmos nomes estão numa lista que o teclado alcança. Selecione um serviço para esmaecer o resto, e aumente, diminua ou redefina a vista. As formas curta e longa de `depends_on` e de volume são lidas. Um nome que não foi declarado aparece como referência não resolvida. Ciclos são listados. `include` não é aberto, `${VAR}` não é expandido, e caminhos de bind, valores de ambiente, comandos e segredos ficam fora do diagrama, do resumo e do download. Não fala com o Docker e não inicia nada. No máximo 80 serviços, 80 redes e 80 volumes. Copie ou baixe `relationships.txt`. O exemplo é `web` dependendo de `db`, os dois na rede `front` e no volume `pages`.

## Compartilhamento

O **Código QR** (`/tools/qr`) codifica um endereço `http` ou `https`. Digite o endereço ou escolha um serviço que você já cadastrou e use o endereço salvo dele. O endereço exato aparece antes de **Gerar código**. `javascript:`, outros esquemas, usuário ou senha, e nomes de consulta ou fragmento como `token`, `secret`, `password`, `api_key`, `access_token`, `auth`, `jwt`, `signature`, `sig`, `session` e `credential` são recusados. O endereço tem no máximo 2 000 caracteres. Quem tiver a imagem consegue ler o endereço. O Homora não abre, não testa e não encurta o link. Os módulos são escuros sobre uma margem branca nos dois temas. Baixe `qr.svg` ou `qr.png`. Editar o endereço remove a imagem anterior. O exemplo é `https://files.example/library`.

## O que estas ferramentas não fazem

Elas não descobrem hosts, não agendam tarefas, não implantam um arquivo Compose, não convertem JSON em YAML e não guardam trechos. Funcionam sem agente, integração ou Proxmox. Quem está de fora e a página de entrada não as veem.

[Leia a referência completa em inglês](/user-guide/tools).
