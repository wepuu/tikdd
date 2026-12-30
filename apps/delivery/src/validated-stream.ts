// A reverse proxy can close its upstream connection immediately after reading
// Content-Length. Keep one chunk pending until the source has finished its
// length checks, audit write and cleanup, so close cannot race that work.
export async function* flushAfterValidation(source: AsyncIterable<Buffer>): AsyncGenerator<Buffer> {
  let pending: Buffer | undefined;
  for await (const chunk of source) {
    if (pending) yield pending;
    pending = chunk;
  }
  if (pending) yield pending;
}
