import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fotoDe } from '../www/js/fotos.js';
import { FOTOS, LICENCIAS } from '../www/js/datos/creditos-fotos.js';
import { ALIMENTOS_BASE } from '../www/js/datos/alimentos.js';

const claves = new Set(FOTOS.map(f => f[0]));

test('cada foto tiene archivo, autor y una licencia libre; no sobran archivos sin crédito', () => {
  for (const [clave, titulo, autor, licencia, archivo] of FOTOS) {
    assert.ok(existsSync(`www/img/comidas/${clave}.webp`), clave);
    assert.ok(titulo && autor && archivo, clave);
    assert.ok(licencia === 'Dominio público' || LICENCIAS[licencia]?.startsWith('https://creativecommons.org/'), `${clave}: ${licencia}`);
  }
  assert.deepEqual(readdirSync('www/img/comidas').filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort(), [...claves].sort());
});

test('las reglas solo apuntan a fotos que existen', () => {
  const usadas = [...readFileSync('www/js/fotos.js', 'utf8').matchAll(/, '([a-z-]+)'\]/g)].map(m => m[1]);
  assert.ok(usadas.length > 50);
  for (const u of usadas) assert.ok(claves.has(u), u);
});

test('comidas típicas muestran su foto', () => {
  const casos = {
    'Milanesa de carne frita': 'milanesa', 'Sándwich de milanesa': 'sandwich', 'Empanada de pollo': 'empanada', 'Pizza de muzzarella': 'pizza',
    'Medialuna de manteca': 'medialuna', 'Alfajor de chocolate': 'alfajor', 'Mate cocido': 'mate', 'Café con leche': 'cafe', 'Té con azúcar': 'te',
    'Ñoquis de papa': 'noqui', 'Puré de papas': 'pure', 'Huevo frito': 'huevo-frito', 'Fernet con cola': 'fernet', 'Asado de tira': 'asado', 'Locro': 'locro',
  };
  for (const [nombre, foto] of Object.entries(casos)) assert.equal(fotoDe(nombre), foto, nombre);
});

test('ante la duda, el dibujo: no se muestra una foto de otra comida', () => {
  for (const n of ['Tostadas de arroz', 'Arroz con leche', 'Torta frita', 'Pan dulce', 'Agua de coco', 'Leche chocolatada', 'Milanesa de berenjena',
    'Papas fritas de paquete', 'Hamburguesa de soja o vegetal', 'Tomates rellenos', 'Aceite', 'Tequila', '']) {
    assert.equal(fotoDe(n), null, n);
  }
});

test('más de la mitad de las comidas de la base tiene foto', () => {
  const con = ALIMENTOS_BASE.filter(a => fotoDe(a.nombre)).length;
  assert.ok(con / ALIMENTOS_BASE.length > 0.55, `${con} de ${ALIMENTOS_BASE.length}`);
});
