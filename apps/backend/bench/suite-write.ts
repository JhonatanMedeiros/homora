import { log, rawRequest, round, runLoad, table, type ReqSpec } from './lib.js';
import { ENDPOINTS, add, loadRow, profile, results, type Fixture } from './runtime.js';

/* ---------------------------------------------------------------- suite: write */

async function measureWriteLoad(
  fixture: Fixture,
  name: string,
  pick: (n: number) => ReqSpec,
  concurrency: number,
) {
  const { server, session } = fixture;
  log(`write: ${name} @ ${concurrency}`);
  const result = await runLoad({
    session,
    pid: server.pid,
    concurrency,
    durationMs: profile!.matrixSeconds * 1000,
    pick,
  });
  return loadRow(`${name}`, result);
}

const serviceBody = (n: number) =>
  JSON.stringify({
    name: `W${n}`,
    url: `http://127.0.0.1:18000/w/${n}`,
    category: 'Group 0',
    description: 'bench',
  });

export async function suiteWrite(fixture: Fixture) {
  const { server, session } = fixture;
  const notes: string[] = [];
  const created: number[] = [];
  // Sequential create to harvest IDs, measuring single-writer latency.
  const sequentialStart = Date.now();
  for (let i = 0; i < 100; i++) {
    const res = await rawRequest(server.apiPort, 'POST', '/api/services', {
      headers: { cookie: session.cookie, origin: session.origin },
      body: serviceBody(i),
    });
    if (res.status === 201) created.push((JSON.parse(res.body) as { id: number }).id);
  }
  notes.push(
    `100 criações sequenciais: ${round((Date.now() - sequentialStart) / 100, 1)} ms cada, em média.`,
  );
  const cases: { name: string; pick: (n: number) => ReqSpec }[] = [
    {
      name: 'só escrita: PUT service',
      pick: (n) => ({
        method: 'PUT',
        path: `/api/services/${created[n % created.length]}`,
        body: JSON.stringify({
          name: `W-upd-${n}`,
          url: `http://127.0.0.1:18000/w/${n}`,
          category: 'Group 0',
          description: 'bench',
        }),
      }),
    },
    {
      name: 'misto 80% leitura / 20% escrita',
      pick: (n) =>
        n % 5 === 0
          ? {
              method: 'PUT',
              path: `/api/services/${created[n % created.length]}`,
              body: JSON.stringify({
                name: `W-mix-${n}`,
                url: `http://127.0.0.1:18000/w/${n}`,
                category: 'Group 0',
                description: 'bench',
              }),
            }
          : ENDPOINTS[['services', 'defaults', 'status', 'groups'][n % 4]!]!(n, fixture),
    },
    {
      name: 'criar+apagar em rajada',
      pick: (n) =>
        n % 2 === 0
          ? { method: 'POST', path: '/api/services', body: serviceBody(100_000 + n) }
          : { method: 'DELETE', path: `/api/services/${900_000_000 + n}` },
    },
  ];
  const [updateService, mixedReadWrite, createAndDelete] = cases;
  const rows = [
    await measureWriteLoad(fixture, updateService.name, updateService.pick, 1),
    await measureWriteLoad(fixture, updateService.name, updateService.pick, 16),
    await measureWriteLoad(fixture, updateService.name, updateService.pick, 64),
    await measureWriteLoad(fixture, mixedReadWrite.name, mixedReadWrite.pick, 1),
    await measureWriteLoad(fixture, mixedReadWrite.name, mixedReadWrite.pick, 16),
    await measureWriteLoad(fixture, mixedReadWrite.name, mixedReadWrite.pick, 64),
    await measureWriteLoad(fixture, createAndDelete.name, createAndDelete.pick, 1),
    await measureWriteLoad(fixture, createAndDelete.name, createAndDelete.pick, 16),
    await measureWriteLoad(fixture, createAndDelete.name, createAndDelete.pick, 64),
  ];
  notes.push(
    'cada escrita em serviço chama monitor.invalidate(), que limpa o estado e força a reverificação de TODOS os serviços; o custo cresce com o total de serviços (veja srvCPU nas linhas de escrita vs. leitura).',
  );
  add({ suite: 'write', title: 'API — escrita e contenção do SQLite', data: table(rows), notes });
  results.at(-1)!.data = rows;
}
