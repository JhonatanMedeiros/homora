---
description: 'Experimente o Homora localmente no navegador com serviços simulados, monitoramento, mapa de hosts e propostas de agentes.'
---

# Playground do Homora

O Playground do Homora é uma versão estática independente da interface web do Homora que roda
inteiramente no navegador. Você pode explorar o painel, organizar cards e páginas, simular quedas e
lentidões, inspecionar um mapa de hosts Proxmox simulado e revisar propostas roteirizadas de agentes
sem instalar Docker, configurar banco de dados ou criar uma conta.

> **Estado:** Este repositório gera e pré-visualiza o Playground estático localmente. Nenhuma URL
> pública hospedada é anunciada aqui ainda; mantenedores podem seguir o
> [guia de publicação do Playground (em inglês)](/maintainers/playground-publishing) ao publicar um
> artefato estático.

## Executar ou pré-visualizar localmente

A partir de um clone do repositório (usando as versões de Node e pnpm definidas em `.nvmrc` e
`package.json`):

```bash
# Servidor interativo de desenvolvimento
bun run playground:dev

# Build estático reproduzível (gera apps/playground/dist/)
bun run playground:build

# Prévia local dos arquivos estáticos em http://127.0.0.1:4175/
bun run playground:preview
```

### Pré-visualizar em um subcaminho

O Playground suporta execução em um caminho diferente da raiz, como `/homora-demo/`:

```bash
PLAYGROUND_BASE=/homora-demo/ bun run playground:build
bun run playground:preview --base /homora-demo/
```

Toda a navegação interna ocorre em memória e os ícones de marca empacotados respeitam
`PLAYGROUND_BASE`, permitindo recarregar a página em qualquer servidor estático simples sem regras
de reescrita.

## Os seis cenários

O Playground abre diretamente no cenário **Início Residencial**, sem tela de login ou modal
bloqueante. Use o seletor de cenários na barra do Playground para alternar entre seis presets
isolados:

| Cenário                    | Estado inicial                                                                                                                                           | Tarefa sugerida                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **Início Residencial**     | Seis serviços domésticos, um deles lento (`Immich`) com incidente resolvido e widget de relógio                                                          | Abrir detalhes do `Immich`, reorganizar cards ou páginas, ou simular uma falha e recuperação    |
| **Servidor de Mídia**      | Jellyfin, Jellyseerr, Sonarr, Radarr, Lidarr, Bazarr, Sabnzbd e qBittorrent com widget do Jellyfin                                                       | Simular uma queda no `Jellyfin`, observar o impacto no `Jellyseerr` e adicionar um card próprio |
| **Homelab Avançado**       | Duas páginas, hosts Proxmox simulados (`pve-atlas`, `pve-borealis`), widgets do Pi-hole e DNS reserva indisponível, e duas propostas pendentes de agente | Abrir o Mapa de Hosts para ver dependências e revisar as propostas em **Agentes**               |
| **Simulação de Incidente** | Queda ativa no `Core DNS` com impacto em cascata, janela de manutenção ativa e linha do tempo de incidentes                                              | Inspecionar o incidente aberto e acionar a recuperação do `Core DNS`                            |
| **Monitoramento**          | Verificações multiprotocolo (HTTP, TCP, DNS, TLS, palavra-chave, JSON), sondas, heartbeats, um serviço propositalmente sem medição e histórico de 7 dias | Explorar gráficos de latência, sondas e heartbeats e comparar lentidão com falha                |
| **Painel Vazio**           | Zero serviços, zero incidentes e estados vazios honestos em todo o painel                                                                                | Criar o primeiro serviço e confirmar que ele começa em `Sem medição`, sem histórico fabricado   |

Cada cenário guarda suas edições separadamente no navegador. Trocar de cenário nunca apaga mudanças
feitas em outro cenário.

## Privacidade, persistência e dispositivos compartilhados

- **Simulação somente no navegador:** Todas as requisições são atendidas em memória no próprio
  navegador. O Playground nunca testa hosts reais da rede, nunca consulta URLs digitadas, não busca
  favicons ou feeds de versões externos e não envia telemetria.
- **Use apenas dados fictícios:** Informe nomes de exemplo e endereços reservados (como `*.example`
  ou `192.0.2.x`). Nunca informe senhas reais, tokens de API ou endereços privados da sua rede.
- **Persistência local no navegador:** As edições e o cenário ativo são salvos sob o namespace
  isolado `homora-playground:v1:` no armazenamento do navegador, permitindo retomar a exploração sem
  afetar chaves de uma instalação real do Homora. Se o armazenamento estiver indisponível ou cheio,
  o Playground alterna para modo somente em memória com aviso visível.
- **Limpeza em dispositivos compartilhados:** Use **Restaurar** na barra do Playground para
  **Restaurar cenário atual** ao estado inicial ou **Limpar todos os dados do Playground** para
  apagar todos os registros salvos no navegador.
- **Compartilhamento por link canônico:** **Copiar link** copia a URL limpa do Playground, sem
  parâmetros de consulta, hash ou suas edições locais. Quem abrir esse link inicia em um **Início
  Residencial** limpo.

## O que é simulado e o que fica desativado

O Playground reutiliza a interface real e os contratos do Homora, mantendo limites claros para
recursos que dependem de um backend self-hosted:

- **Simulado localmente:** CRUD de serviços, grupos, páginas e widgets; ordenação por arrastar e
  soltar; tema, cor de destaque e fundos incluídos; simulação de falhas, lentidões, recuperações e
  controle do relógio; fixtures de integrações (Proxmox, Pi-hole, Jellyfin, Uptime Kuma e AdGuard
  Home, incluindo estados vazios e indisponíveis); Mapa de Hosts e dependências; aprovação e
  rejeição de propostas roteirizadas de agentes com detecção de conflitos; tour guiado opcional,
  pulável e reiniciável.
- **Desativado no Playground:** Autenticação e sessões reais, verificações de rede e integrações
  reais, formulários de credenciais, criação de tokens MCP reais, descoberta Docker, entrega real de
  alertas (SMTP/Telegram/Discord/ntfy/webhooks), pareamento de celular e relógio, CSS personalizado,
  upload de imagens de fundo e exportação ou importação de configuração.

## Passar para uma instalação real do Homora

As configurações feitas no Playground ficam apenas no navegador e não podem ser exportadas nem
transferidas para uma instalação real do Homora. Quando quiser rodar o Homora na sua própria máquina
com monitoramento real, banco SQLite, credenciais criptografadas e agentes MCP, siga
[Comece por aqui](getting-started.md).
