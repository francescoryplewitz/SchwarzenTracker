const fs = require('node:fs')
const fsp = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { execFileSync } = require('node:child_process')
const { pipeline } = require('node:stream/promises')

const identifier = value => `"${value.replaceAll('"', '""')}"`

const literal = value => `'${value.replaceAll("'", "''")}'`

function dependencyQuery (schema) {
  const namespace = (catalog, object, identified) => `COALESCE(${identified}.schema, (
    SELECT n.nspname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE c.oid=CASE ${catalog}
      WHEN 'pg_rewrite'::regclass THEN (SELECT ev_class FROM pg_rewrite WHERE oid=${object})
      WHEN 'pg_trigger'::regclass THEN (SELECT tgrelid FROM pg_trigger WHERE oid=${object})
      WHEN 'pg_attrdef'::regclass THEN (SELECT adrelid FROM pg_attrdef WHERE oid=${object})
    END))`
  return `SELECT count(*) FROM pg_depend d
    CROSS JOIN LATERAL pg_identify_object(d.classid,d.objid,d.objsubid) a
    CROSS JOIN LATERAL pg_identify_object(d.refclassid,d.refobjid,d.refobjsubid) b
    CROSS JOIN LATERAL (SELECT ${namespace('d.classid', 'd.objid', 'a')} AS source, ${namespace('d.refclassid', 'd.refobjid', 'b')} AS target) scopes
    WHERE (scopes.source = ${literal(schema)} AND scopes.target IS NOT NULL AND scopes.target <> ${literal(schema)} AND scopes.target <> 'information_schema' AND left(scopes.target,3) <> 'pg_')
       OR (scopes.target = ${literal(schema)} AND scopes.source IS NOT NULL AND scopes.source <> ${literal(schema)} AND scopes.source <> 'information_schema' AND left(scopes.source,3) <> 'pg_')`
}

// pg_dump separates COPY payloads from SQL. Literal text must never be schema-remapped.
function createSchemaMapper (sourceSchema, targetSchema) {
  let copying = false
  let quote = null
  let blockComment = false
  let searchPath = false
  return line => {
    if (copying) {
      if (line === '\\.') copying = false
      return line
    }
    if (quote == null && /^SET transaction_timeout = /.test(line)) return ''
    let output = ''
    let index = 0
    while (index < line.length) {
      const rest = line.slice(index)
      if (quote != null) {
        const end = rest.indexOf(quote)
        if (end === -1) return output + rest
        output += rest.slice(0, end + quote.length)
        index += end + quote.length
        if (quote === "'" && line[index] === "'") {
          output += "'"
          index++
        } else quote = null
        continue
      }
      if (blockComment) {
        const end = rest.indexOf('*/')
        if (end === -1) return output + rest
        output += rest.slice(0, end + 2)
        index += end + 2
        blockComment = false
        continue
      }
      if (rest.startsWith('--')) return output + rest
      if (rest.startsWith('/*')) {
        blockComment = true
        output += '/*'
        index += 2
        continue
      }
      const dollar = rest.match(/^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/)
      if (dollar != null) {
        quote = dollar[0]
        output += quote
        index += quote.length
        continue
      }
      if (rest[0] === "'") {
        const literal = rest.match(/^'(?:''|\\.|[^'\\])*'/)
        if (literal == null) {
          quote = "'"
          output += "'"
          index++
          continue
        }
        const value = literal[0]
        const reference = /^\s*::\s*(?:pg_catalog\.)?reg(?:class|type|namespace)\b/.test(rest.slice(value.length)) || /\b(?:nextval|currval|setval)\(\s*$/.test(output)
        const prefix = `'${sourceSchema}.`
        const quotedPrefix = `'${identifier(sourceSchema)}.`
        if (reference && value.startsWith(prefix)) output += `'${identifier(targetSchema)}.${value.slice(prefix.length)}`
        else if (reference && value.startsWith(quotedPrefix)) output += `'${identifier(targetSchema)}.${value.slice(quotedPrefix.length)}`
        else output += value
        index += value.length
        continue
      }
      const token = rest.match(/^(?:"(?:""|[^"])*"|[A-Za-z_][A-Za-z0-9_$]*)/)
      if (token != null) {
        const text = token[0]
        const value = text[0] === '"' ? text.slice(1, -1).replaceAll('""', '"') : text.toLowerCase()
        const schemaPosition = /^\s*\./.test(rest.slice(text.length)) || /\bSCHEMA\s+(?:IF\s+NOT\s+EXISTS\s+)?$/i.test(output) || searchPath
        output += value === sourceSchema && schemaPosition ? identifier(targetSchema) : text
        if (text.toUpperCase() === 'SEARCH_PATH') searchPath = true
        index += text.length
        continue
      }
      output += rest[0]
      if (rest[0] === ';') {
        searchPath = false
      }
      index++
    }
    if (/^COPY .* FROM stdin;$/.test(line)) copying = true
    return output.replace(/^CREATE SCHEMA (?!IF NOT EXISTS )/, 'CREATE SCHEMA IF NOT EXISTS ')
  }
}

async function restoreSchema ({ dumpFile, sourceSchema, databaseUrl }, execute = execFileSync) {
  const target = new URL(databaseUrl)
  const targetSchema = target.searchParams.get('schema')
  if (!/^[A-Za-z0-9_-]+$/.test(sourceSchema) || targetSchema == null || !/^[A-Za-z0-9_-]+$/.test(targetSchema)) throw new Error('Source and target schema may only contain letters, digits, underscores and hyphens')
  const dbEnv = {
    ...process.env,
    PGHOST: target.hostname,
    PGPORT: target.port === '' ? '5432' : target.port,
    PGUSER: decodeURIComponent(target.username),
    PGPASSWORD: decodeURIComponent(target.password),
    PGDATABASE: target.pathname.slice(1)
  }
  const run = (command, args) => execute(command, args, { env: dbEnv, stdio: 'inherit' })
  const work = await fsp.mkdtemp(path.join(os.tmpdir(), 'schema-restore-'))
  const rawFile = path.join(work, 'source.sql')
  const sqlFile = path.join(work, 'target.sql')
  try {
    const file = await fsp.open(dumpFile)
    const header = Buffer.alloc(5)
    await file.read(header, 0, 5, 0)
    await file.close()
    if (header.toString() === 'PGDMP') run('pg_restore', ['--schema', sourceSchema, '--strict-names', '--no-owner', '--no-privileges', '--file', rawFile, dumpFile])
    const mapped = createSchemaMapper(sourceSchema, targetSchema)
    await pipeline(
      fs.createReadStream(header.toString() === 'PGDMP' ? rawFile : dumpFile, { encoding: 'utf8' }),
      async function * (chunks) {
        let rest = ''
        for await (const chunk of chunks) {
          const lines = (rest + chunk).split('\n')
          rest = lines.pop()
          for (const line of lines) yield mapped(line.replace(/\r$/, '')) + '\n'
        }
        if (rest !== '') yield mapped(rest.replace(/\r$/, '')) + '\n'
      },
      fs.createWriteStream(sqlFile, { mode: 0o600 })
    )
    const dependencies = execute('psql', ['-X', '--no-password', '--tuples-only', '--no-align', '--set', 'ON_ERROR_STOP=1', '--command', dependencyQuery(targetSchema)], { env: dbEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
    if (dependencies !== '0') throw new Error('Target schema has cross-schema dependencies')
    run('psql', ['-X', '--no-password', '--set', 'ON_ERROR_STOP=1', '--command', `DROP SCHEMA IF EXISTS ${identifier(targetSchema)} CASCADE; CREATE SCHEMA ${identifier(targetSchema)};`])
    run('psql', ['-X', '--no-password', '--single-transaction', '--set', 'ON_ERROR_STOP=1', '--file', sqlFile])
  } finally {
    await fsp.rm(work, { recursive: true, force: true })
  }
}

module.exports = { createSchemaMapper, restoreSchema, dependencyQuery }
