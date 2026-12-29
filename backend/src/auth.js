import express from 'express';
import session from 'express-session';
import memoryStore from 'memorystore';
import {rateLimit} from 'express-rate-limit';
import {scrypt,timingSafeEqual,randomBytes} from 'node:crypto';
import {promisify} from 'node:util';

const derive=promisify(scrypt);
const Store=memoryStore(session);
const [salt,hash]=(process.env.ADMIN_HASH||'').split(':');
const configured=process.env.ADMIN_USER && /^[a-f0-9]{32}$/.test(salt) &&
  /^[a-f0-9]{128}$/.test(hash) && process.env.SESSION_SECRET?.length>=32;
if(!configured) console.warn('Redacción bloqueada. Revisar credenciales en backend/.env');

const router=express.Router();
const name='agrolegales.sid';
const httpsEditor=process.env.ADMIN_HTTPS==='true';
router.use((req,res,next)=>{
  res.set('Cache-Control','no-store');
  const host=req.headers.host;
  const localPeer=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
  const validHost=httpsEditor
    ? host==='agrolegales.online' && req.secure
    : /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host);
  const origin=httpsEditor?'https://agrolegales.online':'http://'+host;
  if(!localPeer || !validHost ||
    (req.method!=='GET' && (req.headers.origin!==origin || !req.is('application/json'))))
    return res.sendStatus(403);
  next();
});
router.use(session({
  name,secret:process.env.SESSION_SECRET||randomBytes(48).toString('hex'),
  store:new Store({checkPeriod:900000,max:100}),
  resave:false,saveUninitialized:false,
  cookie:{secure:httpsEditor,httpOnly:true,sameSite:'strict',maxAge:8*3600000,path:'/api/edition'}
}));
router.get('/session',(req,res)=>res.json({authenticated:req.session.admin===true}));
router.post('/login',rateLimit({windowMs:15*60000,limit:5,skipSuccessfulRequests:true,
  standardHeaders:true,legacyHeaders:false}),express.json({limit:'2kb'}),async(req,res,next)=>{
  if(!configured)return res.sendStatus(503);
  const {username,password}=req.body??{};
  if(typeof password!=='string'||!password)return res.sendStatus(401);
  const actual=await derive(password,salt,64,{N:131072,r:8,p:1,maxmem:256*1024*1024});
  if(!timingSafeEqual(actual,Buffer.from(hash,'hex'))||username!==process.env.ADMIN_USER)
    return res.sendStatus(401);
  req.session.regenerate(err=>{
    if(err)return next(err);
    req.session.admin=true;
    res.sendStatus(204);
  });
});
router.post('/logout',(req,res,next)=>{
  req.session.destroy(err=>{
    if(err)return next(err);
    res.clearCookie(name,{path:'/api/edition'});
    res.sendStatus(204);
  });
});
router.use((req,res,next)=>req.session.admin===true?next():res.sendStatus(401));
export default router;
