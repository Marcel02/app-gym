// Guarda todo en IndexedDB, la base de datos del navegador.
// Los datos se quedan en este dispositivo.
// Almacenes: entrenos, rutinas, propios (los ejercicios que creas tú) medidas y notas
const ALMACENES = ['entrenos', 'rutinas', 'propios', 'medidas', 'notas', 'amigos'];

const abrir = new Promise((bien, mal) => {
  const p = indexedDB.open('app-gym', 5);
  p.onupgradeneeded = () => {
    for (const a of ALMACENES)
      if (!p.result.objectStoreNames.contains(a)) p.result.createObjectStore(a, { keyPath: 'id' });
  };
  p.onsuccess = () => {
    p.result.onversionchange = () => p.result.close(); // deja actualizar si hay otra pestaña abierta
    bien(p.result);
  };
  p.onerror = () => mal(p.error);
});

async function pedir(almacen, modo, accion) {
  const bd = await abrir;
  return new Promise((bien, mal) => {
    const t = bd.transaction(almacen, modo);
    const r = accion(t.objectStore(almacen));
    t.oncomplete = () => bien(r.result);
    t.onerror = t.onabort = () => mal(t.error);
  });
}

export const leer = almacen => pedir(almacen, 'readonly', a => a.getAll());
export const guardar = (almacen, dato) => pedir(almacen, 'readwrite', a => a.put(dato));
export const borrar = (almacen, id) => pedir(almacen, 'readwrite', a => a.delete(id));
