import type { en } from './traffic.en';

export const ptBR: Record<keyof typeof en, string> = {
  'nettraffic.title': 'Tráfego',
  'nettraffic.hint':
    'Taxas médias e totais a partir dos contadores de bytes do seu roteador. Não é um teste de velocidade.',
  'nettraffic.loadError': 'Não foi possível ler as fontes de tráfego.',
  'nettraffic.noSourceTitle': 'Sem fonte para esta visão',
  'nettraffic.noSource':
    'Nenhuma conexão aqui informa contadores de interface. Uma conexão OpenWrt, MikroTik ou OPNsense informa. Uma conexão UniFi informa depois que as leituras não documentadas são ligadas. Testes de velocidade medem o que o seu link consegue, não o que o está usando agora.',
  'nettraffic.addConnection': 'Gerenciar integrações',
  'nettraffic.speedTests': 'Histórico de testes de velocidade',
  'nettraffic.off':
    'O registro está desligado. Ligue para ver quanto cada interface recebe e envia ao longo do tempo.',
  'nettraffic.stopped': 'O registro está desligado. O que foi registrado fica até expirar.',
  'nettraffic.unsupported': 'Não é mais possível ler o tráfego desta conexão.',
  'nettraffic.waiting': 'Aguardando a primeira leitura.',
  'nettraffic.start': 'Começar a registrar',
  'nettraffic.startNamed': 'Começar a registrar: {name}',
  'nettraffic.startTitle': 'Registrar o tráfego de {name}?',
  'nettraffic.startHint':
    'O Homora vai ler os contadores de bytes das interfaces desta conexão cerca de uma vez por minuto. Guarda totais por minuto por 24 horas, a cada 5 minutos por 7 dias e por hora por 90 dias. Nenhum cliente é identificado. Você pode parar e apagar quando quiser.',
  'nettraffic.stop': 'Parar de registrar',
  'nettraffic.stopNamed': 'Parar de registrar: {name}',
  'nettraffic.stopTitle': 'Parar de registrar o tráfego de {name}?',
  'nettraffic.stopHint': 'O que já foi registrado fica até expirar.',
  'nettraffic.alsoErase': 'Apagar também o tráfego registrado desta conexão',
  'nettraffic.erase': 'Apagar histórico',
  'nettraffic.eraseNamed': 'Apagar o histórico de tráfego: {name}',
  'nettraffic.eraseTitle': 'Apagar o tráfego registrado de {name}?',
  'nettraffic.eraseHint': 'Não é possível recuperar.',
  'nettraffic.saveError': 'Não foi possível salvar a configuração de tráfego.',
  'nettraffic.interfaceNamed': 'Interface de {name}',
  'nettraffic.periodNamed': 'Período do tráfego de {name}',
  'nettraffic.period.1h': '1 h',
  'nettraffic.period.24h': '24 h',
  'nettraffic.period.7d': '7 d',
  'nettraffic.period.30d': '30 d',
  'nettraffic.period.90d': '90 d',
  'nettraffic.wan':
    'Na interface da internet (WAN), o recebido é o que você baixa e o enviado é o que você sobe.',
  'nettraffic.truncated':
    'Esta fonte informou mais de {limit} interfaces. Só as {limit} primeiras são registradas (interfaces WAN primeiro).',
  'nettraffic.historyError': 'Não foi possível ler o histórico de tráfego.',
  'nettraffic.stale': 'Histórico antigo: a última tentativa de leitura falhou.',
  'nettraffic.nothing':
    'Nada foi medido neste período. A primeira taxa precisa de duas leituras, com cerca de um minuto entre elas.',
  'nettraffic.received': 'Recebido',
  'nettraffic.sent': 'Enviado',
  'nettraffic.coverage': 'Parte do período medida',
  'nettraffic.table': 'Mostrar as taxas em tabela',
  'nettraffic.time': 'Horário',
  'nettraffic.notMeasured': 'Não medido',
  'nettraffic.skipped.device-changed':
    'A última leitura não somou nada: a interface mudou de dispositivo.',
  'nettraffic.skipped.restarted':
    'A última leitura não somou nada: o roteador ou a interface reiniciou.',
  'nettraffic.skipped.uptime-mismatch':
    'A última leitura não somou nada: o tempo ligado do roteador não bate com o tempo desde a anterior. Pode ser outro roteador.',
  'nettraffic.skipped.reset': 'A última leitura não somou nada: o contador recomeçou.',
  'nettraffic.skipped.unverifiable':
    'A última leitura não somou nada: a fonte não informou há quanto tempo está ligada.',
  'nettraffic.skipped.gap':
    'A última leitura não somou nada: passou tempo demais desde a anterior.',
  'nettraffic.lastDown': 'Recebido no último minuto medido',
  'nettraffic.lastUp': 'Enviado no último minuto medido',
  'nettraffic.at': 'às {time}',
  'nettraffic.noLast': 'Nada medido na última hora.',
  'nettraffic.lastFailed': 'Não foi possível ler a última hora.',
  'nettraffic.total': 'Recebido no período',
  'nettraffic.totalSent': '{sent} enviados',
  'nettraffic.noGaps': 'Nenhum trecho sem medição.',
  'nettraffic.shortGaps': 'Nenhum intervalo de {step} ficou inteiramente sem medição.',
  'nettraffic.gapCount': '{count} trechos sem medição, {duration} ao todo.',
  'nettraffic.gapCount_one': '{count} trecho sem medição, {duration} ao todo.',
  'nettraffic.chartTitle': 'Tráfego em {period}',
  'nettraffic.chartLabel':
    'Taxa média recebida e enviada ao longo do tempo: até {down} recebidos e {up} enviados, {count} intervalos sem medição.',
  'nettraffic.peak': 'Maior média de {step}: {down} recebidos, {up} enviados.',
  'nettraffic.averages': 'No tempo medido, média de {down} recebidos e {up} enviados.',
  'nettraffic.step': 'Cada barra é a média de {step}.',
  'nettraffic.recordingTitle': 'Gravação',
  'nettraffic.on': 'A gravação está ligada.',
  'netconsumers.title': 'Maiores consumidores',
  'netconsumers.hint':
    'Os clientes que mais trafegaram, contados por cada ponto de acesso ou controlador. Inclui o tráfego dentro da sua rede, portanto não é o consumo de internet. Guardado por 24 horas.',
  'netconsumers.period': 'Período dos maiores consumidores',
  'netconsumers.loadError': 'Não foi possível ler os maiores consumidores.',
  'netconsumers.noSource':
    'Nenhuma conexão aqui informa o tráfego por cliente. Uma conexão Omada (6.2 ou mais recente), OpenWrt ou MikroTik informa. O tráfego por interface funciona sem isso.',
  'netconsumers.off':
    'A coleta individual está desligada. Ligue para ver quais clientes mais trafegaram.',
  'netconsumers.waiting': 'Aguardando duas leituras do mesmo cliente.',
  'netconsumers.unreported':
    'Esta fonte ainda não informou contadores por cliente. O Omada os publica a partir da versão 6.2, o OpenWrt para clientes Wi-Fi, e o MikroTik quando uma estação informa bytes. O UniFi não publica bytes por cliente. Sem clientes, isto fica vazio.',
  'netconsumers.list': 'Maiores consumidores de {name}',
  'netconsumers.amounts': '{down} baixados · {up} enviados',
  'netconsumers.more': 'Mostrando os {shown} maiores de {total} clientes.',
} as const;
