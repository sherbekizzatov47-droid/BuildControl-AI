import {createApp} from './app.js';
const email=process.argv[2]?.trim().toLowerCase();
if(!email){console.error('Usage: npm run admin:grant -- email@example.com');process.exit(1)}
const {db}=createApp(process.env.DB_PATH||'./data/buildcontrol.sqlite');
try{
 const result=db.prepare('UPDATE users SET admin=1 WHERE email=?').run(email);
 if(!result.changes){console.error('Account not found');process.exitCode=1}
 else console.log('Administrator role granted.');
}finally{db.close()}
