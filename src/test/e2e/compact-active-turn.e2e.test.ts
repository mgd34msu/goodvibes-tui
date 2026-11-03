import { afterAll, expect, test } from 'bun:test';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inputAreaVisible, lastUserText, launchTui, makeHome, screenText, startStubModel, waitFor, type TuiSession } from './harness.ts';

const prompt = 'finish the compacted marmot task';
const reply = 'The marmot turn resumed after compaction.';
let releaseFirst!: (answer: { text: string }) => void;
const first = new Promise<{ text: string }>((resolve) => { releaseFirst = resolve; });
const model = startStubModel((_request, index) => index === 0 ? first : { text: reply });
let tui: TuiSession | null = null;
afterAll(() => { releaseFirst({ text: 'stale response' }); tui?.stop(); model.stop(); });

test('/compact pauses an active model request and resumes its turn', async () => {
  const home = await makeHome(model);
  // Exercise deterministic small-window compaction so the only model calls
  // are the interrupted request and the continuation.
  const path = join(home.home, '.goodvibes', 'tui', 'providers', 'e2e-stub.json');
  const provider: { models: [{ contextWindow: number }] } = JSON.parse(readFileSync(path, 'utf8'));
  provider.models[0].contextWindow = 8_192;
  writeFileSync(path, JSON.stringify(provider));
  home.setTuiSetting('behavior.autoCompactThreshold', 0);
  tui = launchTui(home, { cols: 110, rows: 35 });
  await tui.waitForScreen('input area', inputAreaVisible, 45_000);
  tui.type(prompt);
  tui.key('Enter');
  await waitFor('active model request', () => model.requests.length === 1);
  tui.type('/compact');
  tui.key('Enter');
  const screen = await tui.waitForScreen('resumed answer', (value) => screenText(value).includes(reply), 45_000);
  expect(model.requests).toHaveLength(2);
  expect(lastUserText(model.requests[1]!)).toBe(prompt);
  expect(model.requests[1]!.messages.filter((message) => message.role === 'user')).toHaveLength(1);
  expect(screenText(screen)).toContain('Compact complete');
  expect(screenText(screen)).not.toContain('Response cancelled');
  expect(tui.alive()).toBe(true);
}, 100_000);
