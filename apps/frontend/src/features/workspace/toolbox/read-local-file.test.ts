// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { LocalFileError, readLocalText } from './read-local-file';

const controller = () => new AbortController();

it('reads UTF-8 and refuses files that are too large, mis-encoded or cancelled', async () => {
  const text = await readLocalText(
    new File(['{"ok":true}'], 'sample.json'),
    100,
    controller().signal,
  );
  expect(text).toBe('{"ok":true}');

  const big = readLocalText(new File(['0123456789'], 'big.json'), 4, controller().signal);
  await expect(big).rejects.toMatchObject({ code: 'too-big' });

  const bytes = new Uint8Array([0xff, 0xfe]);
  const encoding = readLocalText(new File([bytes], 'bad.json'), 100, controller().signal);
  await expect(encoding).rejects.toBeInstanceOf(LocalFileError);
  await expect(encoding).rejects.toMatchObject({ code: 'encoding' });

  const cancelled = new AbortController();
  cancelled.abort();
  const stopped = readLocalText(new File(['{}'], 'sample.json'), 100, cancelled.signal);
  await expect(stopped).rejects.toMatchObject({ code: 'cancelled' });
});
