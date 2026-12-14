import type { en } from './cidr.en';

export const ptBR: Record<keyof typeof en, string> = {
  'tools.cidr.title': 'Calculadora CIDR',
  'tools.cidr.description': 'Descobre a rede, o intervalo e o tamanho de um prefixo IPv4 ou IPv6.',
  'tools.cidr.keywords':
    'cidr sub-rede máscara prefixo ipv4 ipv6 rede broadcast intervalo endereço',
  'tools.cidr.input': 'Rede',
  'tools.cidr.member': 'Endereço para verificar',
  'tools.cidr.memberHint': 'Opcional. Verifica se este endereço está dentro da rede.',
  'tools.cidr.example':
    '192.0.2.64/26 contém 64 endereços, de 192.0.2.64 a 192.0.2.127. 192.0.2.127 está dentro e 192.0.2.128 está fora.',
  'tools.cidr.limits':
    'A entrada é limitada a 200 caracteres. A contagem de endereços é um inteiro exato. O intervalo nunca é listado endereço por endereço, e nenhum host é contatado.',
  'tools.cidr.network': 'Rede',
  'tools.cidr.prefix': 'Comprimento do prefixo',
  'tools.cidr.first': 'Primeiro endereço',
  'tools.cidr.last': 'Último endereço',
  'tools.cidr.count': 'Quantidade de endereços',
  'tools.cidr.netmask': 'Máscara',
  'tools.cidr.broadcast': 'Broadcast',
  'tools.cidr.noBroadcast': 'Este prefixo não tem endereço de broadcast.',
  'tools.cidr.ipv6Last':
    'O último endereço é o topo do intervalo. IPv6 não tem endereço de broadcast.',
  'tools.cidr.inside': '{address} está dentro desta rede.',
  'tools.cidr.outside': '{address} está fora desta rede.',
  'tools.cidr.error.empty': 'Informe uma rede, como 192.0.2.64/26.',
  'tools.cidr.error.tooLong': 'Essa entrada tem mais de 200 caracteres.',
  'tools.cidr.error.malformed':
    'Isso não é uma rede IPv4 ou IPv6. Use um endereço, uma barra e um comprimento de prefixo.',
  'tools.cidr.error.prefix':
    'Esse comprimento de prefixo está fora do intervalo desta família de endereços.',
  'tools.cidr.error.family': 'Esse endereço pertence a uma família IP diferente da rede.',
  'tools.cidr.error.member': 'Esse endereço não é válido.',
};
