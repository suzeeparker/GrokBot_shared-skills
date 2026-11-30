// GitHub Copilot Chat in VS Code:
//   <VS Code user dir>/workspaceStorage/<hash>/GitHub.copilot-chat/transcripts/<uuid>.jsonl
//   { type: 'user.message' | 'assistant.message' | ..., data: { content } }
// VSCODE_TARGET_SESSION_LOG, when set, points at the current session's log folder.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { explicitTranscript, pickNewest, newestMtime, jsonLines, fileInfo } from './util.mjs';

function userDir() {
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Code', 'User');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'Code', 'User');
  return path.join(os.homedir(), '.config', 'Code', 'User');
}

const storage = () => path.join(userDir(), 'workspaceStorage');

function candidates() {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.jsonl') && p.includes('GitHub.copilot-chat') && p.includes('transcripts')) {
        const info = fileInfo(path.basename(e.name, '.jsonl'), p);
        if (info) out.push(info);
      }
    }
  };
  if (fs.existsSync(storage())) walk(storage());
  return out;
}

// Transcript for the session named by VSCODE_TARGET_SESSION_LOG, if it exists.
function currentSession() {
  const log = process.env.VSCODE_TARGET_SESSION_LOG;
  if (!log || !fs.existsSync(log)) return null;
  const id = path.basename(log);
  const file = path.join(path.dirname(path.dirname(log)), 'transcripts', `${id}.jsonl`);
  return fs.existsSync(file) ? { path: file, id } : null;
}

export default {
  id: 'github',
  model: 'Copilot',
  speaker: 'Copilot',

  newest: () => newestMtime(candidates()),

  find({ session, transcript }) {
    if (transcript) return explicitTranscript(transcript);
    if (session) {
      const hit = candidates().find((c) => c.id === session);
      if (!hit) throw new Error(`Copilot transcript not found for ID: ${session}`);
      return hit;
    }
    return currentSession() || pickNewest(candidates(), ['"type":"user.message"'], storage());
  },

  read(file) {
    const events = [];
    for (const row of jsonLines(file)) {
      if (row.type === 'user.message') events.push({ role: 'user', text: String(row.data?.content ?? '') });
      else if (row.type === 'assistant.message') events.push({ role: 'assistant', text: String(row.data?.content ?? '') });
    }
    return events;
  },
};
