#!/usr/bin/env node

import fs from 'fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'path';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';
import { buildOptions } from '../esbuild.config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, '..');

const buildLatestDir = path.join(rootDir, 'build', 'latest');
const buildLatestMainPath = path.join(buildLatestDir, 'main.js');
const buildLatestManifestPath = path.join(buildLatestDir, 'manifest.json');
const buildLatestStylesPath = path.join(buildLatestDir, 'styles.css');

function fail(message) {
    console.error(`ERROR: ${message}`);
    process.exit(1);
}

function ensureFileExists(filePath) {
    if (!fs.existsSync(filePath) || !fs.lstatSync(filePath).isFile() || !fs.statSync(filePath).size) {
        fail(`Missing file: ${path.relative(rootDir, filePath)}`);
    }
}

function excerpt(text, index, context = 80) {
    const start = Math.max(0, index - context);
    const end = Math.min(text.length, index + context);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < text.length ? '…' : '';
    return `${prefix}${text.slice(start, end)}${suffix}`;
}

if (!fs.existsSync(buildLatestDir)) {
    fail('Missing build/latest. Run `npm run build-plugin` first.');
}

ensureFileExists(buildLatestMainPath);
ensureFileExists(buildLatestManifestPath);
ensureFileExists(buildLatestStylesPath);

for (const [output, source] of [
    [buildLatestManifestPath, 'manifest.json'],
    [buildLatestStylesPath, 'src/styles/voice-input.css']
]) {
    if (!fs.readFileSync(output).equals(fs.readFileSync(path.join(rootDir, source)))) {
        fail(`Stale or modified output for ${source}.`);
    }
}

const mainStat = fs.statSync(buildLatestMainPath);
if (!mainStat.isFile() || mainStat.size < 10_000) {
    fail(`build/latest/main.js looks too small (${mainStat.size} bytes).`);
}

const readJson = name => JSON.parse(fs.readFileSync(path.join(rootDir, name), 'utf8'));
const manifest = readJson('manifest.json');
const pkg = readJson('package.json');
const lock = readJson('package-lock.json');
const versions = readJson('versions.json');
if (manifest.id !== 'voice-input' || manifest.name !== 'Voice Input' || manifest.isDesktopOnly !== true ||
    !/^\d+\.\d+\.\d+$/u.test(manifest.version) || !/^\d+\.\d+\.\d+$/u.test(manifest.minAppVersion) ||
    versions[manifest.version] !== manifest.minAppVersion ||
    [pkg, lock, lock.packages?.['']].some(item => item?.version !== manifest.version || item.name !== manifest.id)) {
    fail('Plugin identity, platform or compatibility metadata does not match.');
}

const mainJs = fs.readFileSync(buildLatestMainPath, 'utf8');
if (!mainJs.includes(fs.readFileSync(path.join(rootDir, 'LICENSE'), 'utf8').trim())) {
    fail('Missing plugin license notice.');
}
const fvadPackage = path.join(rootDir, 'node_modules', '@echogarden', 'fvad-wasm');
const binary = fs.readFileSync(path.join(fvadPackage, 'fvad.wasm'));
const license = fs.readFileSync(path.join(fvadPackage, 'LICENSE'), 'utf8').trim();
const notices = fs.readFileSync(path.join(rootDir, 'THIRD_PARTY_LICENSES.md'), 'utf8');
if (!notices.includes(license)) fail('Third-party notices must match the bundled detector license.');
if (!mainJs.includes(binary.toString('base64')) || !mainJs.includes(license)) {
    fail('The bundle must include the WebRTC VAD binary and its license notice.');
}
for (const name of ['fvad.wasm', 'fvad.js', 'main.js.map']) {
    if (fs.existsSync(path.join(buildLatestDir, name))) fail('Unexpected standalone asset: ' + name);
}

const forbidden = [
    { name: 'source map', regex: /sourceMappingURL=/u },
    { name: 'innerHTML', regex: /\binnerHTML\b/u },
    { name: 'outerHTML', regex: /\bouterHTML\b/u },
    { name: 'insertAdjacentHTML', regex: /\binsertAdjacentHTML\b/u },
    { name: 'eval(', regex: /\beval\s*\(/u },
    { name: 'new Function', regex: /\bnew\s+Function\b/u },
    { name: 'debugger', regex: /\bdebugger\b/u },
    { name: 'console.log(', regex: /\bconsole\.log\s*\(/u }
];

const failures = [];
for (const check of forbidden) {
    const match = mainJs.match(check.regex);
    if (!match || typeof match.index !== 'number') {
        continue;
    }
    failures.push({
        name: check.name,
        index: match.index,
        snippet: excerpt(mainJs, match.index)
    });
}

if (failures.length > 0) {
    for (const failureInfo of failures) {
        console.error(`ERROR: Forbidden pattern "${failureInfo.name}" found in build/latest/main.js (index ${failureInfo.index}).`);
        console.error(failureInfo.snippet);
        console.error('');
    }
    process.exit(1);
}

// Exercise the real detector under the same CommonJS transform without an
// Obsidian runtime, microphone, external WASM file or mocked audio library.
const scratch = fs.mkdtempSync(path.join(tmpdir(), 'voice-input-check-'));
try {
    const outfile = path.join(scratch, 'vad.cjs');
    await esbuild.build({
        ...buildOptions,
        logLevel: 'warning',
        entryPoints: [],
        stdin: {
            resolveDir: rootDir,
            contents: `
                export { VADProcessor } from './src/core/audio/VADProcessor';
                import { serviceLocator, ServiceKeys } from './src/services/ServiceLocator';
                import { getLogger } from './src/utils/Logger';
                serviceLocator.register(ServiceKeys.LOGGER_FACTORY, getLogger);
            `
        },
        outfile
    });
    const { VADProcessor } = createRequire(import.meta.url)(outfile);
    const vad = new VADProcessor();
    try {
        await vad.initialize();
        if (vad.process(new Float32Array(480), 16000, 500) !== null) {
            throw new Error('Unexpected voice activity on the first silent frame.');
        }
    } finally {
        vad.dispose();
    }
} finally {
    fs.rmSync(scratch, { recursive: true, force: true });
}

console.log('OK: build/latest artifacts and bundled VAD passed sanity checks.');
