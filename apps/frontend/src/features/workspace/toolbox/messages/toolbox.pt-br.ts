import type { en } from './toolbox.en';
import { ptBR as cidr } from './cidr.pt-br';
import { ptBR as storage } from './storage.pt-br';
import { ptBR as cron } from './cron.pt-br';
import { ptBR as timestamp } from './timestamp.pt-br';
import { ptBR as json } from './json.pt-br';
import { ptBR as yaml } from './yaml.pt-br';
import { ptBR as regex } from './regex.pt-br';
import { ptBR as compose } from './compose.pt-br';
import { ptBR as qr } from './qr.pt-br';

export const ptBR: Record<keyof typeof en, string> = {
  'nav.tools': 'Ferramentas',
  'tools.title': 'Ferramentas',
  'tools.description': 'Utilitários que rodam neste navegador. O que você digita não é enviado.',
  'tools.search': 'Buscar ferramentas',
  'tools.categories': 'Categorias',
  'tools.category.all': 'Todas',
  'tools.category.network': 'Rede',
  'tools.category.storage': 'Armazenamento',
  'tools.category.time': 'Tempo e agendas',
  'tools.category.text': 'Texto e configuração',
  'tools.category.sharing': 'Compartilhamento',
  'tools.favorites': 'Favoritas',
  'tools.all': 'Todas as ferramentas',
  'tools.favorite.add': 'Adicionar {name} aos favoritos',
  'tools.favorite.remove': 'Remover {name} dos favoritos',
  'tools.noResults': 'Nenhuma ferramenta corresponde a esta busca.',
  'tools.noResultsHint': 'Limpe a busca ou escolha outra categoria.',
  'tools.reset': 'Limpar filtros',
  'tools.localNotice':
    'Processado neste navegador. A entrada não é enviada ao Homora, salva nem mandada a outro site.',
  'tools.example': 'Exemplo',
  'tools.clear': 'Limpar',
  'tools.copy': 'Copiar resultado',
  'tools.copied': 'Copiado',
  'tools.copyFailed': 'Não foi possível copiar. O resultado continua na página.',
  'tools.download': 'Baixar',
  'tools.downloadFailed': 'Não foi possível iniciar o download. O resultado continua na página.',
  'tools.discardWarning':
    'Descartar a entrada e o resultado desta ferramenta? Eles ficam só nesta aba até você copiar ou baixar.',
  'tools.notFound': 'Esta ferramenta não está disponível.',
  'tools.back': 'Todas as ferramentas',
  'tools.palette': 'Ferramentas',
  'tools.storageUnavailable':
    'Os favoritos ficam só nesta página. Este navegador não os armazenou.',
  'tools.fileTooBig': 'Esse arquivo é maior que {limit}. O texto atual foi mantido.',
  'tools.fileEncoding': 'Esse arquivo não é UTF-8 válido. O texto atual foi mantido.',
  'tools.fileCancelled': 'A seleção do arquivo foi cancelada. O texto atual foi mantido.',
  'tools.fileFailed': 'Não foi possível ler esse arquivo. O texto atual foi mantido.',
  'tools.openFile': 'Abrir um arquivo',
  'tools.output': 'Resultado',
  'tools.input': 'Entrada',
  'tools.working': 'Calculando…',
  'tools.workerFailed': 'O cálculo parou. Altere a entrada para tentar de novo.',
  'tools.workerTimeout':
    'O cálculo demorou demais e foi interrompido. Reduza a entrada e tente de novo.',
  'tools.workerCancelled': 'Cálculo cancelado. A entrada não mudou.',
  ...cidr,
  ...storage,
  ...cron,
  ...timestamp,
  ...json,
  ...yaml,
  ...regex,
  ...compose,
  ...qr,
};
