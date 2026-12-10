
import { DatabaseSync } from 'node:sqlite'

export function mergeTables(tmp, out) {
  const target = new DatabaseSync(out)
  const source = new DatabaseSync(tmp)
  try {
    target.exec('PRAGMA busy_timeout = 5000')
    target.exec('PRAGMA foreign_keys = OFF')
    const tables = source
      .prepare("select name, type, sql from sqlite_master where type in ('table','index','trigger') and name not like 'sqlite_%' order by rowid")
      .all()
    target.exec('BEGIN IMMEDIATE')
    try {
      target.exec(`ATTACH DATABASE '${tmp.replace(/'/g, "''")}' AS src`)
      for (const table of tables) {
        const name = String(table.name)
        const safe = name.replace(/"/g, '""')
        if (table.type !== 'table') {
          try { if (table.sql) target.exec(String(table.sql)) } catch {  }
          continue
        }
        if (table.sql) {
          
          const exists = target.prepare("select 1 as hit from sqlite_master where type='table' and name = ?").get(name)
          if (exists === undefined) target.exec(String(table.sql))
        }
        target.exec(`DELETE FROM main."${safe}"`)
        target.exec(`INSERT INTO main."${safe}" SELECT * FROM src."${safe}"`)
      }
      target.exec('COMMIT')
    } catch (error) {
      try { target.exec('ROLLBACK') } catch {  }
      throw error
    } finally {
      try { target.exec('DETACH DATABASE src') } catch {  }
      target.exec('PRAGMA foreign_keys = ON')
    }
    
    try { target.exec('PRAGMA wal_checkpoint(TRUNCATE)') } catch {  }
  } finally {
    source.close()
    target.close()
  }
}
