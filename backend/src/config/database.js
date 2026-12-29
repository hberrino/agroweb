import {readFileSync} from 'node:fs';
import mysql from 'mysql2/promise';

export function createDatabasePool() {
  return mysql.createPool({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME ?? 'blog_noticias',
    serverPublicKey: process.env.DB_PUBLIC_KEY ? readFileSync(process.env.DB_PUBLIC_KEY,'utf8') : undefined,
    connectionLimit: 10
  });
}
