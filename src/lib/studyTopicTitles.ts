// Shared display names for the official 34-topic GV Administrativo C1 programme.
// Official topic statements remain intact in the source catalogue.
const c1ShortTitles = ['Constitución','Organización territorial del Estado','Unión Europea','Instituciones de Euskadi','Instituciones comunes, forales y locales','Igualdad','Administración electrónica','Normalización del euskera','Empleado público','Protección de datos','Prevención de riesgos laborales','Pantallas de visualización','Primeros auxilios','Gobierno abierto','Presupuesto de gastos','Presupuesto de ingresos','Estructura del empleo público','Acceso, provisión y situaciones administrativas','Archivos de oficina','Registros electrónicos','Documentos y expedientes','Legalización y firma electrónica','Derechos de la ciudadanía','Atención al público','Comunicación escrita','Comunicación oral','Bibliotecas','Fuentes del Derecho administrativo','Órganos administrativos','Acto administrativo','Procedimiento: principios e interesados','Fases del procedimiento','Revisión de actos','Responsabilidad administrativa'];
export function shortStudyTopicTitle(curriculum:string,number:number,officialTitle:string):string {
  const key=curriculum.trim().toLowerCase().replace(/_/g,'-');
  return ['gv-adm-c1-2026','gv-administrativo-c1-2026'].includes(key) && Number.isInteger(number)
    ? c1ShortTitles[number-1]??officialTitle
    : officialTitle;
}
