import type { en } from './qr.en';

export const ptBR: Record<keyof typeof en, string> = {
  'tools.qr.title': 'Código QR',
  'tools.qr.description':
    'Cria um código para um endereço HTTP ou HTTPS. A imagem é gerada neste navegador.',
  'tools.qr.keywords': 'qr code url link serviço compartilhar celular',
  'tools.qr.url': 'Endereço',
  'tools.qr.service': 'Serviço',
  'tools.qr.manual': 'Digitar um endereço',
  'tools.qr.example':
    'O exemplo é https://files.example/library. O código só é criado depois que o destino está certo.',
  'tools.qr.limits': 'Até 2000 caracteres. Só endereços http e https, sem usuário nem senha.',
  'tools.qr.warning':
    'Quem tiver esta imagem consegue ler o destino. Ele não é aberto nem verificado daqui.',
  'tools.qr.pending': 'Gere o código depois de conferir o destino.',
  'tools.qr.generate': 'Gerar código',
  'tools.qr.downloadSvg': 'Baixar SVG',
  'tools.qr.downloadPng': 'Baixar PNG',
  'tools.qr.svgName': 'qr.svg',
  'tools.qr.pngName': 'qr.png',
  'tools.qr.image': 'Código QR',
  'tools.qr.error.empty': 'Informe um endereço http ou https.',
  'tools.qr.error.scheme': 'Use um endereço absoluto http ou https.',
  'tools.qr.error.credentials': 'Tire o usuário e a senha do endereço.',
  'tools.qr.error.secret':
    'Esse endereço parece conter um segredo. Tire o segredo antes de criar o código.',
  'tools.qr.error.length': 'Esse endereço passa de {limit} caracteres.',
  'tools.qr.error.capacity': 'Esse endereço é longo demais para virar um código.',
};
