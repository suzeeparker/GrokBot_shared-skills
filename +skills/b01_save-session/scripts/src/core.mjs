// Shared core: turn grouping, titles, output path routing and the Markdown renderer.
// Nothing here knows about a specific harness; adapters supply [{ role, text }] events.
// The transcript layout follows ../jp61001-01_Transcript-Rules.md.

import fs from 'node:fs';
import path from 'node:path';

const SPEC = /^(a\d{2}-\d{2})_([A-Za-z0-9_-]+)$/i;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function sessionDates(now = new Date()) {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return {
    ymmdd: `${String(now.getFullYear()).slice(-1)}${mm}${dd}`,
    formattedDate: `${MONTHS[now.getMonth()]} ${dd}, ${now.getFullYear()}`,
  };
}

// ---------- turns and titles ----------

function titleFromUser(prompt) {
  const first = prompt.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('>') && !l.startsWith('#'))[0] || '';
  let t = first
    .replace(/^([Cc]an you|[Cc]ould you|[Pp]lease|[Ww]ill you|[Kk]indly|[Hh]ey|[Hh]i|[Hh]ello|[Ss]o),?\s+/i, '')
    .replace(/^i want (?:you to )?/i, '')
    .replace(/^i need (?:you to )?/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[.:]+$/, '')
    .trim();
  if (t) t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.length > 80 ? `${t.slice(0, 77).trim()}...` : t;
}

const GENERIC = /^(audit report|changes summary|verification|how it works|created file)/i;

function titleFromModel(text) {
  const audit = text.match(/^#+\s*Audit Report:?\s*([^\n]+)/m);
  if (audit) {
    let t = audit[1].replace(/[`*]/g, '').trim();
    if (/^Modifications to\s+/i.test(t)) t = t.replace(/^Modifications to\s+.*[\\/]([^\s]+)/i, 'Enhancing `$1`');
    else if (/[\\/]/.test(t)) t = `Development of \`${t.replace(/.*[\\/]([^\s]+)/, '$1')}\``;
    t = t.replace(/^Review & Completion of\s+/i, 'Reviewing ');
    if (t.length > 5 && t.length <= 80) return t;
  }
  const topic = text.match(/^#+\s*(?:\d+\.\s*)?([A-Z][^\n]+)/m);
  if (topic) {
    const t = topic[1].replace(/[`*]/g, '').trim().replace(/^\d+\.\s*/, '');
    if (!GENERIC.test(t) && t.length > 6 && t.length <= 70) return t;
  }
  return '';
}

// titleSource 'model': model header first, user prompt second. 'user': the reverse.
function turnTitle(user, model, titleSource) {
  const [a, b] = titleSource === 'user' ? [titleFromUser(user), titleFromModel(model)] : [titleFromModel(model), titleFromUser(user)];
  return a || b || 'Conversation Turn';
}

// Wrap bare disclosure tags in backticks so they cannot open or close a turn widget.
function sanitize(s) {
  return s.replace(/(?<!`)(<details(?:\s+[^>]*)?>\s*<summary(?:\s+[^>]*)?>|<\/summary>\s*<\/details>|<details(?:\s+[^>]*)?>|<\/details>|<summary(?:\s+[^>]*)?>|<\/summary>)(?!`)/gi, '`$1`');
}

// A user message starts a turn. Assistant text before the first user message is dropped.
export function groupTurns(events, titleSource) {
  const turns = [];
  let cur = null;
  for (const e of events) {
    const text = e.text.replace(/\r\n/g, '\n').trim();
    if (!text) continue;
    if (e.role === 'user') { cur = { user: text, replies: [] }; turns.push(cur); }
    else if (cur) cur.replies.push(text);
  }
  turns.forEach((t, i) => {
    t.n = i + 1;
    t.model = t.replies.join('\n\n');
    t.title = turnTitle(t.user, t.model, titleSource);
  });
  return turns;
}

// ---------- output path ----------

function sessionDirs(docsDir) {
  const found = [];
  const walk = (dir) => {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const sub = path.join(dir, e.name);
      if (/(^|_)sessions?$/i.test(e.name)) found.push(sub);
      else if (!e.name.startsWith('.') && !e.name.startsWith('_')) walk(sub);
    }
  };
  walk(docsDir);
  return found;
}

// If the name ends in _u1.10.YMMDD.NN.md and exists, bump NN until it is free.
function nextFree(file) {
  const m = path.basename(file).match(/^(.*_u1\.10\.\d{5}\.)(\d{2})(\.md)$/i);
  if (!m) return file;
  let seq = parseInt(m[2], 10);
  while (fs.existsSync(file)) file = path.join(path.dirname(file), `${m[1]}${String(++seq).padStart(2, '0')}${m[3]}`);
  return file;
}

// raw: a path, a bare file name, or a spec such as a11-01_Video-Manager.
export function resolveOutputPath(raw, workspaceDir, model) {
  const { ymmdd } = sessionDates();
  const expand = (name) => {
    const m = name.match(SPEC);
    return m ? `${m[1]}_${m[2]}_by${model}_u1.10.${ymmdd}.01.md` : name;
  };

  if (/[\\/]/.test(raw)) {
    const abs = path.resolve(process.cwd(), raw);
    return nextFree(path.join(path.dirname(abs), expand(path.basename(abs))));
  }

  let name = expand(raw);
  if (!name.endsWith('.md')) name += '.md';

  const plusDocs = path.join(workspaceDir, '+docs');
  const docsDir = fs.existsSync(plusDocs) ? plusDocs : path.join(workspaceDir, 'docs');
  if (!fs.existsSync(docsDir)) return nextFree(path.join(workspaceDir, name));

  const all = sessionDirs(docsDir);
  if (all.length === 0) return nextFree(path.join(docsDir, name));

  // Prefer real app folders over templates (a##_...).
  const concrete = all.filter((d) => !d.includes('a##') && !d.includes('_Templates'));
  const dirs = concrete.length ? concrete : all;
  const norm = (d) => d.replace(/\\/g, '/');
  const words = name.split(/[-_.)]/).filter((w) => w.length > 2 && !/^(?:by|md|u\d|\d{2,6}|a\d{2}$|sessions?$)/i.test(w));
  const code = (name.match(/(?:[a-zA-Z]{1,2})?(\d{2})/) || [])[1];
  const hasCode = (d) => norm(d).includes(`a${code}`) || norm(d).includes(`${code}_`);

  const target =
    (code && dirs.find((d) => hasCode(d) && words.some((w) => norm(d).toLowerCase().includes(w.toLowerCase())))) ||
    (code && dirs.find(hasCode)) ||
    words.map((w) => dirs.find((d) => d.toLowerCase().includes(w.toLowerCase()))).find(Boolean) ||
    dirs[0];
  return nextFree(path.join(target, name));
}

// ---------- header and rendering ----------

// The workspace id comes from *.code-workspace, e.g. GrokBot_dev01-owner.
function workspaceId(workspaceDir) {
  try {
    const ws = fs.readdirSync(workspaceDir).find((f) => f.endsWith('.code-workspace'));
    if (ws) return path.basename(ws, '.code-workspace');
  } catch {}
  return path.basename(workspaceDir);
}

export function deriveMeta({ title, outputPath, workspaceDir, model }) {
  const filename = path.basename(outputPath);
  const rel = path.relative(workspaceDir, outputPath);
  let appName = 'Session';
  let appIdentifier = 'a00-01_Session';
  let by = model;

  const fn = filename.match(/^(a\d{2}-\d{2})_([A-Za-z0-9_-]+?)(?:_by([A-Za-z0-9_-]+))?(?:_u1\.\d+.*)?\.md$/i);
  if (fn) {
    appIdentifier = `${fn[1]}_${fn[2]}`;
    appName = fn[2];
    if (fn[3]) by = fn[3];
  } else {
    const doc = rel.match(/\+?docs[\\/](?:a\d+[-_])?([^\\/]+)/i);
    if (doc && doc[1].toLowerCase() !== 'sessions') {
      appName = doc[1].replace(/^a\d+[-_]?/, '');
      appIdentifier = `a00-01_${appName}`;
    }
  }
  if (title) appName = title;
  return { appName, appIdentifier, by, workspaceId: workspaceId(workspaceDir), ...sessionDates() };
}

const STYLE = `<style>
   th { padding: 5px 6px !important; }
   td { padding: 2px 6px !important; }                       /* top, right, bottom, left */
   li { margin:  -6px 16px 4px !important; }                 /* top, right/left, bottom */
   h1 { margin:  8px;        color: blue; font-size: 24px; } /* -6px 6px -6px; */
   h2 { margin:  18px 0 8px; color: blue; font-size: 18px; } /* 12px 6px -8px; */
   h3 { margin:  18px 0 8px; color: blue; font-size: 16px; }
   hr { height:  4px; background-color: #b8a9a9; margin-top: 15px; }
  pre { padding: 6px 9px !important; margin: 0px !important; background-color: #d8d2d2 }
 code { background-color: #d8d2d2; }
 blockquote {  padding: 15px 6px 2px !important; }
.page-break { page-break-before: always; break-before: page; }
details { margin-bottom: 16px; border: 1px solid #d0d7de; border-radius: 6px; padding: 10px 16px; }
summary { font-size: 16px; font-weight: bold; color: blue; cursor: pointer; padding: 4px 0; }
</style>
<!-- ----------------------------------------------------------------------------- -->
<!-- <div class="page-break"><hr style="border-inline-style: dashed;"></div> -->
`;

export function renderTranscript(meta, turns, speaker) {
  let doc = `${STYLE}
<h1>.(${meta.ymmdd}-01_${meta.appName} Session</h1>

<div style="padding-left:20px;">By ${meta.by}, ${meta.formattedDate}, Version 1.10<br>
<h2>App: ${meta.workspaceId} - ${meta.appIdentifier}</h2>

---
`;
  for (const t of turns) {
    const reply = t.model || '*(Response in progress or no model response)*';
    doc += `\n<details>\n<summary>Turn ${t.n}: ${sanitize(t.title)}</summary>\n\n### User\n\n${sanitize(t.user)}\n\n### ${speaker}\n\n${sanitize(reply)}\n\n</details>\n`;
  }
  return doc;
}
