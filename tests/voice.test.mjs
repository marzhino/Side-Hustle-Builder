import test from 'node:test';
import assert from 'node:assert/strict';
import { wav, prompt, onRequestPost } from '../functions/api/voice.js';
test('wav header is valid 24kHz mono 16-bit', () => {
  const w = wav(new Uint8Array(480)); const d = new DataView(w.buffer);
  assert.equal(String.fromCharCode(...w.slice(0, 4)), 'RIFF'); assert.equal(d.getUint32(24, true), 24000); assert.equal(d.getUint16(22, true), 1); assert.equal(d.getUint32(40, true), 480); assert.equal(w.length, 524);
});
test('prompt asks for a lively voice and keeps the text word for word', () => {
  assert.match(prompt('Hello there.', 'en'), /British accent[\s\S]*Hello there\.$/);
  assert.match(prompt('Hola.', 'es'), /in Spanish/);
});
test('voice refuses empty text, and stops at the daily cap', async () => {
  const m = new Map([['ttsn:' + new Date().toISOString().slice(0, 10), '5']]);
  const KITS = { get: async k => m.get(k) ?? null, put: async (k, v) => m.set(k, v) };
  const req = b => new Request('https://x/api/voice', { method: 'POST', headers: { 'cf-connecting-ip': '7.7.7.' + Math.random() }, body: JSON.stringify(b) });
  assert.equal((await onRequestPost({ env: { GEMINI_API_KEY: 'k', KITS }, request: req({ text: '' }) })).status, 400);
  assert.equal((await onRequestPost({ env: { GEMINI_API_KEY: 'k', KITS, VOICE_DAILY_CAP: '5' }, request: req({ text: 'Hello there.' }) })).status, 429);
});
