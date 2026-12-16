import { expect, it, vi } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import openMeteoForecastFixture from './fixtures/open-meteo-forecast.json' with { type: 'json' };
import { createWeatherService } from './service.js';
import type { WeatherTransport } from './types.js';
import { createWidgetReading } from './widget-reading.js';

const place = { provider: 'open-meteo', unit: 'metric', latitude: -10.5, longitude: 20.25 };

it('reads only what a weather widget already fetched, without calling the provider', async () => {
  const database = createDatabase(':memory:');
  try {
    let time = 1_000;
    const transport = vi.fn<WeatherTransport>(async () => ({
      status: 200,
      body: JSON.stringify(openMeteoForecastFixture.body),
    }));
    const weather = createWeatherService(getSqliteHandle(database.db), undefined, {
      transport,
      now: () => time,
      cacheTtlMs: 10,
    });
    const widgets = new Map([
      [1, { type: 'weather', config: JSON.stringify(place) }],
      [2, { type: 'note', config: '{}' }],
      [3, { type: 'weather', config: 'broken' }],
    ]);
    const read = createWidgetReading(weather, (id) => widgets.get(id));

    expect(read(1)).toBeNull();
    expect(transport).not.toHaveBeenCalled();

    await weather.getWeather({ provider: 'open-meteo', latitude: -10.5, longitude: 20.25 });
    const calls = transport.mock.calls.length;
    time = 5_000_000;
    // The reading is offered with its age, past the cache lifetime: the schedule judges it.
    expect(read(1)).toEqual({
      condition: expect.any(String),
      isDay: expect.anything(),
      fetchedAt: 1_000,
    });
    expect(read(2)).toBeNull();
    expect(read(3)).toBeNull();
    expect(read(4)).toBeNull();
    expect(transport).toHaveBeenCalledTimes(calls);
  } finally {
    database.close();
  }
});
