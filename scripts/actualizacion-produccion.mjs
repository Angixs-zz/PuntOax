// Une la preparación, las migraciones 001–007 y la comprobación en una transacción.
// Solo imprime el SQL: no se conecta a ninguna base.
import { readFileSync, readdirSync } from 'node:fs'

const root = new URL('../supabase/', import.meta.url)
const read = (path) => readFileSync(new URL(path, root), 'utf8')
const migrations = readdirSync(new URL('migrations/', root))
  .filter((name) => /^00[1-7]_.*\.sql$/.test(name))
  .sort()
if (migrations.length !== 7) throw new Error('Se esperaban las migraciones 001 a 007.')
const parts = [
  'upgrades/2026-12-antes.sql',
  ...migrations.map((name) => `migrations/${name}`),
  'upgrades/2026-12-despues.sql',
]
const body = parts.map((path) => `-- ${path}\n${read(path).replace(/^(begin|commit);\s*$/gm, '')}`)
process.stdout.write(`begin;\n${body.join('\n')}\ncommit;\n`)
