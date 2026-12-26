/** The only format allowed to cross the application boundary. */
export const WAV_RATE = 16_000;
export const MAX_SECONDS = 25;
const HEADER_BYTES = 44;
const MAX_SAMPLES = MAX_SECONDS * WAV_RATE;
export const MAX_WAV_BYTES = HEADER_BYTES + MAX_SAMPLES * 2;

/** Write signed little-endian mono samples with no metadata or extra chunks. */
export function encodeWav(samples: Float32Array): Uint8Array<ArrayBuffer> {
  if (!samples.length || samples.length > MAX_SAMPLES) {
    throw new Error("Choose a recording up to 25 seconds long.");
  }
  const bytes = new Uint8Array(HEADER_BYTES + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const tag = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++)
      bytes[offset + i] = value.charCodeAt(i);
  };
  tag(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  tag(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // Integer PCM
  view.setUint16(22, 1, true);
  view.setUint32(24, WAV_RATE, true);
  view.setUint32(28, WAV_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      HEADER_BYTES + i * 2,
      Math.round(value * (value < 0 ? 32768 : 32767)),
      true,
    );
  }
  return bytes;
}

/** Check actual payload length and every fixed field, including Buffer slices. */
export function validateWav(bytes: Uint8Array): number {
  const size = bytes.byteLength;
  if (size > MAX_WAV_BYTES)
    throw new Error("Voice notes can be up to 25 seconds long.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, size);
  const payload = size - HEADER_BYTES;
  if (
    payload <= 0 ||
    payload % 2 !== 0 ||
    view.getUint32(0) !== 0x52494646 || // RIFF
    view.getUint32(4, true) !== size - 8 ||
    view.getUint32(8) !== 0x57415645 || // WAVE
    view.getUint32(12) !== 0x666d7420 || // fmt
    view.getUint32(16, true) !== 16 ||
    view.getUint16(20, true) !== 1 ||
    view.getUint16(22, true) !== 1 ||
    view.getUint32(24, true) !== WAV_RATE ||
    view.getUint32(28, true) !== WAV_RATE * 2 ||
    view.getUint16(32, true) !== 2 ||
    view.getUint16(34, true) !== 16 ||
    view.getUint32(36) !== 0x64617461 || // data
    view.getUint32(40, true) !== payload
  )
    throw new Error(
      "Invalid audio. Please record the note again or choose a different file.",
    );
  return payload / (WAV_RATE * 2);
}
