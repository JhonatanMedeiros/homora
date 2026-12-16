/**
 * One way to ask the server in use. Concurrent reads of the same pairing share one request, and an
 * answer that arrives after the connection changed is dropped: the generation catches also a switch
 * away and back while the server was answering.
 */
export function createReader<C extends { id: string }, R>(source: {
  /** The connection in use now. */
  current: () => Promise<C | null>;
  same: (a: C | null, b: C) => boolean;
  ask: (connection: C) => Promise<R>;
  /** Keeps and shows an answer that still belongs to the connection in use. */
  accept: (connection: C, answer: R) => void;
}) {
  let generation = 0;
  const running = new Map<string, Promise<R | null>>();

  async function ask(connection: C, asked: number) {
    const answer = await source.ask(connection);
    const current = await source.current();
    if (asked !== generation || !source.same(current, connection)) return null;
    source.accept(connection, answer);
    return answer;
  }

  return {
    read(connection: C): Promise<R | null> {
      const key = `${connection.id}:${generation}`;
      let request = running.get(key);
      if (!request) {
        request = ask(connection, generation).finally(() => running.delete(key));
        running.set(key, request);
      }
      return request;
    },
    /** Call before and after the connection in use changes. */
    changed() {
      generation += 1;
    },
    /** To check later that nothing changed while something else was awaited. */
    generation: () => generation,
  };
}
