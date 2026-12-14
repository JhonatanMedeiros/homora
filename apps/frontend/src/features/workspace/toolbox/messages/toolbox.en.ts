import { en as cidr } from './cidr.en';
import { en as storage } from './storage.en';
import { en as cron } from './cron.en';
import { en as timestamp } from './timestamp.en';
import { en as json } from './json.en';
import { en as yaml } from './yaml.en';
import { en as regex } from './regex.en';
import { en as compose } from './compose.en';
import { en as qr } from './qr.en';

/** Local toolbox chrome. Each tool adds its own message file. */
export const en = {
  'nav.tools': 'Tools',
  'tools.title': 'Tools',
  'tools.description': 'Utilities that run in this browser. Nothing you type is sent anywhere.',
  'tools.search': 'Search tools',
  'tools.categories': 'Categories',
  'tools.category.all': 'All',
  'tools.category.network': 'Network',
  'tools.category.storage': 'Storage',
  'tools.category.time': 'Time and schedules',
  'tools.category.text': 'Text and configuration',
  'tools.category.sharing': 'Sharing',
  'tools.favorites': 'Favorites',
  'tools.all': 'All tools',
  'tools.favorite.add': 'Add {name} to favorites',
  'tools.favorite.remove': 'Remove {name} from favorites',
  'tools.noResults': 'No tools match this search.',
  'tools.noResultsHint': 'Clear the search or choose another category.',
  'tools.reset': 'Reset filters',
  'tools.localNotice':
    'Processed in this browser. Input is not sent to Homora, saved, or sent to another site.',
  'tools.example': 'Example',
  'tools.clear': 'Clear',
  'tools.copy': 'Copy result',
  'tools.copied': 'Copied',
  'tools.copyFailed': 'Could not copy. The result is still on the page.',
  'tools.download': 'Download',
  'tools.downloadFailed': 'Could not start the download. The result is still on the page.',
  'tools.discardWarning':
    'Discard this tool’s input and result? They stay in this tab only until you copy or download them.',
  'tools.notFound': 'This tool is not available.',
  'tools.back': 'All tools',
  'tools.palette': 'Tools',
  'tools.storageUnavailable': 'Favorites stay on this page only. This browser did not store them.',
  'tools.fileTooBig': 'That file is larger than {limit}. The current text was kept.',
  'tools.fileEncoding': 'That file is not valid UTF-8. The current text was kept.',
  'tools.fileCancelled': 'File selection was cancelled. The current text was kept.',
  'tools.fileFailed': 'Could not read that file. The current text was kept.',
  'tools.openFile': 'Open a file',
  'tools.output': 'Result',
  'tools.input': 'Input',
  'tools.working': 'Working…',
  'tools.workerFailed': 'The calculation stopped. Change the input to try again.',
  'tools.workerTimeout':
    'The calculation took too long and was stopped. Narrow the input and try again.',
  'tools.workerCancelled': 'Calculation cancelled. Your input is unchanged.',
  ...cidr,
  ...storage,
  ...cron,
  ...timestamp,
  ...json,
  ...yaml,
  ...regex,
  ...compose,
  ...qr,
} as const;
