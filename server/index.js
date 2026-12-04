import {serveWeb} from './web.js';
import {createApp} from './app.js';
const dev=process.argv.includes('--dev');
const {app}=createApp(process.env.DB_PATH || './data/buildcontrol.sqlite',{dev});
const port=Number(process.env.PORT||3000);
const listener=app.listen(port,'0.0.0.0',()=>console.log('BuildControl AI listening on port '+port));
if(dev){
  const {createServer}=await import('vite');
  const vite=await createServer({server:{middlewareMode:true,allowedHosts:process.env.VITE_ALLOWED_HOST?[process.env.VITE_ALLOWED_HOST]:[],ws:{server:listener}}});
  app.use(vite.middlewares);
}else{
  serveWeb(app);
}
