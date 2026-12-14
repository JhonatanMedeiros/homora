import type { PlaygroundMessageKey } from './messages.en';

export const playgroundPtBR: Record<PlaygroundMessageKey, string> = {
  'pg.badge': 'Playground simulado',
  'pg.badgeShort': 'Playground',
  'pg.regionLabel': 'Controles do Homora Playground',
  'pg.scenario': 'Cenário',
  'pg.scenarioSwitch': 'Trocar cenário',
  'pg.scenarioDescription':
    'Escolha um ponto de partida fictício. As edições ficam isoladas em cada cenário neste navegador.',
  'pg.scenarioWhatToTry': 'Experimente:',
  'pg.scenarioActive': 'Ativo',
  'pg.scenario.home-starter.name': 'Início Residencial',
  'pg.scenario.home-starter.summary':
    'Painel inicial enxuto com grupos Core e Media, favoritos fixados e um serviço mais lento.',
  'pg.scenario.home-starter.task':
    'Reordene um cartão, inspecione o gráfico de latência ou simule lentidão.',
  'pg.scenario.media-server.name': 'Servidor de Mídia',
  'pg.scenario.media-server.summary':
    'Pilha fictícia de streaming, música, fotos, livros e automação em duas páginas com widgets de integração.',
  'pg.scenario.media-server.task':
    'Organize as páginas de mídia e compare widgets em estado normal e vazio.',
  'pg.scenario.advanced-homelab.name': 'Homelab Avançado',
  'pg.scenario.advanced-homelab.summary':
    'Múltiplos hosts Proxmox, VMs/contêineres, dependências, widgets de integração e propostas de agente pendentes.',
  'pg.scenario.advanced-homelab.task':
    'Explore o mapa de hosts e revise uma proposta simulada de agente.',
  'pg.scenario.incident-simulation.name': 'Simulação de Incidente',
  'pg.scenario.incident-simulation.summary':
    'Queda ativa no Core DNS com armazenamento degradado, impacto em cascata, linha do tempo e alertas.',
  'pg.scenario.incident-simulation.task':
    'Acompanhe a linha do tempo do incidente e simule a recuperação.',
  'pg.scenario.monitoring.name': 'Monitoramento',
  'pg.scenario.monitoring.summary':
    'Estados mistos (disponível, degradado, indisponível, manutenção e desconhecido), sondas, heartbeats e capacidade.',
  'pg.scenario.monitoring.task':
    'Compare monitores, analise o histórico e simule mudanças de estado.',
  'pg.scenario.empty-dashboard.name': 'Painel Vazio',
  'pg.scenario.empty-dashboard.summary':
    'Ponto de partida limpo, sem serviços nem grupos criados, exibindo estados vazios honestos.',
  'pg.scenario.empty-dashboard.task': 'Crie sua própria página, grupo e serviço fictício do zero.',
  'pg.simulate': 'Simular monitoramento',
  'pg.simulateTitle': 'Controles de monitoramento simulado',
  'pg.simulateHint':
    'Estes controles atualizam o fluxo local de eventos no navegador imediatamente, sem disparar verificações reais de rede.',
  'pg.simulateService': 'Serviço alvo',
  'pg.simulateNoServices': 'Adicione um serviço primeiro para simular eventos de monitoramento.',
  'pg.simulateFail': 'Simular falha',
  'pg.simulateSlow': 'Simular lentidão',
  'pg.simulateRecover': 'Simular recuperação',
  'pg.simulateClockPause': 'Pausar relógio',
  'pg.simulateClockResume': 'Retomar relógio',
  'pg.simulateClockStep': 'Avançar +5m',
  'pg.simulateClockPaused': 'Relógio pausado',
  'pg.simulateClockRunning': 'Relógio ativo',
  'pg.simulateDoneFail': 'Falha simulada registrada para {name}.',
  'pg.simulateDoneSlow': 'Lentidão simulada registrada para {name}.',
  'pg.simulateDoneRecover': 'Recuperação simulada registrada para {name}.',
  'pg.tour': 'Tour guiado',
  'pg.tourRestart': 'Reiniciar tour',
  'pg.tourSkip': 'Pular tour',
  'pg.tourBack': 'Anterior',
  'pg.tourNext': 'Próximo',
  'pg.tourFinish': 'Concluir tour',
  'pg.tourProgress': 'Etapa {current} de {total}',
  'pg.tourTargetMissing':
    'Você já editou ou removeu o item sugerido — suas alterações foram preservadas. Use o botão abaixo para ir direto à tela.',
  'pg.tourGoThere': 'Ir para esta tela',
  'pg.tourStep.organize.title': '1. Organize seu painel',
  'pg.tourStep.organize.body':
    'Abra Serviços para reordenar cartões, criar grupos ou páginas e cadastrar serviços fictícios. Tudo fica salvo apenas neste navegador.',
  'pg.tourStep.incident.title': '2. Simule uma queda e inspecione a latência',
  'pg.tourStep.incident.body':
    'Use Simular monitoramento para provocar falha ou lentidão em um serviço e acompanhe o gráfico de latência e o incidente.',
  'pg.tourStep.map.title': '3. Explore o Mapa de Hosts',
  'pg.tourStep.map.body':
    'Troque para Homelab Avançado e abra o Mapa para visualizar hosts fictícios, VMs/contêineres e dependências.',
  'pg.tourStep.proposals.title': '4. Revise uma proposta de agente',
  'pg.tourStep.proposals.body':
    'Abra Agentes em Homelab Avançado para conferir o diff exato e aprovar ou rejeitar a proposta com revisão humana.',
  'pg.reset': 'Restaurar',
  'pg.resetScenario': 'Restaurar cenário atual',
  'pg.resetScenarioTitle': 'Restaurar {scenario}?',
  'pg.resetScenarioBody':
    'Restaura {scenario} para o estado inicial. Alterações feitas nos outros cenários continuam preservadas.',
  'pg.resetScenarioConfirm': 'Restaurar cenário',
  'pg.resetAll': 'Limpar todos os dados do Playground',
  'pg.resetAllTitle': 'Limpar todos os dados do Playground?',
  'pg.resetAllBody':
    'Remove todas as edições de cenários, aparência e preferências do Playground neste navegador e volta para o Início Residencial limpo. Preferências de uma instalação real do Homora não são afetadas.',
  'pg.resetAllConfirm': 'Limpar tudo',
  'pg.resetCancel': 'Cancelar',
  'pg.resetScenarioDone': 'Cenário restaurado ao estado inicial.',
  'pg.resetAllDone': 'Todos os dados do Playground foram limpos.',
  'pg.share': 'Copiar link',
  'pg.shareCopied':
    'URL canônica da página inicial do Playground copiada. Ao abrir em outro navegador, inicia no Início Residencial sem suas edições.',
  'pg.shareFailed': 'Não foi possível copiar o link.',
  'pg.install': 'Instalar o Homora',
  'pg.privacy': 'Privacidade e limites',
  'pg.privacyTitle': 'Simulação local no navegador e privacidade',
  'pg.privacyLocalOnly':
    'Tudo roda localmente no seu navegador com dados fictícios. Nenhuma sonda de rede, consulta DNS, credencial ou telemetria externa é enviada.',
  'pg.privacyFictional':
    'Use apenas nomes fictícios e endereços de exemplo (como *.example ou 192.0.2.x). Nunca informe senhas reais, tokens ou endereços da sua infraestrutura.',
  'pg.privacySharedDevice':
    'Suas alterações ficam salvas neste navegador para continuar depois. Em um dispositivo compartilhado, use "Limpar todos os dados do Playground" ao terminar.',
  'pg.privacyNoTransfer':
    'As configurações do Playground não podem ser exportadas nem transferidas para uma instalação real do Homora. Siga o guia de instalação para configurar o Homora localmente.',
  'pg.storageMemoryOnly': 'Somente em memória (salvamento indisponível)',
  'pg.storageMemoryDetail':
    'O armazenamento do navegador está bloqueado ou cheio. As alterações valem apenas para esta aba e não serão mantidas após recarregar.',
  'pg.storageCorrupted':
    'Os dados salvos do Playground estavam inválidos e foram restaurados para um estado limpo.',
  'pg.storageResetOtherTab':
    'Os dados do Playground foram limpos em outra aba. Esta aba foi restaurada para o Início Residencial.',
  'pg.limitNoticeTitle': 'Indisponível no Playground',
  'pg.limitSensitive':
    'Contas, credenciais, tokens MCP reais, pareamento de dispositivos, envio real de notificações, descoberta Docker, CSS customizado, envio de imagens e backup/exportação ficam desativados nesta simulação estática.',
  'pg.limitMonitoring':
    'Verificações e latências são geradas localmente pelo relógio simulado — nenhum host real é consultado.',
  'pg.limitIntegrations':
    'As integrações exibem snapshots locais (exemplos normais, vazios e indisponíveis) sem contatar serviços reais nem pedir credenciais.',
  'pg.limitAgents':
    'As propostas de agente são pré-roteirizadas localmente para testar a revisão humana sem emitir tokens nem conectar clientes MCP.',
  'pg.limitAppearance':
    'Tema, estilo da interface, cores de destaque, fundos incluídos e translucidez dos cartões funcionam localmente. CSS arbitrário e upload de arquivos ficam desativados no Playground.',
  'pg.serviceSimulatedNote':
    'Serviço simulado — aberturas externas estão desativadas no Playground. Use apenas dados fictícios.',
  'pg.close': 'Fechar',
};
