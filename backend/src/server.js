import app, { refresh } from './app.js';

const port = Number(process.env.PORT ?? 3000);
app.listen(port, '127.0.0.1', () => console.log('Backend listo en puerto ' + port));
refresh();
setInterval(refresh, 60000).unref();
