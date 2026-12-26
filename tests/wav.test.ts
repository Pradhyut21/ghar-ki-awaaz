import { strict as assert } from "node:assert";
import test from "node:test";
import {
  encodeWav,
  MAX_SECONDS,
  MAX_WAV_BYTES,
  validateWav,
  WAV_RATE,
} from "../lib/wav";

test("encode exact mono PCM16 values with saturation and no metadata", () => {
  const pcm = encodeWav(Float32Array.of(-5, -1, -0.5, 0, 0.5, 1, 2));
  const data = new DataView(pcm.buffer);
  assert.equal(pcm.length, 44 + 14);
  assert.deepEqual(
    Array.from({ length: 7 }, (_, i) => data.getInt16(44 + 2 * i, true)),
    [-32768, -32768, -16384, 0, 16384, 32767, 32767],
  );
  assert.equal(validateWav(pcm), 7 / WAV_RATE);
});

test("duration uses actual samples, including when the input is a Buffer slice", () => {
  const pcm = encodeWav(new Float32Array(WAV_RATE * 2.25));
  const wrapped = Buffer.concat([Buffer.alloc(27), pcm, Buffer.alloc(20)]);
  assert.equal(validateWav(wrapped.subarray(27, 27 + pcm.length)), 2.25);
});

test("25 seconds is allowed, but one extra sample is rejected on both sides", () => {
  const pcm = encodeWav(new Float32Array(WAV_RATE * MAX_SECONDS));
  assert.equal(pcm.length, MAX_WAV_BYTES);
  assert.equal(validateWav(pcm), MAX_SECONDS);
  assert.throws(() => encodeWav(new Float32Array(WAV_RATE * MAX_SECONDS + 1)));
  const tooLong = Buffer.concat([pcm, Buffer.alloc(2)]);
  tooLong.writeUInt32LE(tooLong.length - 8, 4);
  tooLong.writeUInt32LE(tooLong.length - 44, 40);
  assert.throws(() => validateWav(tooLong), /25 seconds/);
});

test("reject forged sizes, extra chunks, truncated samples and non-audio", () => {
  const pcm = encodeWav(new Float32Array(WAV_RATE));
  assert.throws(() => encodeWav(new Float32Array()));
  for (const bad of [
    new Uint8Array(),
    pcm.slice(0, 44),
    pcm.slice(0, -2),
    Buffer.from("not a voice note"),
    Buffer.concat([pcm, pcm]),
  ]) {
    assert.throws(() => validateWav(bad));
  }
  const odd = Buffer.from(pcm.slice(0, -1));
  odd.writeUInt32LE(odd.length - 8, 4);
  odd.writeUInt32LE(odd.length - 44, 40);
  assert.throws(() => validateWav(odd));
});

test("reject any change to canonical RIFF fields, including inflated sample rates", () => {
  const pcm = encodeWav(new Float32Array(3200));
  for (let i = 0; i < 44; i++) {
    const forged = pcm.slice();
    forged[i] ^= 1;
    assert.throws(() => validateWav(forged), `header byte ${i}`);
  }
});
