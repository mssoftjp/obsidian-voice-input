import { normalizePath, type DataAdapter } from 'obsidian';

// Compare legacy bytes once during migration. Never execute or replace the file.
export async function hadLocalVad(adapter: DataAdapter, directory: string): Promise<boolean> {
    try {
        const path = normalizePath(directory + '/fvad.wasm');
        const file = await adapter.stat(path);
        if (file?.type !== 'file') return false;
        const { default: bundled } = await import('@echogarden/fvad-wasm/fvad.wasm');
        if (file.size !== bundled.length) return false;
        const installed = new Uint8Array(await adapter.readBinary(path));
        return installed.length === bundled.length && bundled.every((byte, i) => installed[i] === byte);
    } catch {
        return false;
    }
}
