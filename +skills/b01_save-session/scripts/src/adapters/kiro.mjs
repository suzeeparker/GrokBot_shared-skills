// Kiro CLI: ~/.kiro/sessions/cli/<uuid>.jsonl (KIRO_HOME overrides ~/.kiro)
//   { kind: 'Prompt' | 'AssistantMessage' | 'ToolResults', data: { content: [{ kind, data }] } }
// Only user prompt text and assistant 'text' parts are kept (no thinking, toolUse or ToolResults).

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { explicitTranscript, pickNewest, newestMtime, jsonLines, fileInfo } from './util.mjs';

const dir = () => path.join(process.env.KIRO_HOME?.trim() || path.join(os.homedir(), '.kiro'), 'sessions', 'cli');

function candidates() {
  if (!fs.existsSync(dir())) return [];
  return fs.readdirSync(dir())
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => fileInfo(path.basename(f, '.jsonl'), path.join(dir(), f)))
    .filter(Boolean);
}

const textOf = (content) =>
  (Array.isArray(content) ? content : [])
    .filter((c) => c && c.kind === 'text' && typeof c.data === 'string')
    .map((c) => c.data.trim())
    .filter(Boolean)
    .join('\n\n');

export default {
  id: 'kiro',
  model: 'Kiro',
  speaker: 'Kiro',

  newest: () => newestMtime(candidates()),

  find({ session, transcript }) {
    if (transcript) return explicitTranscript(transcript);
    if (!fs.existsSync(dir())) throw new Error(`Kiro CLI sessions directory not found: ${dir()}`);
    if (session) {
      const file = path.join(dir(), `${session}.jsonl`);
      if (!fs.existsSync(file)) throw new Error(`Session file not found for ID: ${session} (${file})`);
      return { path: file, id: session };
    }
    return pickNewest(candidates(), ['"kind":"Prompt"'], dir());
  },

  read(file) {
    const events = [];
    for (const step of jsonLines(file)) {
      if (step.kind === 'Prompt') events.push({ role: 'user', text: textOf(step.data?.content) });
      else if (step.kind === 'AssistantMessage') events.push({ role: 'assistant', text: textOf(step.data?.content) });
    }
    return events;
  },
};
