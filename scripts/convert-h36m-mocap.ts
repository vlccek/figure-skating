import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';

import {
  convertH36mToMocapClip,
  type H36mConvertOptions,
} from '../src/utils/h36mAdapter';

import type { MocapClip } from '../src/types';

export type CliSource = 'FS-Jump3D' | 'AthletePose3D' | 'generated';

export interface CliOptions {
  input: string;
  output: string;
  trickId: string;
  id: string;
  source: CliSource;
  fps: number;
  coordinateSystem?: 'y-up' | 'z-up';
}

const VALID_SOURCES: readonly CliSource[] = [
  'FS-Jump3D',
  'AthletePose3D',
  'generated',
];

function isValidSource(value: string): value is CliSource {
  return (VALID_SOURCES as readonly string[]).includes(value);
}

function readFlagValue(
  argv: readonly string[],
  index: number,
  flag: string,
): { value: string; nextIndex: number } {
  const current = argv[index] ?? '';
  const eqPos = current.indexOf('=');
  if (eqPos !== -1) {
    const val = current.slice(eqPos + 1);
    if (!val) {
      throw new Error(`Chybí hodnota pro parametr ${flag}.`);
    }
    return { value: val, nextIndex: index };
  }

  const next = argv[index + 1];
  if (!next || next.startsWith('--')) {
    throw new Error(`Chybí hodnota pro parametr ${flag}.`);
  }
  return { value: next, nextIndex: index + 1 };
}

/**
 * Parses CLI flags for `convert-h36m-mocap.ts`.
 * Supports `--input`, `--output`, `--trick-id`, `--id`, `--source`, `--fps`, `--coord`.
 */
export function parseCliArgs(argv: readonly string[]): CliOptions {
  let input: string | undefined;
  let output: string | undefined;
  let trickId: string | undefined;
  let id: string | undefined;
  let source: CliSource = 'FS-Jump3D';
  let fps = 60;
  let coordinateSystem: 'y-up' | 'z-up' | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const rawArg = argv[i];
    if (!rawArg) continue;
    const eqPos = rawArg.indexOf('=');
    const flag = eqPos !== -1 ? rawArg.slice(0, eqPos) : rawArg;

    switch (flag) {
      case '--input': {
        const res = readFlagValue(argv, i, flag);
        input = res.value;
        i = res.nextIndex;
        break;
      }
      case '--output': {
        const res = readFlagValue(argv, i, flag);
        output = res.value;
        i = res.nextIndex;
        break;
      }
      case '--trick-id': {
        const res = readFlagValue(argv, i, flag);
        trickId = res.value;
        i = res.nextIndex;
        break;
      }
      case '--id': {
        const res = readFlagValue(argv, i, flag);
        id = res.value;
        i = res.nextIndex;
        break;
      }
      case '--source': {
        const res = readFlagValue(argv, i, flag);
        if (!isValidSource(res.value)) {
          throw new Error(
            `Neplatný --source „${res.value}“. Povoleno: ${VALID_SOURCES.join(', ')}.`,
          );
        }
        source = res.value;
        i = res.nextIndex;
        break;
      }
      case '--fps': {
        const res = readFlagValue(argv, i, flag);
        const parsed = Number(res.value);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          throw new Error(`Neplatné --fps „${res.value}“. Musí být kladné číslo.`);
        }
        fps = parsed;
        i = res.nextIndex;
        break;
      }
      case '--coord': {
        const res = readFlagValue(argv, i, flag);
        if (res.value !== 'y-up' && res.value !== 'z-up') {
          throw new Error(
            `Neplatný --coord „${res.value}“. Povoleno: y-up, z-up.`,
          );
        }
        coordinateSystem = res.value;
        i = res.nextIndex;
        break;
      }
      default:
        throw new Error(`Neznámý parametr: ${flag}`);
    }
  }

  if (!input) {
    throw new Error('Povinný parametr --input nebyl zadán.');
  }
  if (!output) {
    throw new Error('Povinný parametr --output nebyl zadán.');
  }
  if (!trickId) {
    throw new Error('Povinný parametr --trick-id nebyl zadán.');
  }

  const resolvedId = id ?? basename(output, '.json');

  return {
    input,
    output,
    trickId,
    id: resolvedId,
    source,
    fps,
    ...(coordinateSystem ? { coordinateSystem } : {}),
  };
}

/**
 * Reads an input H36M JSON file, converts it to `MocapClip`, and writes it
 * to `options.output`.
 */
export function convertH36mFile(options: CliOptions): MocapClip {
  const inputPath = resolve(options.input);
  const outputPath = resolve(options.output);

  const rawText = readFileSync(inputPath, 'utf-8');
  const rawPayload: unknown = JSON.parse(rawText);

  const convertOptions: H36mConvertOptions = {
    id: options.id,
    trickId: options.trickId,
    source: options.source,
    fps: options.fps,
    ...(options.coordinateSystem
      ? { coordinateSystem: options.coordinateSystem }
      : {}),
  };

  const clip = convertH36mToMocapClip(rawPayload, convertOptions);
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(clip, null, 2)}\n`, 'utf-8');
  return clip;
}

function printUsage(): void {
  console.log(
    [
      'Použití:',
      '  bun run scripts/convert-h36m-mocap.ts \\',
      '    --input <in.json> --output <out.json> --trick-id <id> \\',
      '    [--id <clipId>] [--source FS-Jump3D|AthletePose3D|generated] \\',
      '    [--fps 60] [--coord y-up|z-up]',
    ].join('\n'),
  );
}

export function main(argv: readonly string[] = process.argv.slice(2)): void {
  if (argv.includes('--help') || argv.includes('-h')) {
    printUsage();
    return;
  }

  const options = parseCliArgs(argv);
  const clip = convertH36mFile(options);
  console.log(
    `Konvertováno ${clip.frames.length} snímků (${clip.source}, ${clip.fps} fps) -> ${options.output}`,
  );
}

const isMain =
  'main' in import.meta && Boolean((import.meta as { main?: boolean }).main);

if (isMain) {
  try {
    main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Chyba konverze H36M: ${message}`);
    process.exitCode = 1;
  }
}
