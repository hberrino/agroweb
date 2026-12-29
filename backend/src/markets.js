export async function fetchMarkets() {
  // Leer únicamente los datos públicos, sin ejecutar scripts de la página.
  const response = await fetch('https://agroempresario.com/', { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error('Agroempresario HTTP ' + response.status);
  const html = await response.text();
  const match = html.match(/var\s+AET\s*=\s*(\{.*?\})\s*;/s);
  if (!match) throw Error('No se encontró el tablero de mercados');
  const data = JSON.parse(match[1]);
  const groups = ['grano','vaca','moneda','bolsa'].map(icon =>
    data.modulos.find(m => m.icono === icon)?.filas);
  if (data.demo !== false || !/^\d\d\/\d\d\/\d{4}$/.test(data.actualizado) ||
      groups.some(rows => !Array.isArray(rows) || !rows.length ||
        rows.some(row => typeof row.n !== 'string' || typeof row.v !== 'string'))) {
    throw Error('Datos incompletos o de ejemplo. Se conserva la publicación anterior.');
  }
  return {date:data.actualizado, groups};
}
