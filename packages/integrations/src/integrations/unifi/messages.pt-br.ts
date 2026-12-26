import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'unifi.siteId': 'ID do site',
  'unifi.apiKey': 'Chave de API',
  'unifi.version': 'Versão do aplicativo',
  'unifi.clients': 'Clientes conectados',
  'unifi.devices': 'Dispositivos online',
  'unifi.ap': 'Pontos de acesso',
  'unifi.switch': 'Switches',
  'unifi.gateway': 'Gateways',
  'unifi.internalRead': 'Leituras não documentadas',
  'unifi.notReported': 'Sinal, banda, bytes por cliente e contadores de interface',
  'unifi.notReportedValue': 'Fora deste resumo',
  'unifi.incomplete': 'incompleto',
  'integration.unifi.url.help':
    'O endereço HTTPS do console UniFi, sem caminho. O nome precisa constar no certificado. Para um certificado privado, anexe a CA. Um certificado autoassinado pode ser anexado diretamente. O Homora usa a API de integração local, não o conector na nuvem.',
  'integration.unifi.siteId.help':
    'O UUID do único site a mostrar. O Homora confere esse id na lista de sites. Não há um seletor de site.',
  'integration.unifi.secret.help':
    'Uma chave de API do aplicativo Network local. A UniFi não documenta uma chave somente leitura para esta API, então a chave pode ter permissão para alterar configurações. O Homora só envia GET.',
  'integration.unifi.internalRead.help':
    'Também lê sinal, banda e contadores de interface por caminhos que a Ubiquiti não documenta. Eles podem parar de funcionar depois de uma atualização. Desligado, o Homora usa só a API oficial.',
  'integration.unifi.internalRead.warning':
    'Essas leituras não são documentadas pela Ubiquiti e podem parar de funcionar depois de uma atualização. A chave pode permitir alterações, embora o Homora só leia.',
  'integration.unifi.validationNote':
    'A API oficial não informa sinal, banda, bytes por cliente nem contadores de interface. As leituras não documentadas, desligadas por padrão, podem acrescentar sinal, banda e contadores de interface. Os bytes por cliente continuam desconhecidos.',
};
