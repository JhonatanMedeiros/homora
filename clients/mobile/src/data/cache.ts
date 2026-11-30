import type { DeviceStatus } from '@homora/device-contract';
import { readText, removeFile, writeText } from './files';
import { parseAnswer, serializeAnswer } from './last-answer';

const FILE = 'last-answer.json';

export const loadAnswer = (url: string) => parseAnswer(readText(FILE), url);

export const saveAnswer = (url: string, status: DeviceStatus) =>
  writeText(FILE, serializeAnswer(url, status));

export const clearAnswer = () => removeFile(FILE);
