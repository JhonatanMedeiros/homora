# Instalação e atualizações

O Homora foi projetado para uso em uma máquina ou rede sob seu controle. O acesso direto pela internet não é suportado.

## Instalar com Docker

### Usar a imagem publicada

As imagens de release são publicadas no GHCR para `linux/amd64` e `linux/arm64`, então você pode rodar o Homora sem
clonar nem compilar o repositório.

Salve este `compose.yml` e execute `docker compose up -d`:

```yaml
services:
  backend:
    image: ghcr.io/jhonatanmedeiros/homora:latest
    ports:
      - '${HOMORA_BIND_IP:-127.0.0.1}:8080:8080'
    volumes:
      - homora-data:/app/data
    restart: unless-stopped

volumes:
  homora-data:
```

Ou execute diretamente com `docker run`:

```bash
docker run -d --name homora --restart unless-stopped \
  -p 127.0.0.1:8080:8080 -v homora-data:/app/data \
  ghcr.io/jhonatanmedeiros/homora:latest
```

Em um clone do repositório, você também pode usar o `compose.release.yml` (que já declara todas as variáveis de ambiente
suportadas) com uma versão fixa:

```bash
HOMORA_VERSION=<versão> docker compose -f compose.release.yml up -d
```

Acesse <http://localhost:8080> e crie a conta administradora. Por padrão, a porta é vinculada a `127.0.0.1` e os dados
ficam no volume `homora-data`. Faça a primeira configuração na própria máquina: antes de criar a conta, qualquer pessoa
com acesso à porta pode criá-la.

- A imagem reúne interface e backend; o agente remoto de descoberta Docker é opcional e publicado separadamente em
  `ghcr.io/jhonatanmedeiros/homora-discovery-agent` (veja [Descoberta Docker](docker-discovery.md#hosts-remotos)).
- A tag `latest` muda a cada release estável: fixe uma versão explícita (`ghcr.io/jhonatanmedeiros/homora:<versão>`)
  quando precisar de reprodutibilidade.
- Para usar um diretório do host em vez de um volume Docker, garanta permissão de escrita para o usuário sem privilégios
  do contêiner (UID 1000) e nunca o torne público.

### Compilar a partir do código-fonte

Para compilar a imagem localmente em vez de baixar do GHCR:

```bash
git clone https://github.com/JhonatanMedeiros/homora.git
cd homora
docker compose up -d --build
```

## Rede privada

O acesso pela própria máquina é o cenário padrão. HTTP de outros dispositivos não é suportado. Para acesso por outros dispositivos na rede privada, use um proxy reverso HTTPS e configure as origens e proxies confiáveis conforme o [guia completo em inglês](/user-guide/deployment). O proxy não deve remover nem substituir os cabeçalhos de segurança do Homora (`X-Frame-Options`, `Content-Security-Policy`, `X-Content-Type-Options` e `Referrer-Policy`), que impedem outros sites de carregar o Homora dentro de um frame. Esse arranjo foi validado uma vez com nginx local e certificado próprio; não torna a exposição pública segura.

A imagem combinada configura `HOMORA_TRUST_PROXY=127.0.0.1` para o nginx incluído, que substitui
`X-Forwarded-For`; o backend escuta apenas no loopback do contêiner. Em um backend separado,
`HOMORA_TRUST_PROXY` aceita uma lista de IPs e redes CIDR de proxies separados por vírgulas (por exemplo,
`127.0.0.1,10.0.0.0/8`). Ausente, vazio ou `false` ignora endereços encaminhados. `true` confia em todos
os clientes por compatibilidade e permite que qualquer cliente escolha seu endereço se alcançar o backend.
Prefira uma lista explícita de proxies confiáveis e garanta que eles definam `X-Forwarded-For` com segurança.
`HOMORA_TRUSTED_PROXY` configura separadamente o proxy externo confiável pelo nginx da imagem combinada.

## Atualizar

1. Faça e teste um [backup](import-export-backup.md).
2. Atualize a tag da imagem no seu `compose.yml` (ou o `HOMORA_VERSION` com `compose.release.yml`), ou faça `git pull`
   se estiver compilando do código-fonte.
3. Baixe e recrie o contêiner com `docker compose pull && docker compose up -d` (ou `docker compose up -d --build` em
   compilação local). O volume é preservado e as migrações são executadas na inicialização.

Não há downgrade automático. Em caso de falha, preserve o volume original e restaure o backup em uma cópia de trabalho. Para voltar atrás depois de atualizar, restaure o backup feito antes e execute a imagem da versão anterior com essa cópia; o que foi registrado depois do backup, como o [conhecimento](knowledge.md), não é levado de volta. O [guia completo em inglês](/user-guide/deployment) inclui instruções para o proxy e a migração da instalação antiga de dois contêineres.
