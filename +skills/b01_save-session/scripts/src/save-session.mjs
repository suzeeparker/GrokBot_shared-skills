#!/usr/bin/env node
// command: save-session [output_path] [options]  Save the current AI coder session as a Markdown transcript
// Export a harness conversation as a collapsible Markdown transcript.
// Pure Node.js ESM, no third-party dependencies.

import fs from 'node:fs';
import path from 'node:path';
import kiro from './adapters/kiro.mjs';
import agy from './adapters/agy.mjs';
import github from './adapters/github.mjs';
import { groupTurns, resolveOutputPath, deriveMeta, renderTranscript } from './core.mjs';

const ADAPTERS = [kiro, agy, github];

const HELP = `
Usage:
  launch.sh save-session [output_path] [options]

Arguments:
  output_path             A path, a bare file name, or a spec such as a11-01_Video-Manager
                          (becomes a11-01_Video-Manager_by<Model>_u1.10.YMMDD.01.md in
                          +docs/a##_*/a##_Sessions/). Required unless --dry-run.

Options:
  -H, --harness NAME      kiro, agy or github. Default: the harness with the newest session.
  -n, --dry-run           Show the session, turns and target path without writing.
  -c, --session ID        Explicit session / conversation ID.
  -t, --transcript PATH   Explicit path to a session .jsonl file.
  --title TITLE           Override the topic name in the header.
  -mh, --model-header     Turn titles from the model's topic header, then the user prompt. (default)
  -uh, --user-header      Turn titles from the user prompt, then the model's topic header.
  -w, --workspace PATH    Workspace root (default: current directory).
  -h, --help              Show this help.
`;

function parseArgs(argv) {
  const o = { output: null, harness: null, dryRun: false, session: null, transcript: null, title: null, titleSource: 'model', workspace: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') o.help = true;
    else if (a === '-n' || a === '--dry-run') o.dryRun = true;
    else if (a === '-H' || a === '--harness') o.harness = argv[++i];
    else if (a === '-c' || a === '--session' || a === '--conversation') o.session = argv[++i];
    else if (a === '-t' || a === '--transcript') o.transcript = argv[++i];
    else if (a === '--title') o.title = argv[++i];
    else if (a === '-mh' || a === '--model-header') o.titleSource = 'model';
    else if (a === '-uh' || a === '--user-header') o.titleSource = 'user';
    else if (a === '-w' || a === '--workspace') o.workspace = argv[++i];
    else if (!a.startsWith('-') && !o.output) o.output = a;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return o;
}

function pickAdapter(name) {
  if (name) {
    const a = ADAPTERS.find((x) => x.id === name);
    if (!a) throw new Error(`Unknown harness '${name}' (one of: ${ADAPTERS.map((x) => x.id).join(', ')}).`);
    return { adapter: a, how: 'from --harness' };
  }
  const best = ADAPTERS.map((a) => ({ a, t: a.newest() })).sort((x, y) => y.t - x.t)[0];
  if (best.t === 0) throw new Error('No session found for any harness. Use --harness and --transcript.');
  return { adapter: best.a, how: 'auto-detected: newest session' };
}

function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) { console.log(HELP); return; }

  const workspaceDir = o.workspace ? path.resolve(process.cwd(), o.workspace) : process.cwd();
  const { adapter, how } = pickAdapter(o.harness);
  const found = adapter.find({ session: o.session, transcript: o.transcript });
  const turns = groupTurns(adapter.read(found.path), o.titleSource);
  const outputPath = o.output ? resolveOutputPath(o.output, workspaceDir, adapter.model) : null;

  if (o.dryRun) {
    console.log('\n=== save-session DRY RUN ===');
    console.log(`Harness            : ${adapter.id} (${how})`);
    console.log(`Session ID         : ${found.id}`);
    console.log(`Transcript Source  : ${found.path}`);
    console.log(`Workspace Path     : ${workspaceDir}`);
    console.log(`Title Source       : ${o.titleSource === 'user' ? 'user-header (-uh)' : 'model-header (-mh)'}`);
    console.log(`Target Destination : ${outputPath || '(none given)'}`);
    console.log(`Discovered Turns   : ${turns.length}`);
    console.log('\n--- Turn Outline ---');
    for (const t of turns) console.log(`Turn ${String(t.n).padStart(2, ' ')}: ${t.title}`);
    console.log('\n[Dry Run] No files were written.\n');
    return;
  }

  if (!outputPath) throw new Error('output_path is required (e.g. a11-01_Video-Manager). Use -n to preview without saving.');
  if (turns.length === 0) throw new Error(`No user turns found in ${found.path}.`);

  const meta = deriveMeta({ title: o.title, outputPath, workspaceDir, model: adapter.model });
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, renderTranscript(meta, turns, adapter.speaker), 'utf8');

  const rel = path.relative(workspaceDir, outputPath).replace(/\\/g, '/');
  console.log(`\nSession saved successfully to:\n${rel}\n\n• Total Turns: ${turns.length}\n• Harness: ${adapter.id} (${how})\n• Format: Structured <details><summary> blocks matching the jp61001-01_Transcript-Rules.md transcript standard.\n`);
}

try { main(); } catch (e) { console.error(`Error: ${e.message}`); process.exit(1); }
