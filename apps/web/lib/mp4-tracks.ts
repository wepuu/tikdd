// Skip mdat without copying it. Inspect only the movie metadata before saving a
// browser-fetched format advertised as containing both video and audio.
export async function hasVideoAndAudio(file: Blob): Promise<boolean> {
  let video = false;
  let audio = false;
  let remaining = 4096;
  const path = ["moov", "trak", "mdia", "hdlr"];
  async function scan(start: number, end: number, depth: number): Promise<boolean> {
    for (let pos = start; pos < end;) {
      if (--remaining < 0 || end - pos < 8) return false;
      const header = new DataView(await file.slice(pos, Math.min(end, pos + 28)).arrayBuffer());
      let size = header.getUint32(0);
      const type = String.fromCharCode(...new Uint8Array(header.buffer, 4, 4));
      const offset = size === 1 ? 16 : 8;
      if (size === 1) {
        if (header.byteLength < 16) return false;
        size = Number(header.getBigUint64(8));
      } else if (size === 0) size = end - pos;
      if (size < offset || size > end - pos) return false;
      if (type === path[depth]) {
        if (type === "hdlr") {
          if (size < offset + 12) return false;
          const handler = String.fromCharCode(...new Uint8Array(header.buffer, offset + 8, 4));
          if (handler === "vide") video = true;
          if (handler === "soun") audio = true;
        } else if (!await scan(pos + offset, pos + size, depth + 1)) return false;
      }
      pos += size;
    }
    return true;
  }
  return await scan(0, file.size, 0) && video && audio;
}
