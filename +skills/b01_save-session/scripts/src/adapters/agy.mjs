// Antigravity: ~/.gemini/antigravity-cli/brain/<id>/.system_generated/logs/transcript_full.jsonl
// (or transcript.jsonl; ANTIGRAVITY_APP_DATA_DIR/brain is also searched)
//   { type: 'USER_INPUT' | 'PLANNER_RESPONSE' | ..., source: 'USER_EXPLICIT' | 'MODEL' | 'SYSTEM', content }

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { explicitTranscript, pickNewest, newestMtime, jsonLines, fileInfo } from './util.mjs';

function brainDirs() {
  const dirs = [
    process.env.ANTIGRAVITY_APP_DATA_DIR && path.join(process.env.ANTIGRAVITY_APP_DATA_DIR, 'brain'),
    path.join(os.homedir(), '.gemini', 'antigravity-cli', 'brain'),
  ].filter(Boolean);
  return [...new Set(dirs)].filter((d) => fs.existsSync(d));
}

function logFile(conversationDir) {
  const logs = path.join(conversationDir, '.system_generated', 'logs');
  return ['transcript_full.jsonl', 'transcript.jsonl'].map((f) => path.join(logs, f)).find((f) => fs.existsSync(f));
}

function candidates() {
  const out = [];
  for (const brain of brainDirs()) {
    for (const e of fs.readdirSync(brain, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const file = logFile(path.join(brain, e.name));
      const info = file && fileInfo(e.name, file);
      if (info) out.push(info);
    }
  }
  return out;
}

// The user's request without the metadata and settings tags Antigravity adds.
function userText(raw) {
  if (raw.includes('<SYSTEM_MESSAGE>')) return '';
  const req = raw.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
  return (req ? req[1] : raw)
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, '')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/g, '')
    .trim();
}

export default {
  id: 'agy',
  model: 'Antigravity',
  speaker: 'Antigravity (Agemi)',

  newest: () => newestMtime(candidates()),

  find({ session, transcript }) {
    if (transcript) return explicitTranscript(transcript);
    const brains = brainDirs();
    if (brains.length === 0) throw new Error('No Antigravity brain directories found on this system.');
    if (session) {
      for (const brain of brains) {
        const file = logFile(path.join(brain, session));
        if (file) return { path: file, id: session };
      }
      throw new Error(`Conversation directory not found for ID: ${session}`);
    }
    return pickNewest(candidates(), ['"USER_INPUT"', '"USER_EXPLICIT"'], brains.join(', '));
  },

  read(file) {
    const events = [];
    for (const step of jsonLines(file)) {
      if (step.type === 'SYSTEM_MESSAGE' || step.source === 'SYSTEM') continue;
      if (step.type === 'USER_INPUT' || step.source === 'USER_EXPLICIT') {
        events.push({ role: 'user', text: userText(step.content || '') });
      } else if (step.source === 'MODEL' && step.type === 'PLANNER_RESPONSE') {
        events.push({ role: 'assistant', text: (step.content || '').trim() });
      }
    }
    return events;
  },
};
