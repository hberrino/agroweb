import {publicPages} from './seo.js';
import edition from './edition.js';
import express from 'express';
import { fetchMarkets } from './markets.js';
import { fileURLToPath } from 'node:url';

const app = express();
if(process.env.ADMIN_HTTPS==='true')app.set('trust proxy','loopback');
app.use('/api/edition',edition);

let markets, pending, retryAt = 0;
function refresh() {
  if (!pending && Date.now() >= retryAt) {
    pending = fetchMarkets().then(data => {
      markets = data;
      const next = new Date();
      next.setUTCHours(21, 35, 0, 0);
      if (next <= Date.now()) next.setUTCDate(next.getUTCDate() + 1);
      retryAt = next.getTime();
    }).catch(error => {
      console.error('Mercados', error.message);
      retryAt = Date.now() + 15 * 60000;
    }).finally(() => { pending = null; });
  }
  return pending;
}

app.get('/api/mercados', async (req, res) => {
  const update = refresh();
  if (!markets) await update;
  if (!markets) return res.sendStatus(503);
  res.json(markets);
});
const dist=fileURLToPath(new URL('../../frontend/dist/',import.meta.url));
app.get('/redactor',(req,res)=>{
  if(req.path.endsWith('/'))return res.redirect(308,'/redactor');

  res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
  res.sendFile('index.html',{root:dist});
});
app.use(publicPages(dist));
app.use(express.static(dist,{index:false}));
export { refresh };
export default app;
