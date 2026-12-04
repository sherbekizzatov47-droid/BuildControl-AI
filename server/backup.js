import {backup,DatabaseSync} from 'node:sqlite';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';

const source=resolve(process.env.DB_PATH||'./data/buildcontrol.sqlite');
const destination=process.argv[2]&&resolve(process.argv[2]);
if(!destination||!existsSync(source)||existsSync(destination)){
 console.error('Usage: npm run backup -- path/to/new-backup.sqlite (source must exist and destination must be unused).');
 process.exit(1);
}
const db=new DatabaseSync(source,{readOnly:true});
try{
 await backup(db,destination);
 const copy=new DatabaseSync(destination,{readOnly:true});
 try{
  if(copy.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw new Error('Backup integrity check failed.');
 }finally{copy.close()}
 console.log('SQLite backup created and verified.');
}finally{db.close()}
