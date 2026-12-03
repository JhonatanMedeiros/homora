import type { ClientRequest } from 'node:http';

/** Reads a whole answer of at most `limit` bytes within five seconds; anything but 200/204 fails. */
export function readResponse(req: ClientRequest, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const deadline = setTimeout(() => req.destroy(new Error('Timeout')), 5000);
    req.once('close', () => clearTimeout(deadline));
    req.on('response', (res) => {
      if (res.statusCode !== 200 && res.statusCode !== 204) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      const chunks: Buffer[] = [];
      let length = 0;
      res.on('data', (chunk: Buffer) => {
        length += chunk.length;
        if (length > limit) req.destroy(new Error('Response too large'));
        else chunks.push(chunk);
      });
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
      res.on('aborted', () => reject(new Error('Response aborted')));
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error('Timeout')));
  });
}
