<div align="center">

# Homora

**Uma página inicial self-hosted para o seu homelab: organize seus serviços, veja o que está no ar e deixe agentes de IA ajudarem sem entregar as chaves a eles.**

[Início rápido](#início-rápido) · [Recursos](#recursos) · [Capturas de tela](#um-olhar-mais-de-perto) · [Casos de uso](#casos-de-uso) · [Documentação](#documentação) · [English](README.md)

![Painel do Homora no tema escuro](docs/screenshots/dashboard-dark.png)

</div>

> **Estado: versão inicial, desenvolvida com foco local.** Hoje o Homora é útil como painel com monitoramento, mas
> ainda não é um produto pronto para ficar exposto na internet. Este README separa o que existe do que é apenas
> planejado; veja [O que ainda não está disponível](#o-que-ainda-não-está-disponível).
>
> As capturas de tela deste repositório vêm de uma instalação de demonstração com dados sintéticos
> ([como são feitas](docs/screenshots/README.md)).
>
> **Nota sobre o idioma:** a interface oferece inglês e português do Brasil. O site de documentação inclui
> guias em português; as referências técnicas detalhadas permanecem em inglês.

Aliases curtos opcionais como `/go/plex` exigem login; alterar ou reutilizar um alias afeta favoritos antigos.

## Por que o Homora

A maioria dos homelabs acaba com uma dúzia de interfaces web em uma dúzia de portas. O Homora dá a elas uma porta de
entrada única e responde à pergunta que você realmente tem quando algo parece errado: **o que caiu, desde quando e por quê?**

- **Útil sozinho.** Não exige Proxmox, conta em nuvem nem agente de IA. Todo o resto é opcional.
- **Monitoramento embutido.** Cada card é verificado periodicamente, com latência, histórico de disponibilidade,
  incidentes, janelas de manutenção e alertas.
- **Agentes propõem, você decide.** Conecte um agente de IA por MCP com tokens restritos e revogáveis. Ele pode sugerir
  cards, grupos e widgets, mas nada muda até você aprovar a proposta exata, e cada passo fica registrado.
- **Local e privado.** SQLite no seu disco, logos servidos localmente, relatórios de erro desligados até você
  [ativá-los](docs/pt-BR/user-guide/accounts-and-security.md#relatórios-de-erro) e credenciais criptografadas em repouso.
- **Traga sua configuração.** Importe configurações compatíveis com pré-visualização e exporte para YAML ou JSON quando quiser.

## Início rápido

O Homora é publicado no GHCR como uma única imagem multiarquitetura (`linux/amd64` e `linux/arm64`), então você não
precisa clonar nem compilar o repositório.

Salve este `compose.yml` e execute `docker compose up -d`:

```yaml
services:
  backend:
    image: ghcr.io/jhonatanmedeiros/homora:latest
    ports:
      - '127.0.0.1:8080:8080'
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

Abra <http://localhost:8080>, crie a conta de administrador (um nome, um e-mail usado apenas como nome de acesso e uma
senha de pelo menos 8 caracteres) e clique em **Adicionar primeiro serviço**. Seus dados ficam no volume Docker
`homora-data` e a porta fica ligada a `127.0.0.1` por padrão. Fixe uma tag de release como
`ghcr.io/jhonatanmedeiros/homora:<versão>` quando precisar de atualizações reproduzíveis, ou compile a partir do código
com `git clone` e `docker compose up -d --build` (veja [Instalação e atualizações](docs/pt-BR/user-guide/deployment.md)).

> **Não exponha o Homora a uma rede que você não controla.** Até a primeira conta existir, qualquer pessoa que alcance a
> porta pode criá-la; por isso faça a configuração inicial na própria máquina. Leia
> [Instalação e atualizações](docs/pt-BR/user-guide/deployment.md) antes de colocar um proxy reverso na frente.

Primeira vez por aqui? Siga [Primeiros passos](docs/pt-BR/user-guide/getting-started.md), um
roteiro de dez minutos do primeiro card ao primeiro alerta, ou gere e visualize localmente o
[Playground do Homora](docs/pt-BR/user-guide/playground.md) no navegador com seis cenários simulados
(`bun run playground:build && bun run playground:preview`).

## Recursos

### Ver e navegar

- **Um Início que responde "está tudo bem?"** com o que precisa de atenção, causas prováveis, disponibilidade,
  latência, próximas manutenções e os serviços fixados a um clique. **Serviços** e **Manutenção** ficam ao lado.
- **A mesma navegação em todo lugar:** barra de ícones em telas maiores e barra inferior no celular.

### Organizar

- **Grupos, páginas e cards** com ordenação por arrastar e soltar, de 1 a 6 colunas por grupo, abas para páginas
  (teclas `1` a `9`) e tags para filtrar.
- **Dois layouts:** lista densa ou cards detalhados, com descrição e barras de disponibilidade. Visões Grupo, Host e Mapa.
- **Ícones do seu jeito:** emoji, ícone embutido, um dos **164 logos** incluídos (`brand:plex`, servidos localmente) ou
  uma URL de imagem, com o logo sugerido a partir do nome.
- **Paleta de comandos** (`Ctrl K` ou `/`) para ir a qualquer card, filtrar com `status:down` ou `group:Media` e chegar a
  qualquer configuração.
- **Modo TV:** rotação em tela cheia para tablets de parede e monitores, com perfis locais, avisos de
  incidentes, agendamento e privacidade de apresentação ([guia](docs/pt-BR/user-guide/tv-mode.md); só em
  dispositivos confiáveis, pois usa a sua sessão).
- **Visual pessoal:** Estúdio de temas com prévia ao vivo, temas locais, aparência por página, papéis de parede
  agendados, seus próprios ícones, grade de status e tabela, e CSS personalizado (com modo seguro). Temas claro e escuro,
  em inglês e português do Brasil.

### Monitorar

- **Sete tipos de verificação:** HTTP(S), ping, TCP, DNS, validade do certificado TLS, palavra-chave na página e um valor
  em uma resposta JSON.
- **Status honesto.** No ar, Fora do ar, Degradado, Manutenção ou Aguardando, com latência e o motivo da falha.
- **Histórico que responde perguntas:** disponibilidade de 24 horas a 90 dias, gráficos de latência (p50 e p95), mapa de
  calor, registro de incidentes, tempo médio de recuperação e meta de 99,9%.
- **Alertas sem ruído:** limites antes de abrir um incidente e notificações por Telegram, ntfy, Discord ou webhook.
- **Janelas de manutenção** que pausam as verificações e mantêm o trabalho planejado fora das estatísticas.
- **Página pública de status** (desativada por padrão): um `/status` mínimo, somente leitura, que nunca expõe URLs nem
  detalhes internos.

### Entender a sua rede

- **Área de Rede:** dispositivos, Wi-Fi por ponto de acesso, tráfego das interfaces, verificações da internet e uma linha
  do tempo das mudanças, lidos de TP-Link Omada, OpenWrt, MikroTik, UniFi Network ou OPNsense. O que cada um informa varia.
- **Topologia, impacto de falhas e planta da casa:** como tudo se liga, o que uma falha pode levar junto e por quê, e uma
  estimativa do sinal de Wi-Fi por cômodo. Tudo pode ser preenchido à mão, sem nenhuma integração.
- **Somente leitura e privado:** dispositivos individuais só são coletados depois que você liga isso em uma conexão. Veja
  [o guia](docs/pt-BR/user-guide/inventory.md#dispositivos-de-rede).

### Conectar

- **Integrações somente leitura** ([20 no total](#integrações-compatíveis)) exibidas como **widgets dentro dos cards e nas
  páginas**. Uma conexão com falha nunca afeta os outros cards.
- **Widgets sem conexão:** relógio, calendário, contagem regressiva, notas, clima, RSS e resumos de monitoramento. Veja a
  [galeria de widgets](docs/pt-BR/user-guide/widget-gallery.md).
- **Mapa serviço-host:** vincule um card à VM ou ao contêiner em que ele roda, registre dependências e veja o que pode ser
  afetado quando um host cai. O Homora nunca escreve no Proxmox.
- **Descoberta Docker:** sugere cards a partir de labels de contêineres, localmente ou em hosts remotos. Nada é
  adicionado sem a sua revisão.
- **Estado dos containers Docker:** um widget opcional e somente leitura mostra containers com healthcheck falhando,
  reiniciando ou mortos, localmente ou em hosts remotos.

### Delegar a agentes de IA, com segurança

- **Servidor MCP** por stdio local ou Streamable HTTP sem estado, para Claude Code, Codex, Claude Desktop, Cursor e VS
  Code.
- **Tokens restritos e revogáveis.** Conceda só o necessário; tokens existentes nunca ganham escopos novos sozinhos.
- **Propostas, não ações.** Você vê o diff exato, aprova ou rejeita, e ela expira se for ignorada. Agentes nunca veem
  credenciais e não escrevem em infraestrutura externa.
- **Trilha de auditoria completa** na página Atividade.

Todos os escopos e ferramentas estão no [inventário de capacidades](docs/agent-capabilities.md).

### Seus dados são seus

- **Importe** do Homora, do Homepage (`services.yaml`, `bookmarks.yaml`) e do Dashy (`conf.yml`) com uma pré-visualização
  que não grava nada até você confirmar. **Exporte** para YAML ou JSON.
- **Scripts de backup e restauração**, migrações SQLite transacionais e imagens multiarquitetura (`linux/amd64`,
  `linux/arm64`).
- **Opções de acesso:** senha, verificação em duas etapas opcional (TOTP com códigos de recuperação), passkeys e um provedor OpenID Connect opcional.

## Um olhar mais de perto

<table>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/dashboard-cards.png"><img src="docs/screenshots/dashboard-cards.png" alt="Layout de cards com descrições e barras de disponibilidade de 24 horas"></a>
      <br><b>Layout de cards.</b> Descrições, barras de 24 horas e latência de relance.
    </td>
    <td width="50%">
      <a href="docs/screenshots/dashboard-light.png"><img src="docs/screenshots/dashboard-light.png" alt="Painel no tema claro"></a>
      <br><b>Tema claro.</b> Um tema claro completo, não um improviso.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/command-palette.png"><img src="docs/screenshots/command-palette.png" alt="Paleta de comandos filtrando serviços fora do ar"></a>
      <br><b>Paleta de comandos.</b> Busca, filtros como <code>status:down</code> e navegação rápida.
    </td>
    <td width="50%">
      <a href="docs/screenshots/service-detail.png"><img src="docs/screenshots/service-detail.png" alt="Detalhe do serviço com disponibilidade, gráfico de latência e incidentes"></a>
      <br><b>Detalhe do serviço.</b> Disponibilidade por período, percentis de latência, incidentes e motivos de falha.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/service-form-monitoring.png"><img src="docs/screenshots/service-form-monitoring.png" alt="Formulário do serviço na aba Monitoramento com sete métodos de verificação"></a>
      <br><b>Métodos de verificação.</b> HTTP(S), ping, TCP, DNS, TLS, palavra-chave e JSON.
    </td>
    <td width="50%">
      <a href="docs/screenshots/agents.png"><img src="docs/screenshots/agents.png" alt="Página de agentes com uma proposta pendente para revisar"></a>
      <br><b>Propostas de agentes.</b> Revise a mudança exata antes de qualquer aplicação.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/public-status.png"><img src="docs/screenshots/public-status.png" alt="Página pública de status, somente leitura, com barras de 90 dias"></a>
      <br><b>Página pública de status.</b> Opcional, somente leitura e limitada ao que você marcar como público.
    </td>
    <td width="50%">
      <a href="docs/screenshots/integrations.png"><img src="docs/screenshots/integrations.png" alt="Página de integrações com uma conexão Proxmox e a descoberta Docker"></a>
      <br><b>Integrações.</b> Conexões, widgets de cards e descoberta Docker em um só lugar.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/host-view.png"><img src="docs/screenshots/host-view.png" alt="Visão Host agrupando serviços por convidado do Proxmox"></a>
      <br><b>Visão Host.</b> Serviços agrupados pelo convidado em que rodam, com o impacto de dependências com falha.
    </td>
    <td width="50%">
      <a href="docs/screenshots/host-map.png"><img src="docs/screenshots/host-map.png" alt="Mapa de nós, convidados e serviços"></a>
      <br><b>Mapa de serviços.</b> Veja o que roda onde e o que um convidado parado leva junto.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/screenshots/organize-mode.png"><img src="docs/screenshots/organize-mode.png" alt="Modo organizar com Adicionar serviço, menu da linha para editar, remover ou mover, e alças de arrastar"></a>
      <br><b>Modo organizar.</b> Adicione, edite, remova, reordene ou mova serviços, tudo em Serviços.
    </td>
    <td width="50%">
      <a href="docs/screenshots/settings-appearance.png"><img src="docs/screenshots/settings-appearance.png" alt="Configurações de aparência com cores de destaque e fundos de página"></a>
      <br><b>Deixe com a sua cara.</b> Cores de destaque, fundos, translucidez e CSS personalizado.
    </td>
  </tr>
</table>

**Integrações e widgets.** Leituras ao vivo das ferramentas que você já usa, além de relógios, notas, clima e resumos de
monitoramento. [Veja a galeria de widgets](docs/pt-BR/user-guide/widget-gallery.md).

<a href="docs/pt-BR/user-guide/widget-gallery.md"><img src="docs/screenshots/widgets-gallery-integrations.png" alt="Widgets de Pi-hole, Proxmox, Tailscale, Healthchecks e outras integrações"></a>

O Homora é responsivo e também funciona no celular:

<p align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="Painel do Homora no celular" width="260">
</p>

## Casos de uso

Substituir um mural de favoritos, saber quando algo quebra antes da sua família, manter um cluster Proxmox à vista,
adicionar o que você já roda no Docker ou deixar um assistente de IA arrumar o painel. O passo a passo de cada um está em
[Use cases](docs/user-guide/use-cases.md) (em inglês).

## Integrações compatíveis

Proxmox VE · Jellyfin · Home Assistant · Uptime Kuma · AdGuard Home · Pi-hole · Speedtest Tracker · Portainer ·
NetBird · Tailscale · Cloudflare · Healthchecks · Coolify · TP-Link Omada · OpenWrt · Beszel · Frigate · MikroTik · UniFi Network · OPNsense

Todas são **somente leitura**. Proxmox VE, Uptime Kuma, Coolify, Cloudflare, Tailscale e TP-Link Omada foram validadas
com instalações reais; as demais, com mocks e respostas de exemplo. Speedtest Tracker, OpenWrt, MikroTik, UniFi Network
e OPNsense também rodaram como software real em ambiente virtual, sem hardware. Veja
a [referência de integrações](docs/integrations.md#integration-status) e [como escrever uma](docs/adapters.md).

## Seguro por projeto

- Credenciais **criptografadas em repouso**, nunca devolvidas ao navegador, a clientes MCP ou aos logs.
- **Política de destino:** loopback e faixas especiais são sempre bloqueados, e endereços da LAN só são monitorados quando
  você permite, serviço a serviço.
- Cookies `HttpOnly` e `SameSite=Strict`, origem verificada nas escritas e limite de tentativas de acesso.
- Agentes **não têm ações sobre a infraestrutura**, apenas propostas revisáveis.
- A página de status vem fechada por padrão e expõe só nome, grupo, estado e disponibilidade.

Leia a [política de segurança](SECURITY.md) e o [modelo de arquitetura e segurança](docs/architecture.md).

## O que ainda não está disponível

acesso multiusuário, e uma configuração validada para expor o Homora fora da sua rede (apenas um proxy reverso
HTTPS em rede privada foi validado, uma vez). Das integrações, só as seis citadas acima foram validadas com instalações reais; as demais ainda precisam dessa validação. O plano
está em [docs/strategy.md](docs/strategy.md) e [docs/evolution.md](docs/evolution.md).

## Documentação

Leia online em **[homora-dash.vercel.app](https://homora-dash.vercel.app)** ou execute o site localmente com `bun run docs:dev`; consulte a [configuração e hospedagem](docs/maintainers/documentation.md).

O site inclui guias em português e referências detalhadas em inglês.

**Guia do usuário**

| Guia                                                                              | O que cobre                                                                                     |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [Getting started](docs/user-guide/getting-started.md)                             | Instalação, primeiro acesso, seu primeiro card e onde fica cada coisa.                          |
| [Dashboard](docs/user-guide/dashboard.md)                                         | Navegação, Início, Serviços, Manutenção, busca, atalhos e detalhes de serviço.                  |
| [Ferramentas](docs/pt-BR/user-guide/tools.md)                                     | Calculadoras e formatadores locais. O que você digita não é enviado nem salvo.                  |
| [Services and monitoring](docs/user-guide/services-and-monitoring.md)             | Campos do card, tipos de verificação, limites, incidentes, disponibilidade, manutenção e hosts. |
| [Notifications and status page](docs/user-guide/notifications-and-status-page.md) | Telegram, ntfy, Discord, webhooks e a página pública de status.                                 |
| [Integrations and widgets](docs/user-guide/integrations-and-widgets.md)           | Conexões, widgets de card, widgets de página e a barra superior.                                |
| [Docker discovery](docs/user-guide/docker-discovery.md)                           | Labels, agentes remotos e o proxy Docker restrito.                                              |
| [AI agents and MCP](docs/user-guide/agents-and-mcp.md)                            | Tokens, escopos, propostas, revisão e configuração dos clientes.                                |
| [Appearance and personalization](docs/user-guide/appearance.md)                   | Temas, cores de destaque, fundos, CSS personalizado e modo seguro.                              |
| [Import, export and backup](docs/user-guide/import-export-backup.md)              | Importar, exportar, fazer backup e restaurar.                                                   |
| [Accounts and security](docs/user-guide/accounts-and-security.md)                 | Sessões, verificação em duas etapas, passkeys e recuperação de conta.                           |
| [Deployment and upgrades](docs/user-guide/deployment.md)                          | Docker, proxy reverso HTTPS, variáveis de ambiente e atualizações.                              |
| [Apps de celular e relógio](docs/pt-BR/user-guide/phone-and-watch.md)             | Apps de status para Android e Wear OS, compilados a partir de `clients/`.                       |
| [Use cases](docs/user-guide/use-cases.md)                                         | Receitas passo a passo para objetivos comuns de homelab.                                        |

**Referência e projeto**

- [Glossário](GLOSSARY.md) · [Produto](docs/product.md) · [Arquitetura e segurança](docs/architecture.md) · [Padrões de engenharia](docs/standards.md)
- [Referência de integrações](docs/integrations.md) · [Como escrever uma integração](docs/adapters.md) · [Inventário de capacidades dos agentes](docs/agent-capabilities.md) · [Demonstração de agentes em dez minutos](docs/agent-demo.md)
- [Estratégia do produto](docs/strategy.md) · [Plano de entrega](docs/plan.md) · [Plano de evolução](docs/evolution.md) · [Registros de decisão](docs/decisions)
- [Orientações para agentes de IA](AGENTS.md) · [Como contribuir](CONTRIBUTING.md) · [Política de segurança](SECURITY.md)

## Desenvolvimento

Instale a versão do Bun fixada em [`.bun-version`](.bun-version). Veja [como preparar o ambiente e migrar um checkout que usava pnpm](docs/pt-BR/contributing.md#preparar-o-ambiente).

```bash
bun install --frozen-lockfile
bun run dev
```

Abra <http://localhost:5173>. O Vite encaminha `/api` ao backend Fastify na porta 3000. O `bun run dev` usa o banco isolado
`data/homora-dev.sqlite` e cria serviços de exemplo na primeira execução; a primeira execução ainda exige criar uma conta
de administrador. Os endereços de exemplo são ilustrativos e o monitoramento de rede privada não está ativado para eles.

O monorepo usa Bun e Turborepo. O frontend usa React, Vite, Tailwind CSS e shadcn/ui. O backend roda Fastify, TypeScript e Drizzle ORM com SQLite no Bun. Rode `bun run check` (lint, formatação, tipos e testes) e
`bun run build` antes de enviar mudanças. Os commits seguem Conventional Commits (`feat: ...`), validados por Husky e
Commitlint. Veja [CONTRIBUTING.md](CONTRIBUTING.md) e [docs/standards.md](docs/standards.md).

Rotas: o resumo do Início é `/`, os cartões `/services`, as manutenções `/maintenance`, a conta `/account` e o acesso
`/login`. As seções de gestão são `/manage/probes`, `/manage/integrations`,
`/manage/agents`, `/manage/activity` e `/manage/settings`, os formulários de serviço são `/manage/services/new` e
`/manage/services/:id/edit`, e a página de detalhes de um serviço é `/services/:id`. Ao hospedar o frontend separadamente,
configure o servidor para devolver `index.html` nessas rotas.

## Contribuir

Relatos de bugs, ideias e pull requests são bem-vindos. Comece por [CONTRIBUTING.md](CONTRIBUTING.md); integrações e
widgets têm um [guia próprio](docs/adapters.md), que vale igualmente para pessoas e agentes de IA.

## Licença

[MIT](LICENSE). As licenças de terceiros estão resumidas em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
