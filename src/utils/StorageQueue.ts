// Plugin reloads replace the module. Web Locks keep the previous bundle's
// final write ahead of the next bundle's read, including during rapid toggles.
const queues = new WeakMap<object, Map<string, Promise<void>>>();

export async function withStorageLock<T>(scope: object, path: string, action: () => Promise<T>): Promise<T> {
  if (navigator.locks) {
    return await navigator.locks.request('voice-input:' + path, action);
  }

  let files = queues.get(scope);
  if (!files) {
    files = new Map();
    queues.set(scope, files);
  }
  const previous = files.get(path);
  const result = previous ? previous.then(action) : action();
  files.set(path, result.then(() => undefined, () => undefined));
  return result;
}
