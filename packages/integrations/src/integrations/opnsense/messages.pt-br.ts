import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'opnsense.version': 'Versão do OPNsense',
  'opnsense.uptime': 'Firewall ligado há',
  'opnsense.states': 'Estados do firewall em uso / limite',
  'opnsense.receivedSent': 'recebido / enviado desde o início',
  'opnsense.moreInterfaces': 'Outras interfaces',
  'opnsense.interfacesTruncated': 'Limite de interfaces',
  'opnsense.interfacesTruncatedValue': 'Lista cortada em 64 interfaces',
  'opnsense.notRead': 'Não lido (recusado ou ausente)',
  'opnsense.notRead.version': 'versão',
  'opnsense.notRead.uptime': 'tempo ligado',
  'opnsense.notRead.states': 'estados',
  'opnsense.notRead.interfaces': 'interfaces',
  'integration.opnsense.url.help':
    'O endereço HTTPS do firewall, sem caminho. O nome precisa constar no certificado. Anexe abaixo a CA que o assinou, ou o próprio certificado quando ele for autoassinado.',
  'integration.opnsense.tokenId.label': 'Chave de API',
  'integration.opnsense.tokenId.help':
    'A chave em Sistema: Acesso: Usuários. Ela vai como usuário do HTTP Basic. Dê a esse usuário só os privilégios da documentação.',
  'integration.opnsense.secret.label': 'Segredo de API',
  'integration.opnsense.secret.help':
    'O segredo mostrado uma vez ao lado dessa chave. Ele vai como senha do HTTP Basic.',
  'integration.opnsense.readDhcpLeases.label': 'Ler concessões DHCP',
  'integration.opnsense.readDhcpLeases.help':
    'Desligado por padrão. Com isto ligado e a coleta individual consentida, o Homora lê as concessões Kea DHCPv4 e DHCPv6. Uma concessão não significa que o aparelho está presente.',
  'integration.opnsense.readDhcpLeases.warning':
    'Os privilégios Services: DHCP: Kea(v4) e Kea(v6) do OPNsense também permitem alterar o DHCP, apagar concessões e controlar o serviço. O Homora só lê concessões, e só enquanto isto está ligado.',
  'opnsense.field.interfaces': 'Tráfego por interface',
};
