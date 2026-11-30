// Qué foto real le toca a cada comida, según su nombre (también sirve para lo que ya estaba anotado).
// Si no hay una foto que la represente bien, se usa el dibujo: mejor un dibujo que una foto equivocada.
// Función pura (tests/fotos.test.js). Las fotos están en img/comidas/ y sus créditos en datos/creditos-fotos.js.

// [expresión sobre el nombre sin tildes y en minúsculas, foto]. Se usa la primera que coincide; null = dibujo.
const REGLAS = [
  [/^(sandwich|tostado|pebete|lomito|chivito)\b/, 'sandwich'], [/^(choripan|morcipan)\b/, 'choripan'],
  [/^alfajor de arroz\b/, null], [/^alfajor/, 'alfajor'], [/^milanesa de berenjena\b/, null], [/^milanesa/, 'milanesa'],
  [/^empanada/, 'empanada'], [/^(pizza|pizzeta|fugazza|fugazzeta)\b/, 'pizza'], [/^hamburguesa de soja\b/, null], [/^(medallon de )?hamburguesa\b/, 'hamburguesa'],
  [/^(asado|vacio|entrana|tapa de asado|costillas)\b/, 'asado'], [/^matambre\b(?!.*pizza)/, 'asado'],
  [/^(bife|lomo|cuadril|colita de cuadril|peceto|carne al horno|carne picada)\b/, 'carne'],
  [/^(pollo frito|alitas|nuggets|patitas|pollo al verdeo)\b/, null], [/^(pollo|pechuga de pollo|muslo de pollo)\b/, 'pollo'],
  [/^(merluza|salmon|pescado)\b/, 'pescado'], [/^(atun|ensalada de atun)\b/, 'atun'],
  [/^jamon cocido\b/, 'jamon'], [/^(jamon crudo|salame|mortadela|paleta|fiambre|picada)\b/, 'fiambre'],
  [/^huevo frito\b/, 'huevo-frito'], [/^huevo/, 'huevo'], [/^tortilla de papas?\b/, 'tortilla'],
  [/^tarta de frutillas\b/, 'frutilla'], [/^(tarta|pascualina)\b/, 'tarta-salada'],
  [/^torta (frita|negra)\b/, null], [/^(torta|chocotorta|tiramisu|brownie|bizcochuelo|cheesecake|rogel)\b/, 'torta'],
  [/^(fideos|tallarines)\b/, 'pasta'], [/^noquis?\b/, 'noqui'], [/^(ravioles|sorrentinos|capelettis)\b/, 'ravioli'], [/^lasana\b/, 'lasana'],
  [/^arroz con leche\b/, null], [/^(arroz|risotto)\b/, 'arroz'], [/^polenta\b/, 'polenta'],
  [/^papas fritas de paquete\b/, null], [/^papas fritas\b/, 'papas-fritas'], [/^pure (de papas|mixto)\b/, 'pure'], [/^(papa hervida|papas al horno)\b/, 'papa'],
  [/^ensalada (de frutas|rusa)\b/, null], [/^ensalada\b/, 'ensalada'], [/^tomates?$/, 'tomate'], [/^(lechuga|rucula)\b/, 'lechuga'], [/^zanahoria\b/, 'zanahoria'],
  [/^(guiso de lentejas|lentejas)\b/, 'lenteja'], [/^(guiso|estofado|carbonada|puchero)\b/, 'guiso'], [/^locro\b/, 'locro'], [/^(porotos|garbanzos)\b/, 'legumbre'],
  [/^(mani tostado|mani japones|mani\b|garrapinada)/, 'mani'], [/^(nueces|almendras|mix de frutos|castanas|pistachos)\b/, 'frutos-secos'],
  [/^banana\b/, 'banana'], [/^manzana\b/, 'manzana'], [/^(naranja|mandarina|pomelo)\b/, 'naranja'], [/^frutillas?\b/, 'frutilla'], [/^uvas?\b/, 'uva'],
  [/^(queso|muzzarella|provoleta|bastones de muzzarella)\b/, 'queso'], [/^leche (entera|descremada)\b/, 'leche'], [/^(yogur|kefir)\b/, 'yogur'],
  [/^pan dulce\b/, null], [/^(pan|grisines)\b/, 'pan'], [/^tostadas? de arroz\b/, null], [/^tostadas?\b/, 'tostada'],
  [/^medialuna/, 'medialuna'], [/^(factura|vigilante|canoncito|bola de fraile|tortita negra|palmerita|fosforito)/, 'facturas'],
  [/^(galletitas|galletas dulces|vainillas)\b/, 'galleta'], [/^dulce de leche\b/, 'dulce-de-leche'],
  [/^(flan|budin de pan)\b/, 'flan'], [/^helado de crema\b|^helado$/, 'helado'], [/^chocolate (con leche|amargo)\b|^chocolate$/, 'chocolate'],
  [/^mate\b/, 'mate'], [/^(cafe|cortado|lagrima|capuchino)\b/, 'cafe'], [/^te\b/, 'te'],
  [/^(gaseosa|agua tonica)\b/, 'gaseosa'], [/^agua de coco\b/, null], [/^(agua|soda)\b/, 'agua'], [/^jugo\b/, 'jugo'],
  [/^(cerveza|malta)\b/, 'cerveza'], [/^(vino|espumante)\b/, 'vino'], [/^fernet\b/, 'fernet'], [/^(avena|granola)\b/, 'avena'],
];

const limpiar = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Clave de la foto para un nombre de comida, o null. */
export function fotoDe(nombre) {
  const n = limpiar(nombre);
  return n ? REGLAS.find(([re]) => re.test(n))?.[1] ?? null : null;
}
