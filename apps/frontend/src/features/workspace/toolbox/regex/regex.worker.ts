import { matchRegex } from './regex-engine';
import { REGEX_TIMEOUT_MS } from './regex-limits';

type Incoming = {
  id: number;
  pattern: string;
  flags: string;
  text: string;
  replacement: string;
};

/** Disposable matcher. The page terminates this worker on cancel, timeout and completion. */
self.addEventListener('message', (event: MessageEvent<Incoming>) => {
  const data = event.data;
  const result = matchRegex({
    pattern: data.pattern,
    flags: data.flags,
    text: data.text,
    replacement: data.replacement,
    deadline: Date.now() + REGEX_TIMEOUT_MS,
  });
  // A dedicated worker has no target origin. The second argument is a transfer list.
  // oxlint-disable-next-line unicorn/require-post-message-target-origin
  self.postMessage({ id: data.id, result });
});
