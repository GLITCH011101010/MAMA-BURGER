import pg from 'pg'

const setup=[
 'CREATE SCHEMA IF NOT EXISTS mama_burger',
 "CREATE TABLE IF NOT EXISTS mama_burger.shop (id integer PRIMARY KEY CHECK (id=1), station text NOT NULL, until_ms bigint NOT NULL)",
 "CREATE TABLE IF NOT EXISTS mama_burger.tickets (id serial PRIMARY KEY, lookup text UNIQUE NOT NULL, fingerprint text NOT NULL, created bigint NOT NULL, updated bigint NOT NULL, status text NOT NULL, snapshot text NOT NULL, source text NOT NULL)",
 'CREATE INDEX IF NOT EXISTS tickets_status ON mama_burger.tickets(status,id)',
 'CREATE INDEX IF NOT EXISTS tickets_source ON mama_burger.tickets(source,created)',
 'CREATE INDEX IF NOT EXISTS tickets_changed ON mama_burger.tickets(updated)',
 'CREATE TABLE IF NOT EXISTS mama_burger.product_menu(id integer PRIMARY KEY CHECK (id=1), revision integer NOT NULL, products text NOT NULL)',
 'CREATE TABLE IF NOT EXISTS mama_burger.photos(id text PRIMARY KEY, mime text NOT NULL, data bytea NOT NULL)',
 'CREATE TABLE IF NOT EXISTS mama_burger.login_attempts(client text PRIMARY KEY, attempts integer NOT NULL, expires bigint NOT NULL)',
 'CREATE TABLE IF NOT EXISTS mama_burger.sessions(token text PRIMARY KEY, expires bigint NOT NULL)'
]
let pool,pending
export async function initialize(client){
 await client.query('BEGIN')
 try{
  await client.query('SELECT pg_advisory_xact_lock(804938306)')
  for(const query of setup)await client.query(query)
  await client.query('COMMIT')
 }catch(e){await client.query('ROLLBACK');throw e}
}
export function store(pool){
 const query=(sql,values=[])=>pool.query(sql,values)
 const DB={
  prepare(sql){
   let i=0
   const statement=sql.replace(/\b(shop|tickets|product_menu)\b/g,'mama_burger.$1').replace(/\?/g,()=>'$'+(++i))
   const bind=(...args)=>({
    bind,
    first:async()=> (await query(statement,args)).rows[0]??null,
    all:async()=>({results:(await query(statement,args)).rows}),
    run:async()=>({meta:{changes:(await query(statement,args)).rowCount}})
   })
   return bind()
  },
  batch:requests=>Promise.all(requests.map(s=>s.all()))
 }
 const BUCKET={
  put:(id,bytes,options)=>query('INSERT INTO mama_burger.photos VALUES ($1,$2,$3)',[id,options.httpMetadata.contentType,Buffer.from(bytes)]),
  async get(id){
   const row=(await query('SELECT data,mime FROM mama_burger.photos WHERE id=$1',[id])).rows[0]
   return row?{body:row.data,httpMetadata:{contentType:row.mime}}:null
  },
  delete:id=>query('DELETE FROM mama_burger.photos WHERE id=$1',[id])
 }
 return {DB,BUCKET,query}
}
async function connect(){
 const url=new URL(process.env.DATABASE_URL)
 if(!['postgres:','postgresql:'].includes(url.protocol))throw Error('Database URL must be PostgreSQL')
 for(const key of ['sslmode','ssl','sslrootcert','sslcert','sslkey','channel_binding'])url.searchParams.delete(key)
 pool??=new pg.Pool({connectionString:url.href,ssl:{rejectUnauthorized:true},max:4,connectionTimeoutMillis:7500,idleTimeoutMillis:5000,allowExitOnIdle:true})
 const client=await pool.connect()
 try{
  const check=await client.query("SELECT to_regclass('mama_burger.sessions') AS ready")
  if(!check.rows[0].ready)await initialize(client)
 }finally{client.release()}
 return store(pool)
}
export function database(){
 pending??=connect().catch(e=>{pending=null;throw e})
 return pending
}
