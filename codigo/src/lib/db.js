// Persistência local em IndexedDB. Nada sai do dispositivo.
import { FORMATO, VERSAO, validar } from './backup.js';

const STORES = ['faturas', 'contratos', 'documentos', 'definicoes'];
let ligacao;

function abrir() {
  ligacao ||= new Promise((ok, erro) => {
    const req = indexedDB.open('energia-control', 2);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); ligacao = null; };
      ok(req.result);
    };
    req.onerror = () => { ligacao = null; erro(req.error); };
  });
  return ligacao;
}

async function tx(stores, modo, fn) {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const t = db.transaction(stores, modo);
    const r = fn(t);
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => erro(t.error || new Error('Falha ao gravar.'));
  });
}

export const listar = (s) => tx([s], 'readonly', (t) => t.objectStore(s).getAll());

/** Grava fatura e alterações aos documentos na mesma transação. */
export const guardarFatura = (fatura, novos, removidos) =>
  tx(['faturas', 'documentos'], 'readwrite', (t) => {
    t.objectStore('faturas').put(fatura);
    for (const d of novos) t.objectStore('documentos').put(d);
    for (const id of removidos) t.objectStore('documentos').delete(id);
  });

export const apagarFatura = (id, docIds) =>
  tx(['faturas', 'documentos'], 'readwrite', (t) => {
    t.objectStore('faturas').delete(id);
    for (const d of docIds) t.objectStore('documentos').delete(d);
  });

export const guardarContratos = (lista) =>
  tx(['contratos'], 'readwrite', (t) => lista.forEach((c) => t.objectStore('contratos').put(c)));
export const guardarDefinicao = (d) => tx(['definicoes'], 'readwrite', (t) => t.objectStore('definicoes').put(d));
export const apagarContrato = (id) => tx(['contratos'], 'readwrite', (t) => t.objectStore('contratos').delete(id));
export const apagarDocumentos = () => tx(['documentos'], 'readwrite', (t) => t.objectStore('documentos').clear());
export const apagarTudo = () => tx(STORES, 'readwrite', (t) => STORES.forEach((s) => t.objectStore(s).clear()));

const paraBase64 = (blob) =>
  new Promise((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] || '');
    r.onerror = () => erro(r.error);
    r.readAsDataURL(blob);
  });
const deBase64 = (b64, tipo) => new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: tipo });

export async function exportar(comDocumentos) {
  const [faturas, contratos, docs, definicoes] = await Promise.all(STORES.map(listar));
  const documentos = [];
  if (comDocumentos)
    for (const { blob, ...d } of docs) documentos.push({ ...d, base64: await paraBase64(blob) });
  return { formato: FORMATO, versao: VERSAO, criadoEm: new Date().toISOString(), faturas, contratos, documentos, definicoes };
}

/** Substitui todos os dados. A descodificação é feita antes de apagar o que existe. */
export async function importar(obj) {
  validar(obj);
  const docs = obj.documentos.map(({ base64, ...d }) => ({ ...d, blob: deBase64(base64, d.tipo) }));
  await tx(STORES, 'readwrite', (t) => {
    STORES.forEach((s) => t.objectStore(s).clear());
    obj.faturas.forEach((x) => t.objectStore('faturas').put(x));
    obj.contratos.forEach((x) => t.objectStore('contratos').put(x));
    docs.forEach((x) => t.objectStore('documentos').put(x));
    (obj.definicoes || []).forEach((x) => t.objectStore('definicoes').put(x));
  });
}
