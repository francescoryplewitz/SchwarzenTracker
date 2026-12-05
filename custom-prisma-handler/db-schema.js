const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const rootDir = path.resolve(__dirname, '..')
const schemaPath = path.resolve(rootDir, 'prisma/schema.prisma')
const prismaCliPath = require.resolve('prisma/build/index.js')

const targetAliases = {
  dev: 'development',
  local: 'development',
  test: 'test',
  prod: 'production'
}

const commands = ['diff', 'plan', 'apply', 'check', 'reset']

const addNpmConfigFlags = (options) => {
  if (process.env.npm_config_allow_loss === 'true') {
    options['allow-loss'] = true
  }

  if (process.env.npm_config_sql === 'true') {
    options.sql = true
  }
}

const parseOptions = (args) => {
  const options = {}
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (!arg.startsWith('--')) {
      options._ = options._ || []
      options._.push(arg)
      continue
    }

    const [key, inlineValue] = arg.slice(2).split('=')
    if (inlineValue !== undefined) {
      options[key] = inlineValue
      continue
    }

    const nextArg = args[index + 1]
    if (nextArg && !nextArg.startsWith('--')) {
      options[key] = nextArg
      index++
      continue
    }

    options[key] = true
  }

  addNpmConfigFlags(options)

  return options
}

const readJson = (filePath) => {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'))
}

const loadTargetConfig = (target) => {
  const secretsPath = path.resolve(rootDir, '.secrets.json')
  const privateSecretsPath = path.resolve(rootDir, '.secrets-private.json')
  const secrets = readJson(secretsPath)
  const config = secrets[target] || {}

  if (target === 'production' && fs.existsSync(privateSecretsPath)) {
    Object.assign(config, readJson(privateSecretsPath))
  }

  return config
}

const buildDatabaseUrl = (db) => {
  const databaseUrl = new URL(`${db.type}://${db.host}:${db.port}/${db.database}`)
  databaseUrl.username = db.username
  databaseUrl.password = db.password
  databaseUrl.searchParams.set('schema', db.schema)
  return databaseUrl.toString()
}

const redactUrl = (databaseUrl) => {
  const url = new URL(databaseUrl)
  if (url.password) {
    url.password = '***'
  }
  return url.toString()
}

const resolveTarget = (options) => {
  if (options.url) {
    return {
      name: options.target || 'custom',
      url: options.url
    }
  }

  const requestedTarget = options.target || process.env.NODE_ENV || 'development'
  const target = targetAliases[requestedTarget] || requestedTarget
  const config = loadTargetConfig(target)

  if (!config.db) {
    throw new Error(`Keine Datenbank-Konfiguration für Target "${target}" gefunden`)
  }

  return {
    name: target,
    url: buildDatabaseUrl(config.db)
  }
}

const getSchemaName = (databaseUrl) => {
  const url = new URL(databaseUrl)
  return url.searchParams.get('schema') || 'public'
}

const quoteIdent = (value) => {
  return `"${value.replace(/"/g, '""')}"`
}

const tableSql = (schema, table) => {
  return `${quoteIdent(schema)}.${quoteIdent(table)}`
}

const runPrisma = (databaseUrl, args, input) => {
  const result = spawnSync(process.execPath, [prismaCliPath, ...args], {
    cwd: rootDir,
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL: databaseUrl, PRISMA_HIDE_UPDATE_MESSAGE: 'true' },
    input
  })

  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout).trim())
  }

  return result.stdout
}

const createPrismaClient = (databaseUrl) => {
  const { PrismaClient } = require('@prisma/client')
  const { PrismaPg } = require('@prisma/adapter-pg')
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }, { schema: getSchemaName(databaseUrl) })
  })
}

const schemaExists = async (databaseUrl, schema) => {
  const prisma = createPrismaClient(databaseUrl)
  try {
    const result = await prisma.$queryRawUnsafe(`
      SELECT EXISTS (
        SELECT 1
        FROM information_schema.schemata
        WHERE schema_name = '${schema.replace(/'/g, "''")}'
      ) AS "exists"
    `)
    return result[0].exists
  } finally {
    await prisma.$disconnect()
  }
}

const buildDiffArgs = (state, script) => {
  const args = ['migrate', 'diff']
  if (state.exists) {
    args.push('--from-config-datasource')
  } else {
    args.push('--from-empty')
  }
  args.push('--to-schema', schemaPath)
  if (script) {
    args.push('--script')
  }
  return args
}

const createDiffSql = (databaseUrl, state) => {
  return runPrisma(databaseUrl, buildDiffArgs(state, true))
}

const createDiffSummary = (databaseUrl, state) => {
  return runPrisma(databaseUrl, buildDiffArgs(state, false))
}

const stripSqlComments = (sql) => {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^--.*$/gm, '')
}

const splitStatements = (sql) => {
  return stripSqlComments(sql)
    .split(';')
    .map(statement => statement.trim())
    .filter(statement => statement)
}

const parseColumnList = (list) => {
  const columns = []
  const matches = list.matchAll(/"([^"]+)"/g)
  for (const match of matches) {
    columns.push(match[1])
  }
  return columns
}

const normalizeSql = (statement) => {
  return statement.replace(/\s+/g, ' ').trim()
}

const parseAddColumns = (schema, table, definitions, statement) => {
  return definitions.split(/,\s+ADD\s+COLUMN\s+/i).map((definition) => {
    const match = definition.match(/^"([^"]+)"\s+([\s\S]+)$/)
    return {
      type: 'addColumn',
      schema,
      table,
      column: match[1],
      definition: match[2],
      statement
    }
  })
}

const parseStatement = (statement) => {
  const normalizedStatement = normalizeSql(statement)
  let match = normalizedStatement.match(/^DROP\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"/i)
  if (match) {
    return { type: 'dropTable', schema: match[1], table: match[2], statement }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+DROP\s+COLUMN\s+"([^"]+)"/i)
  if (match) {
    return { type: 'dropColumn', schema: match[1], table: match[2], column: match[3], statement }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ALTER\s+COLUMN\s+"([^"]+)"\s+SET\s+NOT\s+NULL/i)
  if (match) {
    return { type: 'setNotNull', schema: match[1], table: match[2], column: match[3], statement }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ADD\s+COLUMN\s+([\s\S]+)$/i)
  if (match) {
    return parseAddColumns(match[1], match[2], match[3], statement)
  }

  match = normalizedStatement.match(/^CREATE\s+UNIQUE\s+INDEX\s+"([^"]+)"\s+ON\s+(?:"([^"]+)"\.)?"([^"]+)"\s*\(([\s\S]+)\)$/i)
  if (match) {
    return {
      type: 'createUniqueIndex',
      name: match[1],
      schema: match[2],
      table: match[3],
      columns: parseColumnList(match[4]),
      statement
    }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ADD\s+CONSTRAINT\s+"([^"]+)"\s+UNIQUE\s+\(([\s\S]+)\)$/i)
  if (match) {
    return {
      type: 'addUniqueConstraint',
      schema: match[1],
      table: match[2],
      name: match[3],
      columns: parseColumnList(match[4]),
      statement
    }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ADD\s+CONSTRAINT\s+"([^"]+)"\s+FOREIGN\s+KEY\s+\(([\s\S]+)\)\s+REFERENCES\s+(?:"([^"]+)"\.)?"([^"]+)"\(([\s\S]+)\)/i)
  if (match) {
    return {
      type: 'addForeignKey',
      schema: match[1],
      table: match[2],
      name: match[3],
      columns: parseColumnList(match[4]),
      referenceSchema: match[5],
      referenceTable: match[6],
      referenceColumns: parseColumnList(match[7]),
      statement
    }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ALTER\s+COLUMN\s+"([^"]+)"\s+(?:TYPE|SET\s+DATA\s+TYPE)\s+([\s\S]+)$/i)
  if (match) {
    return { type: 'alterColumnType', schema: match[1], table: match[2], column: match[3], definition: match[4], statement }
  }

  match = normalizedStatement.match(/^DROP\s+TYPE\s+(?:"([^"]+)"\.)?"([^"]+)"/i)
  if (match) {
    return { type: 'dropType', schema: match[1], name: match[2], statement }
  }

  match = normalizedStatement.match(/^CREATE\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"/i)
  if (match) {
    return { type: 'createTable', schema: match[1], table: match[2], statement }
  }

  match = normalizedStatement.match(/^CREATE\s+TYPE\s+(?:"([^"]+)"\.)?"([^"]+)"/i)
  if (match) {
    return { type: 'createType', schema: match[1], name: match[2], statement }
  }

  match = normalizedStatement.match(/^CREATE\s+INDEX\s+"([^"]+)"\s+ON\s+(?:"([^"]+)"\.)?"([^"]+)"/i)
  if (match) {
    return { type: 'createIndex', name: match[1], schema: match[2], table: match[3], statement }
  }

  match = normalizedStatement.match(/^DROP\s+INDEX\s+(?:"([^"]+)"\.)?"([^"]+)"/i)
  if (match) {
    return { type: 'dropIndex', schema: match[1], name: match[2], statement }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+DROP\s+CONSTRAINT\s+"([^"]+)"/i)
  if (match) {
    return { type: 'dropConstraint', schema: match[1], table: match[2], name: match[3], statement }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ALTER\s+COLUMN\s+"([^"]+)"\s+DROP\s+NOT\s+NULL/i)
  if (match) {
    return { type: 'dropNotNull', schema: match[1], table: match[2], column: match[3], statement }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ALTER\s+COLUMN\s+"([^"]+)"\s+SET\s+DEFAULT/i)
  if (match) {
    return { type: 'setDefault', schema: match[1], table: match[2], column: match[3], statement }
  }

  match = normalizedStatement.match(/^ALTER\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ALTER\s+COLUMN\s+"([^"]+)"\s+DROP\s+DEFAULT/i)
  if (match) {
    return { type: 'dropDefault', schema: match[1], table: match[2], column: match[3], statement }
  }

  match = normalizedStatement.match(/^ALTER\s+TYPE\s+(?:"([^"]+)"\.)?"([^"]+)"\s+ADD\s+VALUE/i)
  if (match) {
    return { type: 'alterType', schema: match[1], name: match[2], statement }
  }

  return { type: 'other', statement }
}

const parseOperations = (sql) => {
  return splitStatements(sql).flatMap(parseStatement)
}

const countRows = async (prisma, schema, table) => {
  const result = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS count FROM ${tableSql(schema, table)}`)
  return result[0].count
}

const countNonNullRows = async (prisma, schema, table, column) => {
  const result = await prisma.$queryRawUnsafe(`
    SELECT COUNT(*)::int AS count
    FROM ${tableSql(schema, table)}
    WHERE ${quoteIdent(column)} IS NOT NULL
  `)
  return result[0].count
}

const countNullRows = async (prisma, schema, table, column) => {
  const result = await prisma.$queryRawUnsafe(`
    SELECT COUNT(*)::int AS count
    FROM ${tableSql(schema, table)}
    WHERE ${quoteIdent(column)} IS NULL
  `)
  return result[0].count
}

const countDuplicateRows = async (prisma, schema, table, columns) => {
  const columnSql = columns.map(quoteIdent).join(', ')
  const notNullSql = columns.map(column => `${quoteIdent(column)} IS NOT NULL`).join(' AND ')
  const result = await prisma.$queryRawUnsafe(`
    SELECT COUNT(*)::int AS count
    FROM (
      SELECT 1
      FROM ${tableSql(schema, table)}
      WHERE ${notNullSql}
      GROUP BY ${columnSql}
      HAVING COUNT(*) > 1
    ) duplicates
  `)
  return result[0].count
}

const getExistingColumns = async (prisma, schema, table, columns) => {
  const columnList = columns.map(column => `'${column.replace(/'/g, "''")}'`).join(', ')
  const result = await prisma.$queryRawUnsafe(`
    SELECT column_name AS name
    FROM information_schema.columns
    WHERE table_schema = '${schema.replace(/'/g, "''")}'
      AND table_name = '${table.replace(/'/g, "''")}'
      AND column_name IN (${columnList})
  `)
  return result.map(row => row.name)
}

const hasColumns = async (prisma, schema, table, columns) => {
  const existingColumns = await getExistingColumns(prisma, schema, table, columns)
  return existingColumns.length === columns.length
}

const columnKey = (schema, table, column) => {
  return `${schema}.${table}.${column}`
}

const tableKey = (schema, table) => {
  return `${schema}.${table}`
}

const getAddedColumn = (context, schema, table, column) => {
  return context.addedColumns.get(columnKey(schema, table, column))
}

const hasOnlyNewColumns = (context, schema, table, columns) => {
  return columns.every(column => getAddedColumn(context, schema, table, column))
}

const isCreatedTable = (context, schema, table) => {
  return context.createdTables.has(tableKey(schema, table))
}

const countForeignKeyOrphans = async (prisma, schema, operation) => {
  const sourceAlias = quoteIdent('source')
  const targetAlias = quoteIdent('target')
  const referenceSchema = operation.referenceSchema || schema
  const joinSql = operation.columns
    .map((column, index) => `${sourceAlias}.${quoteIdent(column)} = ${targetAlias}.${quoteIdent(operation.referenceColumns[index])}`)
    .join(' AND ')
  const notNullSql = operation.columns
    .map(column => `${sourceAlias}.${quoteIdent(column)} IS NOT NULL`)
    .join(' AND ')
  const result = await prisma.$queryRawUnsafe(`
    SELECT COUNT(*)::int AS count
    FROM ${tableSql(schema, operation.table)} ${sourceAlias}
    LEFT JOIN ${tableSql(referenceSchema, operation.referenceTable)} ${targetAlias}
      ON ${joinSql}
    WHERE ${notNullSql}
      AND ${targetAlias}.${quoteIdent(operation.referenceColumns[0])} IS NULL
  `)
  return result[0].count
}

const getTargetType = (definition) => {
  return normalizeSql(definition).replace(/\s+USING\s+[\s\S]+$/i, '')
}

const getCharacterLimit = (targetType) => {
  const match = targetType.match(/^(?:CHARACTER\s+VARYING|VARCHAR|CHARACTER|CHAR)\((\d+)\)$/i)
  if (match) {
    return Number(match[1])
  }
}

const countLengthOverflowRows = async (prisma, schema, table, column, limit) => {
  const result = await prisma.$queryRawUnsafe(`
    SELECT COUNT(*)::int AS count
    FROM ${tableSql(schema, table)}
    WHERE ${quoteIdent(column)} IS NOT NULL
      AND LENGTH(${quoteIdent(column)}::text) > ${limit}
  `)
  return result[0].count
}

const checkColumnCast = async (prisma, schema, table, column, targetType) => {
  try {
    await prisma.$queryRawUnsafe(`
      SELECT COUNT(*)::int AS count
      FROM ${tableSql(schema, table)}
      WHERE ${quoteIdent(column)} IS NOT NULL
        AND (${quoteIdent(column)}::${targetType}) IS NOT NULL
    `)
    return { canCast: true }
  } catch (error) {
    return {
      canCast: false,
      message: error.message
    }
  }
}

const addFinding = (findings, level, message, operation, count, options = {}) => {
  findings.push({
    level,
    message,
    operation,
    count,
    allowLoss: options.allowLoss === true
  })
}

const summarizeStatement = (statement) => {
  return normalizeSql(statement).slice(0, 180)
}

const analyzeOperation = async (prisma, schema, operation, findings, context) => {
  const operationSchema = operation.schema || schema

  if (operation.type === 'createTable') {
    addFinding(findings, 'info', `Tabelle ${operation.table} wird neu angelegt`, operation)
    return
  }

  if (operation.type === 'createType') {
    addFinding(findings, 'info', `Enum/Typ ${operation.name} wird neu angelegt`, operation)
    return
  }

  if (operation.type === 'createIndex') {
    addFinding(findings, 'info', `Index ${operation.name} wird neu angelegt`, operation)
    return
  }

  if (operation.type === 'dropTable') {
    const rows = await countRows(prisma, operationSchema, operation.table)
    const level = rows > 0 ? 'blocked' : 'warning'
    addFinding(findings, level, `Tabelle ${operation.table} wird gelöscht, ${rows} Zeilen betroffen`, operation, rows, { allowLoss: rows > 0 })
    return
  }

  if (operation.type === 'dropColumn') {
    const rows = await countNonNullRows(prisma, operationSchema, operation.table, operation.column)
    const level = rows > 0 ? 'blocked' : 'warning'
    addFinding(findings, level, `Spalte ${operation.table}.${operation.column} wird gelöscht, ${rows} nicht-leere Werte betroffen`, operation, rows, { allowLoss: rows > 0 })
    return
  }

  if (operation.type === 'setNotNull') {
    if (isCreatedTable(context, operationSchema, operation.table)) {
      addFinding(findings, 'info', `Neue Tabelle ${operation.table} enthält required Spalte ${operation.column}, kein Datencheck notwendig`, operation)
      return
    }

    const columnExists = await hasColumns(prisma, operationSchema, operation.table, [operation.column])
    const addedColumn = getAddedColumn(context, operationSchema, operation.table, operation.column)
    if (!columnExists && addedColumn) {
      const rows = await countRows(prisma, operationSchema, operation.table)
      const level = rows > 0 && !/DEFAULT/i.test(addedColumn.definition) ? 'blocked' : 'info'
      addFinding(findings, level, `Neue required Spalte ${operation.table}.${operation.column} ohne bestehende Werte, ${rows} bestehende Zeilen gefunden`, operation, rows)
      return
    }

    const rows = await countNullRows(prisma, operationSchema, operation.table, operation.column)
    const level = rows > 0 ? 'blocked' : 'info'
    addFinding(findings, level, `Spalte ${operation.table}.${operation.column} wird required, ${rows} NULL-Werte gefunden`, operation, rows)
    return
  }

  if (operation.type === 'addColumn' && /NOT\s+NULL/i.test(operation.definition) && !/DEFAULT/i.test(operation.definition)) {
    if (isCreatedTable(context, operationSchema, operation.table)) {
      addFinding(findings, 'info', `Required Spalte ${operation.table}.${operation.column} gehört zu neuer Tabelle, kein Datencheck notwendig`, operation)
      return
    }

    const rows = await countRows(prisma, operationSchema, operation.table)
    const level = rows > 0 ? 'blocked' : 'info'
    addFinding(findings, level, `Required Spalte ${operation.table}.${operation.column} ohne Default, ${rows} bestehende Zeilen gefunden`, operation, rows)
    return
  }

  if (operation.type === 'addColumn') {
    addFinding(findings, 'info', `Spalte ${operation.table}.${operation.column} wird neu angelegt`, operation)
    return
  }

  if (operation.type === 'createUniqueIndex' || operation.type === 'addUniqueConstraint') {
    if (isCreatedTable(context, operationSchema, operation.table)) {
      addFinding(findings, 'info', `Unique Constraint auf neuer Tabelle ${operation.table}, kein Datencheck notwendig`, operation)
      return
    }

    const columnsExist = await hasColumns(prisma, operationSchema, operation.table, operation.columns)
    if (!columnsExist && hasOnlyNewColumns(context, operationSchema, operation.table, operation.columns)) {
      addFinding(findings, 'info', `Unique Constraint auf neu angelegten Spalten ${operation.table}(${operation.columns.join(', ')}), kein Datencheck notwendig`, operation)
      return
    }

    const rows = await countDuplicateRows(prisma, operationSchema, operation.table, operation.columns)
    const level = rows > 0 ? 'blocked' : 'info'
    addFinding(findings, level, `Unique Constraint auf ${operation.table}(${operation.columns.join(', ')}) findet ${rows} doppelte Werte`, operation, rows)
    return
  }

  if (operation.type === 'addForeignKey') {
    if (isCreatedTable(context, operationSchema, operation.table)) {
      addFinding(findings, 'info', `Foreign Key ${operation.name} gehört zu neuer Tabelle, kein Orphan-Check notwendig`, operation)
      return
    }

    const sourceColumnsExist = await hasColumns(prisma, operationSchema, operation.table, operation.columns)
    if (!sourceColumnsExist) {
      addFinding(findings, 'info', `Foreign Key ${operation.name} nutzt neu angelegte Spalten, kein Orphan-Check notwendig`, operation)
      return
    }

    const rows = await countForeignKeyOrphans(prisma, operationSchema, operation)
    const level = rows > 0 ? 'blocked' : 'info'
    addFinding(findings, level, `Foreign Key ${operation.name} findet ${rows} verwaiste Datensätze`, operation, rows)
    return
  }

  if (operation.type === 'alterColumnType') {
    const targetType = getTargetType(operation.definition)
    const characterLimit = getCharacterLimit(targetType)
    if (characterLimit) {
      const overflowRows = await countLengthOverflowRows(prisma, operationSchema, operation.table, operation.column, characterLimit)
      if (overflowRows > 0) {
        addFinding(findings, 'blocked', `Typänderung für ${operation.table}.${operation.column} auf ${targetType} würde ${overflowRows} Werte kürzen`, operation, overflowRows)
        return
      }
    }

    const castResult = await checkColumnCast(prisma, operationSchema, operation.table, operation.column, targetType)
    if (!castResult.canCast) {
      addFinding(findings, 'blocked', `Typänderung für ${operation.table}.${operation.column} auf ${targetType} kann bestehende Werte nicht casten: ${summarizeStatement(castResult.message)}`, operation)
      return
    }

    addFinding(findings, 'warning', `Typänderung für ${operation.table}.${operation.column} auf ${targetType}: Cast-Check erfolgreich, fachlich prüfen`, operation)
    return
  }

  if (operation.type === 'dropType') {
    addFinding(findings, 'warning', `Enum/Typ ${operation.name} wird gelöscht`, operation)
    return
  }

  if (operation.type === 'dropIndex') {
    addFinding(findings, 'warning', `Index ${operation.name} wird gelöscht`, operation)
    return
  }

  if (operation.type === 'dropConstraint') {
    addFinding(findings, 'warning', `Constraint ${operation.table}.${operation.name} wird gelöscht`, operation)
    return
  }

  if (operation.type === 'dropNotNull') {
    addFinding(findings, 'info', `Spalte ${operation.table}.${operation.column} wird nullable`, operation)
    return
  }

  if (operation.type === 'setDefault') {
    addFinding(findings, 'info', `Default für ${operation.table}.${operation.column} wird gesetzt`, operation)
    return
  }

  if (operation.type === 'dropDefault') {
    addFinding(findings, 'warning', `Default für ${operation.table}.${operation.column} wird gelöscht`, operation)
    return
  }

  if (operation.type === 'alterType') {
    addFinding(findings, 'warning', `Enum/Typ ${operation.name} wird geändert`, operation)
    return
  }

  addFinding(findings, 'blocked', `Unbekanntes SQL-Statement braucht manuelle Prüfung: ${summarizeStatement(operation.statement)}`, operation)
}

const analyzeSql = async (databaseUrl, state, sql) => {
  const prisma = createPrismaClient(databaseUrl)
  const operations = parseOperations(sql)
  const findings = []
  const context = {
    addedColumns: new Map(),
    createdTables: new Set()
  }

  for (const operation of operations) {
    if (operation.type === 'createTable') {
      const operationSchema = operation.schema || state.schema
      context.createdTables.add(tableKey(operationSchema, operation.table))
    }

    if (operation.type === 'addColumn') {
      const operationSchema = operation.schema || state.schema
      context.addedColumns.set(columnKey(operationSchema, operation.table, operation.column), operation)
    }
  }

  try {
    for (const operation of operations) {
      await analyzeOperation(prisma, state.schema, operation, findings, context)
    }
  } finally {
    await prisma.$disconnect()
  }

  return {
    operations,
    findings,
    blockers: findings.filter(finding => finding.level === 'blocked'),
    hardBlockers: findings.filter(finding => finding.level === 'blocked' && !finding.allowLoss),
    lossBlockers: findings.filter(finding => finding.level === 'blocked' && finding.allowLoss)
  }
}

const printHeader = (target, state) => {
  console.log(`Target: ${target.name}`)
  console.log(`Database: ${redactUrl(target.url)}`)
  console.log(`Schema: ${state.schema}${state.exists ? '' : ' (wird neu erstellt)'}`)
}

const printAnalysis = (analysis) => {
  const relevantFindings = analysis.findings.filter(finding => finding.level !== 'info')

  if (!relevantFindings.length) {
    console.log('Risikoanalyse: keine blockierenden Datenrisiken gefunden')
    return
  }

  console.log('Risikoanalyse:')
  for (const finding of relevantFindings) {
    const allowLossHint = finding.allowLoss ? ' (--allow-loss möglich)' : ''
    console.log(`- ${finding.level.toUpperCase()}: ${finding.message}${allowLossHint}`)
  }
}

const printSql = (sql) => {
  console.log('')
  console.log('SQL:')
  console.log(sql.trim())
}

const buildApplySql = (state, sql) => {
  if (state.exists) {
    return sql
  }

  return [
    `CREATE SCHEMA IF NOT EXISTS ${quoteIdent(state.schema)};`,
    `SET search_path = ${quoteIdent(state.schema)};`,
    '',
    sql
  ].join('\n')
}

const executeSql = (databaseUrl, sql) => {
  runPrisma(databaseUrl, ['db', 'execute', '--stdin'], sql)
}

const prepareState = async (databaseUrl) => {
  const schema = getSchemaName(databaseUrl)
  return {
    schema,
    exists: await schemaExists(databaseUrl, schema)
  }
}

const runDiff = async (target, state) => {
  printHeader(target, state)
  console.log('')
  console.log(createDiffSummary(target.url, state).trim() || 'Keine Schema-Unterschiede gefunden')
}

const runPlan = async (target, state, options) => {
  const sql = createDiffSql(target.url, state)
  printHeader(target, state)

  if (!splitStatements(sql).length) {
    console.log('Schema ist bereits aktuell')
    return
  }

  if (state.exists) {
    const analysis = await analyzeSql(target.url, state, sql)
    printAnalysis(analysis)
  } else {
    console.log('Risikoanalyse: neues Schema, keine bestehenden Daten betroffen')
  }

  if (options.sql) {
    printSql(buildApplySql(state, sql))
  }
}

const runApply = async (target, state, options) => {
  const sql = createDiffSql(target.url, state)
  printHeader(target, state)

  if (!splitStatements(sql).length) {
    console.log('Schema ist bereits aktuell')
    return
  }

  if (state.exists) {
    const analysis = await analyzeSql(target.url, state, sql)
    printAnalysis(analysis)

    if (analysis.hardBlockers.length) {
      throw new Error('Apply blockiert. Behebe die blockierenden Schema- oder Datenfehler')
    }

    if (analysis.lossBlockers.length && !options['allow-loss']) {
      throw new Error('Apply blockiert. Nutze --allow-loss, wenn Du den Datenverlust bewusst akzeptierst')
    }
  } else {
    console.log('Risikoanalyse: neues Schema, keine bestehenden Daten betroffen')
  }

  executeSql(target.url, buildApplySql(state, sql))
  console.log('Schema wurde aktualisiert')
}

const resetSchema = (target, state) => {
  printHeader(target, state)
  executeSql(target.url, `DROP SCHEMA IF EXISTS ${quoteIdent(state.schema)} CASCADE;\nCREATE SCHEMA ${quoteIdent(state.schema)};`)
  console.log('Schema wurde zurückgesetzt')
}

const runReset = async (target, state, options) => {
  resetSchema(target, state)
  await runApply(target, { schema: state.schema, exists: false }, options)
}

const runCheck = (target, state) => {
  const sql = createDiffSql(target.url, state)
  printHeader(target, state)

  if (!splitStatements(sql).length) {
    console.log('Schema ist bereits aktuell')
    return
  }

  throw new Error('Schema ist nicht aktuell. Führe db:plan oder db:apply aus')
}

const main = async () => {
  const command = process.argv[2]
  if (!commands.includes(command)) {
    throw new Error(`Unbekannter Befehl. Erlaubt: ${commands.join(', ')}`)
  }

  const options = parseOptions(process.argv.slice(3))
  const target = resolveTarget(options)
  const state = await prepareState(target.url)

  if (command === 'diff') {
    await runDiff(target, state)
    return
  }

  if (command === 'plan') {
    await runPlan(target, state, options)
    return
  }

  if (command === 'apply') {
    await runApply(target, state, options)
    return
  }

  if (command === 'reset') {
    await runReset(target, state, options)
    return
  }

  runCheck(target, state)
}

main().catch(error => {
  console.error(error.message)
  process.exit(1)
})
