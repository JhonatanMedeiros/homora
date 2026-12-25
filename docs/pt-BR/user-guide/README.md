# Guia do usuário do Homora

Este guia reúne orientações em português para instalar, usar e administrar o Homora. As páginas apresentam os fluxos principais; os links para a versão em inglês em cada página levam à referência detalhada. As capturas mostram dados fictícios.

## Comece aqui

- [Primeiros passos](getting-started.md): instalação e primeiro serviço.
- [Playground](playground.md): simulação estática no navegador com seis cenários prontos.
- [Casos de uso](use-cases.md): ideias para organizar e monitorar seu ambiente.

## Usando o Homora

- [Dashboard](dashboard.md), [serviços e monitoramento](services-and-monitoring.md), [ferramentas](tools.md).
- [Alertas e página de status](notifications-and-status-page.md).
- [Conhecimento e procedimentos](knowledge.md).
- [Inventário físico](inventory.md): equipamentos, racks, endereços, energia, diagramas e etiquetas.
- [Integrações e widgets](integrations-and-widgets.md), [galeria de widgets](widget-gallery.md), [descoberta Docker](docker-discovery.md).
- [Agentes de IA e MCP](agents-and-mcp.md), [aparência](appearance.md).
- [Modo TV](tv-mode.md): telas de parede, perfis, incidentes e privacidade.
- [Apps de celular e relógio](phone-and-watch.md).

## Administração

- [Instalação e atualizações](deployment.md), [importação, exportação e backup](import-export-backup.md).
- [Conta e segurança](accounts-and-security.md), [logs e verificação de saúde](logs.md).

Execute comandos `bun run …` em um clone do código-fonte. Para instalações com Docker Compose, use os exemplos com `docker compose exec backend …` de cada guia.
Em imagens publicadas antes da migração para Bun, use `node` no lugar de `bun` dentro do contêiner.

O Homora pode ser usado sem Proxmox ou agente de IA. Recursos experimentais e limitações de validação são identificados nos guias.

Alguns recursos têm um selo de maturidade na interface. **Beta** indica recursos disponíveis para o uso cotidiano, com
validação limitada. **Experimental** identifica fluxos que ainda precisam ser validados em ambientes reais. No seletor
de integrações, esses selos aparecem ao lado do nome da integração, e o cartão também mostra o estado da conexão.
