import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createDatabasePool } from './database.js';

async function connect(){
  if(process.env.DB_USER){
    const pool=createDatabasePool();
    const schema=await readFile(new URL('../../../database/001-edition.sql',import.meta.url),'utf8');
    for(const statement of schema.split(';').map(s=>s.trim()).filter(Boolean)) await pool.query(statement);
    await pool.query(`CREATE TABLE IF NOT EXISTS category_parents (
      child VARCHAR(80) PRIMARY KEY,
      parent VARCHAR(80) NOT NULL,
      FOREIGN KEY (child) REFERENCES categories(name),
      FOREIGN KEY (parent) REFERENCES categories(name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin`);
    const runner=connection=>async (sql,...args)=>(await connection.execute(sql,args))[0];
    return {query:runner(pool),async transaction(work){
      const connection=await pool.getConnection();
      try{
        await connection.beginTransaction();
        await work(runner(connection));
        await connection.commit();
      }catch(error){
        await connection.rollback();
        throw error;
      }finally{connection.release()}
    }};
  }
  if(process.env.NODE_ENV==='production'||process.env.DB_HOST||process.env.DB_NAME)
    throw Error('Falta configurar DB_USER para MySQL');
  console.warn('Desarrollo sin DB_USER: usando SQLite local.');
  const {DatabaseSync}=await import('node:sqlite');
  const db=new DatabaseSync(process.env.EDITION_DB || fileURLToPath(new URL('../../../database/agrolegales.sqlite',import.meta.url)));
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS categories (
      sequence_id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, slug TEXT NOT NULL UNIQUE
    );
    CREATE TABLE IF NOT EXISTS category_parents (
      child TEXT PRIMARY KEY REFERENCES categories(name),
      parent TEXT NOT NULL REFERENCES categories(name)
    );
    CREATE TABLE IF NOT EXISTS articles (
      id TEXT PRIMARY KEY, category TEXT NOT NULL REFERENCES categories(name),
      content TEXT NOT NULL, photo BLOB, published INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS article_extra_categories (
      article_id TEXT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
      category TEXT NOT NULL REFERENCES categories(name),
      PRIMARY KEY(article_id,category)
    );
  `);
  const query=async (sql,...args)=>{
    const statement=db.prepare(sql.replace('INSERT IGNORE','INSERT OR IGNORE').replace('ORDER BY sequence_id','ORDER BY rowid'));
    if(sql.startsWith('SELECT'))return statement.all(...args);
    return {affectedRows:statement.run(...args).changes};
  };
  return {query,async transaction(work){
    db.exec('BEGIN IMMEDIATE');
    try{
      await work(query);
      db.exec('COMMIT');
    }catch(error){
      db.exec('ROLLBACK');
      throw error;
    }
  }};
}
export const {query,transaction}=await connect();
