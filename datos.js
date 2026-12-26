// Mismas cuentas que panel.py (resumen) y mismos datos inventados que demo.py, pero en el navegador.
// Hora del local fija (UTC-3), así el panel muestra lo mismo aunque se mire desde otro país.
const HUSO = -3 * 3600, CORTE = 6, DIA = 86400;
const reloj = t => new Date((t + HUSO) * 1000);
const horaDe = t => reloj(t).getUTCHours();
const diaDe = t => reloj(t - CORTE * 3600).toISOString().slice(0, 10);
const inicioDe = dia => Date.parse(dia + 'T00:00:00Z') / 1000 - HUSO + CORTE * 3600;
const semanaDe = dia => (new Date(dia + 'T00:00:00Z').getUTCDay() + 6) % 7; // lunes = 0

function mediana(v) {
  if (!v.length) return null;
  v = [...v].sort((a, b) => a - b);
  const m = v.length >> 1;
  return Math.round(v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2);
}

function resumen(visitas, ahora, dia, demo) {
  dia = dia || diaDe(visitas.length ? visitas.reduce((m, v) => Math.max(m, v.inicio), 0) : Date.now() / 1000);
  const ini = inicioDe(dia), fin = ini + DIA;
  const filas = visitas.filter(v => v.inicio >= ini && v.inicio < fin);
  const son = (l, r) => l.filter(v => v.resultado === r);
  const med = (l, k) => mediana(l.map(v => v[k]).filter(x => x != null));
  const pidio = son(filas, 'pidio'), horas = [];
  for (let i = 0; i < 24; i++) {
    const h = (CORTE + i) % 24, en = filas.filter(v => horaDe(v.inicio) === h), ped = son(en, 'pidio');
    horas.push({ hora: h, pidio: ped.length, fila: med(ped, 'fila'), espera: med(ped, 'espera'), se_fue: son(en, 'se_fue').length });
  }
  const dias = {}, cuenta = {};
  for (const v of visitas) if (v.resultado === 'pidio' && v.inicio >= ini - 27 * DIA && v.inicio < fin) {
    const d = diaDe(v.inicio), s = semanaDe(d), k = s + '-' + horaDe(v.inicio);
    (dias[s] ||= new Set()).add(d);
    cuenta[k] = (cuenta[k] || 0) + 1;
  }
  return {
    dia, demo, pedidos: pidio.length, se_fueron: son(filas, 'se_fue').length, solo_retiro: son(filas, 'solo_retiro').length,
    fila: med(pidio, 'fila'), caja: med(pidio, 'caja'), espera: med(pidio, 'espera'), total: med(pidio, 'total'),
    anillo: [[0, 180], [180, 360], [360, 600], [600, 1e9]].map(([a, b]) => pidio.filter(v => v.espera != null && v.espera >= a && v.espera < b).length),
    horas, ahora,
    calor: Object.entries(cuenta).map(([k, n]) => { const [d, h] = k.split('-').map(Number); return { dia: d, hora: h, n: Math.round(n / dias[d].size * 10) / 10 }; })
  };
}

function inventar() {
  let s = 7;
  const azar = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = (m, d) => m + d * Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());
  const ritmo = [[12, 9], [13, 14], [14, 8], [19, 8], [20, 19], [21, 30], [22, 26], [23, 13], [24, 5]];
  const hoy = inicioDe(diaDe(Date.now() / 1000)) - CORTE * 3600, out = [];
  for (let d = 28; d > 0; d--) {
    const dia = hoy - d * DIA, sem = semanaDe(reloj(dia).toISOString().slice(0, 10)), finde = sem === 4 || sem === 5 ? 1.5 : 1;
    for (const [h, base] of ritmo) {
      const n = Math.max(0, Math.round(gauss(base * finde, 2))), carga = n / 20;
      for (let i = 0; i < n; i++) {
        let fila = -Math.log(1 - azar()) * (40 + 170 * carga), caja = Math.max(12, gauss(65, 18)), retiro = Math.max(10, gauss(420 + 200 * carga, 110)), resultado = 'pidio';
        if (fila > 200 && azar() < .35) { caja = retiro = 0; resultado = 'se_fue'; }
        else if (azar() < .2) { fila = caja = 0; retiro = Math.max(10, gauss(150, 60)); resultado = 'solo_retiro'; }
        const espera = resultado === 'pidio' ? Math.max(60, retiro) : null;
        out.push({ inicio: dia + h * 3600 + azar() * 3600, fila, caja, retiro, resultado, espera, total: espera ? fila + caja + espera + 20 : null });
      }
    }
  }
  return { visitas: out, ahora: [{ camara: 'demo', fila: 3, esperando: 5, mayor: 512 }] };
}

if (typeof module !== 'undefined') module.exports = { resumen, inventar, mediana, diaDe, inicioDe, horaDe };
