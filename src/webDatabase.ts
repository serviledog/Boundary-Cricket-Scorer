import type { Database } from "./repository";
type Row = Record<string, unknown>;
type State = Record<string, Row[]>;

/** Synchronous, atomic browser storage for the repository's small SQL vocabulary.
 * A committed write reaches durable browser storage before the UI reports success.
 * Keep the existing preview key so earlier browser matches remain available. */
export function createWebDatabase(name: string): Database {
  const key = `boundary-web-db:${name}`;
  let serialized = localStorage.getItem(key);
  let state: State;
  try {
    state = serialized === null ? {} : JSON.parse(serialized);
    if (!state || Array.isArray(state) || typeof state !== "object" ||
      Object.values(state).some(rows => !Array.isArray(rows) || rows.some(r => !r || typeof r !== 'object')))
      throw Error('Invalid database');
  } catch {
    throw Error("Saved browser data could not be read. It has not been reset. Restore a backup or contact support before clearing website data.");
  }
  // Fail early in restricted/private browser contexts that reject persistence.
  const probe = `${key}:check`;
  if (serialized !== null) localStorage.setItem(key, serialized);
  else { localStorage.setItem(probe, '1'); localStorage.removeItem(probe); }
  let transaction: State | null = null;
  const clone = () => JSON.parse(JSON.stringify(state)) as State;
  const table = (name: string) => (state[name] ||= []);
  function assertCurrent() {
    if (localStorage.getItem(key) !== serialized)
      throw Error("This match data changed in another window. Close the other window and reopen this app before scoring.");
  }
  function persist() {
    assertCurrent();
    const next = JSON.stringify(state);
    try { localStorage.setItem(key, next); }
    catch { throw Error("Could not save to this browser. Storage may be full or blocked. Export a backup before continuing; this change was not saved."); }
    serialized = next;
  }
  function predicate(where: string, values: (string | number)[]): (row: Row) => boolean {
    let index = 0;
    const checks = where.split(/ AND /i).map(part => {
      const m = part.trim().match(/^(\w+)\s*=\s*(\?|\d+)$/);
      if (!m) throw Error(`Unsupported browser filter: ${part}`);
      const value = m[2] === '?' ? values[index++] : Number(m[2]);
      return (row: Row) => (row[m[1]] ?? (m[1] === 'undone' ? 0 : undefined)) === value;
    });
    return row => checks.every(check => check(row));
  }
  return {
    execSync(sql) {
      if (/^BEGIN/i.test(sql)) {
        if (transaction) throw Error('A browser transaction is already active.');
        assertCurrent(); transaction = clone();
      } else if (/^COMMIT/i.test(sql)) {
        if (!transaction) throw Error('No browser transaction is active.');
        const previous = transaction;
        try { persist(); transaction = null; }
        catch (error) { state = previous; transaction = null; throw error; }
      } else if (/^ROLLBACK/i.test(sql)) {
        if (transaction) state = transaction;
        transaction = null;
      } else if (!sql.startsWith('PRAGMA')) throw Error('Unsupported browser schema operation.');
    },
    runSync(sql, ...params) {
      assertCurrent();
      const before = transaction ? null : clone();
      try {
        const normalized = sql.replace(/\s+/g, ' ').trim();
        if (normalized.startsWith('INSERT INTO ')) {
          const m = normalized.match(/^INSERT INTO (\w+)\(([^)]+)\) VALUES \(([^)]+)\)/i);
          if (!m) throw Error('Unsupported browser insert.');
          let index = 0;
          const values = m[3].split(',').map(v => v.trim() === '?' ? params[index++] : Number(v));
          const row: Row = Object.fromEntries(m[2].split(',').map((c,i) => [c.trim(), values[i]]));
          const rows = table(m[1]);
          if (m[1] === 'events' || m[1] === 'event_revisions') {
            row.id = rows.reduce((max,r) => Math.max(max, Number(r.id) || 0),0)+1;
            if (m[1] === 'events' && row.undone === undefined) row.undone = 0;
          }
          const id = row.id ?? row.key;
          const existing = rows.findIndex(r => (r.id ?? r.key) === id);
          if (existing >= 0) {
            if (!normalized.includes('ON CONFLICT')) throw Error('This record already exists.');
            rows[existing] = { ...rows[existing], ...row };
          } else rows.push(row);
        } else if (normalized.startsWith('UPDATE ')) {
          const m = normalized.match(/^UPDATE (\w+) SET (.+?) WHERE (.+)$/i);
          if (!m) throw Error('Unsupported browser update.');
          let index = 0;
          const updates = Object.fromEntries(m[2].split(',').map(a => {
            const pair = a.trim().match(/^(\w+)\s*=\s*(\?|\d+)$/);
            if (!pair) throw Error('Unsupported browser assignment.');
            return [pair[1], pair[2] === '?' ? params[index++] : Number(pair[2])];
          }));
          let matches: (row: Row) => boolean;
          if (m[3].startsWith('id=(SELECT MAX(id)')) {
            const latest = table(m[1]).filter(r => r.match_id === params[index] && !r.undone)
              .reduce((max,r) => Math.max(max,Number(r.id)),0);
            matches = r => r.id === latest;
          } else matches = predicate(m[3],params.slice(index));
          table(m[1]).filter(matches).forEach(row => Object.assign(row,updates));
        } else if (normalized.startsWith('DELETE FROM ')) {
          const m = normalized.match(/^DELETE FROM (\w+) WHERE (.+)$/i);
          if (!m) throw Error('Unsupported browser deletion.');
          const matches = predicate(m[2],params);
          state[m[1]] = table(m[1]).filter(r => !matches(r));
        } else throw Error('Unsupported browser write.');
        if (!transaction) persist();
      } catch (error) { if (before) state = before; throw error; }
    },
    getAllSync<T>(sql: string, ...params: (string | number)[]): T[] {
      const m = sql.replace(/\s+/g,' ').trim().match(/^SELECT (.+?) FROM (\w+)(?: WHERE (.*?))?(?: ORDER BY (\w+)(?: (DESC|ASC))?)?$/i);
      if (!m) throw Error(`Unsupported browser query: ${sql}`);
      let rows = [...table(m[2])];
      if (m[3]) rows = rows.filter(predicate(m[3],params));
      if (m[4] === 'rowid') { if (m[5] === 'DESC') rows.reverse(); }
      else if (m[4]) rows.sort((a,b) => {
        const av=a[m[4]],bv=b[m[4]];
        const result= typeof av === 'number' && typeof bv === 'number' ? av-bv : String(av).localeCompare(String(bv));
        return m[5] === 'DESC' ? -result : result;
      });
      return rows.map(row => m[1] === '*' ? {...row} as T : Object.fromEntries(m[1].split(',').map(c => [c.trim(),row[c.trim()]])) as T);
    },
  };
}
