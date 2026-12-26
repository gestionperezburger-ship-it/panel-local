// Ingreso y lectura de datos en Supabase, sin librerías.
const conNube = () => !!(NUBE.url && NUBE.clave);
let sesion = null, inventados = null, cache = null;
try { sesion = JSON.parse(localStorage.getItem('sesion')); } catch {}

function guardarSesion(r) {
  sesion = r && { token: r.access_token, renovar: r.refresh_token, vence: Date.now() / 1000 + r.expires_in - 60 };
  try { sesion ? localStorage.setItem('sesion', JSON.stringify(sesion)) : localStorage.removeItem('sesion'); } catch {}
}
async function pedirToken(tipo, cuerpo) {
  const r = await fetch(NUBE.url + '/auth/v1/token?grant_type=' + tipo, { method: 'POST', headers: { apikey: NUBE.clave, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  if (r.ok) return guardarSesion(await r.json());
  if (r.status === 400 || r.status === 401 || r.status === 403) { guardarSesion(null); throw new Error('ingresar'); }
  throw new Error('conexion');
}
const ingresar = (email, password) => pedirToken('password', { email, password });
async function salir() {
  const s = sesion;
  guardarSesion(null); cache = null;
  if (s) await fetch(NUBE.url + '/auth/v1/logout?scope=local', { method: 'POST', headers: { apikey: NUBE.clave, Authorization: 'Bearer ' + s.token } }).catch(() => {});
}
async function leerTabla(consulta) {
  if (!sesion) throw new Error('ingresar');
  if (Date.now() / 1000 > sesion.vence) await pedirToken('refresh_token', { refresh_token: sesion.renovar });
  const r = await fetch(NUBE.url + '/rest/v1/' + consulta, { headers: { apikey: NUBE.clave, Authorization: 'Bearer ' + sesion.token }, cache: 'no-store' });
  if (r.status === 401) { guardarSesion(null); throw new Error('ingresar'); }
  if (!r.ok) throw new Error('conexion');
  return r.json();
}
async function leer(dia) {
  if (!conNube()) { inventados ||= inventar(); return resumen(inventados.visitas, inventados.ahora, dia, true); }
  if (!(await leerTabla('permisos?select=rol&rol=eq.dueno')).length) throw new Error('permiso');
  if (!dia) {
    const u = await leerTabla('visitas?select=inicio&order=inicio.desc&limit=1');
    dia = diaDe(u.length ? u[0].inicio : Date.now() / 1000);
  }
  if (cache?.dia !== dia) cache = { dia, ultimo: 0, visitas: [] };
  const c = cache, fin = inicioDe(dia) + DIA, rango = `inicio=gte.${fin - 28 * DIA}&inicio=lt.${fin}`;
  // De a tandas, porque Supabase entrega hasta 1000 por vez. Después solo pide las nuevas.
  for (;;) {
    const t = await leerTabla(`visitas?select=id,inicio,fila,caja,resultado,espera,total&${rango}&id=gt.${c.ultimo}&order=id&limit=1000`);
    if (!t.length) break;
    c.visitas.push(...t); c.ultimo = t.at(-1).id;
  }
  return resumen(c.visitas, await leerTabla(`ahora?select=camara,fila,esperando,mayor&t=gt.${Date.now() / 1000 - 60}`), dia, false);
}
