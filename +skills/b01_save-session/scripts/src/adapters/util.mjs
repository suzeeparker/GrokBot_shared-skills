// Helpers shared by the harness adapters.
//
// Adapter contract (kiro.mjs, agy.mjs, github.mjs, used by ../save-session.mjs):
//   id, model, speaker            names used in the file name and in the transcript
//   newest()                      mtime (ms) of the newest session on this machine, or 0
//   find({session, transcript})   -> { path, id }  (throws if nothing is found)
//   read(path)                    -> [{ role: 'user' | 'assistant', text }]  in order

import fs from 'node:fs';
import path from 'node:path';

export function explicitTranscript(file) {
  const resolved = path.resolve(process.cwd(), file);
  if (!fs.existsSync(resolved)) throw new Error(`Specified transcript file not found: ${resolved}`);
  return { path: resolved, id: path.basename(resolved, '.jsonl') };
}

// Newest candidate that contains a human prompt (skips subagent and empty sessions).
// candidates: [{ id, path, mtime }]; markers: strings that only occur in a user message.
export function pickNewest(candidates, markers, where) {
  if (candidates.length === 0) throw new Error(`No session transcripts found in ${where}.`);
  candidates.sort((a, b) => b.mtime - a.mtime);
  for (const c of candidates) {
    try {
      const text = fs.readFileSync(c.path, 'utf8');
      if (markers.some((m) => text.includes(m))) return c;
    } catch {}
  }
  return candidates[0];
}

export function newestMtime(candidates) {
  return candidates.reduce((max, c) => Math.max(max, c.mtime), 0);
}

export function* jsonLines(file) {
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { yield JSON.parse(line); } catch {}
  }
}

export function fileInfo(id, file) {
  try {
    const st = fs.statSync(file);
    return st.size > 0 ? { id, path: file, mtime: st.mtimeMs } : null;
  } catch { return null; }
}
