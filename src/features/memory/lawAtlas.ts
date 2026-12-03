// Atlas editorial de Administrativo C1 (gv_adm_c1_2026).
// Snapshot: 34 temas y fuentes de 34 manuales publicados, consultados en Supabase el 03-12-2026.
// La relación núcleo/apoyo es una clasificación didáctica, no una declaración oficial de exigibilidad.
// No se altera el temario, ni se afirma vigente lo que está sometido a reservas o corte no acreditado.
export const atlasCurriculum = 'gv_adm_c1_2026';
export const atlasReviewedOn = '03/12/2026';
export const atlasOfficialCall = 'https://www.euskadi.eus/empleo_publico/escala-administrativa-del-cuerpo-administrativo/web01-sedeopec/es/';
export const jurisdictions = ['Euskadi','Estado','Unión Europea'] as const;
export type Jurisdiction = typeof jurisdictions[number];
export type AtlasLaw = {id:string; name:string; title:string; jurisdiction:Jurisdiction; scene:string; icon:string; description:string; url:string; primaryTopics:readonly number[]; supportTopics:readonly number[]; caution?:string};
export const topicOptions = [
  {
    "number": 1,
    "title": "Constitución: derechos, garantías y principios de actuación"
  },
  {
    "number": 2,
    "title": "Organización territorial del Estado"
  },
  {
    "number": 3,
    "title": "Derecho de la Unión Europea"
  },
  {
    "number": 4,
    "title": "Organización política y administrativa de Euskadi"
  },
  {
    "number": 5,
    "title": "Instituciones comunes, Territorios Históricos y Concierto"
  },
  {
    "number": 6,
    "title": "Igualdad de mujeres y hombres"
  },
  {
    "number": 7,
    "title": "Administración electrónica"
  },
  {
    "number": 8,
    "title": "Normalización lingüística del euskera"
  },
  {
    "number": 9,
    "title": "Personal al servicio de las administraciones públicas vascas"
  },
  {
    "number": 10,
    "title": "Protección de datos personales"
  },
  {
    "number": 11,
    "title": "Prevención de riesgos laborales"
  },
  {
    "number": 12,
    "title": "Pantallas de visualización de datos"
  },
  {
    "number": 13,
    "title": "Primeros auxilios"
  },
  {
    "number": 14,
    "title": "Gobierno abierto, transparencia y buen gobierno"
  },
  {
    "number": 15,
    "title": "Presupuesto de gastos"
  },
  {
    "number": 16,
    "title": "Presupuesto de ingresos"
  },
  {
    "number": 17,
    "title": "Estructura y organización del empleo público"
  },
  {
    "number": 18,
    "title": "Acceso, provisión y situaciones administrativas"
  },
  {
    "number": 19,
    "title": "Gestión documental y archivos"
  },
  {
    "number": 20,
    "title": "Registros electrónicos e interoperabilidad"
  },
  {
    "number": 21,
    "title": "Documentos y expedientes administrativos"
  },
  {
    "number": 22,
    "title": "Legalización y firma electrónica"
  },
  {
    "number": 23,
    "title": "Derechos de la ciudadanía"
  },
  {
    "number": 24,
    "title": "Atención al público"
  },
  {
    "number": 25,
    "title": "Comunicación administrativa escrita"
  },
  {
    "number": 26,
    "title": "Comunicación oral"
  },
  {
    "number": 27,
    "title": "Bibliotecas y centros de documentación"
  },
  {
    "number": 28,
    "title": "Fuentes del derecho administrativo"
  },
  {
    "number": 29,
    "title": "Organización administrativa y órganos colegiados"
  },
  {
    "number": 30,
    "title": "Acto administrativo"
  },
  {
    "number": 31,
    "title": "Procedimiento administrativo e interesados"
  },
  {
    "number": 32,
    "title": "Fases del procedimiento administrativo"
  },
  {
    "number": 33,
    "title": "Revisión y recursos administrativos"
  },
  {
    "number": 34,
    "title": "Responsabilidad patrimonial"
  }
] as const;
export const laws: readonly AtlasLaw[] = [
  {
    "id": "CE",
    "name": "Constitución Española",
    "title": "Constitución Española de 1978",
    "jurisdiction": "Estado",
    "scene": "Palacio constitucional",
    "icon": "🏰",
    "description": "Un palacio con columnas y un gran salón de derechos.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1978-31229",
    "primaryTopics": [
      1,
      2,
      28
    ],
    "supportTopics": [
      4,
      5,
      8,
      10,
      23,
      29,
      30,
      31,
      34
    ]
  },
  {
    "id": "LPAC",
    "name": "Ley 39/2015",
    "title": "Procedimiento Administrativo Común de las Administraciones Públicas (LPAC)",
    "jurisdiction": "Estado",
    "scene": "Oficina de trámites",
    "icon": "🗂️",
    "description": "Una ventanilla con expedientes, registros y solicitudes.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2015-10565",
    "primaryTopics": [
      7,
      20,
      21,
      23,
      30,
      31,
      32,
      33,
      34
    ],
    "supportTopics": [
      1,
      19,
      22,
      24,
      25,
      26,
      28,
      29
    ]
  },
  {
    "id": "LRJSP",
    "name": "Ley 40/2015",
    "title": "Régimen Jurídico del Sector Público (LRJSP)",
    "jurisdiction": "Estado",
    "scene": "Sede de gobierno",
    "icon": "🏛️",
    "description": "Una sede con un mapa de órganos y una sala de coordinación.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2015-10566",
    "primaryTopics": [
      7,
      29,
      31,
      34
    ],
    "supportTopics": [
      1,
      20,
      21,
      22,
      23,
      25,
      28,
      32,
      33
    ]
  },
  {
    "id": "EAPV",
    "name": "LO 3/1979",
    "title": "Estatuto de Autonomía del País Vasco (Estatuto de Gernika)",
    "jurisdiction": "Euskadi",
    "scene": "Roble de Gernika",
    "icon": "🌳",
    "description": "Un roble foral con ramas para las competencias y el autogobierno.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1979-30177",
    "primaryTopics": [
      2,
      4,
      5
    ],
    "supportTopics": [
      8,
      28
    ]
  },
  {
    "id": "LGV",
    "name": "Ley 7/1981",
    "title": "Ley de Gobierno de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Mesa del Consejo de Gobierno",
    "icon": "🪑",
    "description": "Una mesa de consejo presidida por el Lehendakari.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2012-5927",
    "primaryTopics": [
      4,
      28
    ],
    "supportTopics": [
      29,
      33
    ]
  },
  {
    "id": "LSPV",
    "name": "Ley 3/2022",
    "title": "Ley del Sector Público Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Maqueta de la red de organismos vascos",
    "icon": "🧩",
    "description": "Una maqueta encajable de entidades y órganos de Euskadi.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2022-8833",
    "primaryTopics": [
      4,
      7,
      23,
      29
    ],
    "supportTopics": [
      24,
      25,
      26,
      30,
      33
    ]
  },
  {
    "id": "LTH",
    "name": "Ley 27/1983",
    "title": "Relaciones entre las Instituciones Comunes de la Comunidad Autónoma y los Órganos Forales de sus Territorios Históricos",
    "jurisdiction": "Euskadi",
    "scene": "Tres escudos forales",
    "icon": "🛡️",
    "description": "Tres escudos unidos a una mesa común de reparto competencial.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2012-5193",
    "primaryTopics": [
      5
    ],
    "supportTopics": [
      27
    ]
  },
  {
    "id": "CONCIERTO",
    "name": "Ley 12/2002",
    "title": "Concierto Económico con la Comunidad Autónoma del País Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Puente tributario",
    "icon": "🌉",
    "description": "Un puente que conecta dos tesorerías, con peajes y cupo.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2002-9969",
    "primaryTopics": [
      5
    ],
    "supportTopics": []
  },
  {
    "id": "LBRL",
    "name": "Ley 7/1985",
    "title": "Bases del Régimen Local",
    "jurisdiction": "Estado",
    "scene": "Ayuntamiento con campanario",
    "icon": "🏘️",
    "description": "Un ayuntamiento con servicios municipales distribuidos por barrios.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1985-5392",
    "primaryTopics": [
      2,
      5
    ],
    "supportTopics": []
  },
  {
    "id": "LILE",
    "name": "Ley 2/2016",
    "title": "Instituciones Locales de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Plaza municipal vasca",
    "icon": "⛲",
    "description": "Una plaza con un mapa de competencias y servicios locales.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2016-4171",
    "primaryTopics": [
      5
    ],
    "supportTopics": []
  },
  {
    "id": "TUE",
    "name": "TUE",
    "title": "Tratado de la Unión Europea",
    "jurisdiction": "Unión Europea",
    "scene": "Anillo de estrellas",
    "icon": "🌟",
    "description": "Un anillo de estrellas rodea las instituciones y valores de la Unión.",
    "url": "https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:12016M/TXT",
    "primaryTopics": [
      3
    ],
    "supportTopics": []
  },
  {
    "id": "TFUE",
    "name": "TFUE",
    "title": "Tratado de Funcionamiento de la Unión Europea",
    "jurisdiction": "Unión Europea",
    "scene": "Engranajes de la Unión",
    "icon": "⚙️",
    "description": "Una máquina europea fabrica reglamentos y directivas.",
    "url": "https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:12016E/TXT",
    "primaryTopics": [
      3
    ],
    "supportTopics": []
  },
  {
    "id": "ESTTJUE",
    "name": "Protocolo n.º 3",
    "title": "Estatuto del Tribunal de Justicia de la Unión Europea",
    "jurisdiction": "Unión Europea",
    "scene": "Tribunal de Luxemburgo",
    "icon": "⚖️",
    "description": "Una sala judicial europea con dos puertas para sus tribunales.",
    "url": "https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:12016E/PRO/03",
    "primaryTopics": [],
    "supportTopics": [
      3
    ],
    "caution": "Consultar la versión aplicable y la reforma del Reglamento (UE, Euratom) 2024/2019."
  },
  {
    "id": "LOTC",
    "name": "LO 2/1979",
    "title": "Tribunal Constitucional",
    "jurisdiction": "Estado",
    "scene": "Sala de control constitucional",
    "icon": "🔍",
    "description": "Una lupa sobre un texto constitucional en una sala de control.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1979-23709",
    "primaryTopics": [],
    "supportTopics": [
      1,
      2,
      5,
      28
    ]
  },
  {
    "id": "DEFENSOR",
    "name": "LO 3/1981",
    "title": "Defensor del Pueblo",
    "jurisdiction": "Estado",
    "scene": "Paraguas del defensor",
    "icon": "☂️",
    "description": "Un paraguas protege a la ciudadanía frente a abusos administrativos.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1981-10325",
    "primaryTopics": [],
    "supportTopics": [
      1
    ]
  },
  {
    "id": "PENA",
    "name": "LO 11/1995",
    "title": "Abolición de la pena de muerte en tiempo de guerra",
    "jurisdiction": "Estado",
    "scene": "Sello de abolición",
    "icon": "🕊️",
    "description": "Una paloma rompe un sello antiguo; norma de apoyo al derecho a la vida.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1995-25714",
    "primaryTopics": [],
    "supportTopics": [
      1
    ]
  },
  {
    "id": "PETICION",
    "name": "LO 4/2001",
    "title": "Derecho de petición",
    "jurisdiction": "Estado",
    "scene": "Buzón de peticiones",
    "icon": "📮",
    "description": "Un buzón recibe escritos de petición de la ciudadanía.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2001-21090",
    "primaryTopics": [],
    "supportTopics": [
      1
    ]
  },
  {
    "id": "ELECPV",
    "name": "Ley 5/1990",
    "title": "Elecciones al Parlamento Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Urna del Parlamento Vasco",
    "icon": "🗳️",
    "description": "Una urna de cristal frente a escaños parlamentarios.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2012-2859",
    "primaryTopics": [],
    "supportTopics": [
      4
    ]
  },
  {
    "id": "SEDE",
    "name": "DL 6/2023",
    "title": "Texto refundido de la Ley de Sede de las Instituciones Comunes de la Comunidad Autónoma del País Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Pin de la sede institucional",
    "icon": "📍",
    "description": "Una chincheta marca la sede de las instituciones comunes.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2023-23221",
    "primaryTopics": [],
    "supportTopics": [
      4
    ]
  },
  {
    "id": "ARBITRAL",
    "name": "Ley 13/1994",
    "title": "Comisión Arbitral",
    "jurisdiction": "Euskadi",
    "scene": "Silbato del árbitro competencial",
    "icon": "🪈",
    "description": "Un árbitro separa conflictos de competencia entre instituciones vascas.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2012-1684",
    "primaryTopics": [],
    "supportTopics": [
      5
    ]
  },
  {
    "id": "CUPO",
    "name": "Ley 10/2023",
    "title": "Metodología de señalamiento del cupo del País Vasco para el quinquenio 2022–2026",
    "jurisdiction": "Euskadi",
    "scene": "Calculadora quinquenal del cupo",
    "icon": "🧮",
    "description": "Una calculadora con cinco hojas anuales de cupo.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2023-8456",
    "primaryTopics": [],
    "supportTopics": [
      5
    ],
    "caution": "Metodología del período 2022–2026; no extrapolar a otro quinquenio."
  },
  {
    "id": "APORT",
    "name": "Ley 4/2021",
    "title": "Metodología de distribución de recursos y determinación de aportaciones de las Diputaciones Forales para 2022–2026",
    "jurisdiction": "Euskadi",
    "scene": "Hucha de tres aportaciones",
    "icon": "🐷",
    "description": "Tres embudos forales llenan una hucha común.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2021-18035",
    "primaryTopics": [],
    "supportTopics": [
      5
    ],
    "caution": "Período 2022–2026; revisar el corte de examen."
  },
  {
    "id": "IGUAL",
    "name": "DL 1/2023",
    "title": "Texto refundido de la Ley para la Igualdad de Mujeres y Hombres y Vidas Libres de Violencia Machista contra las Mujeres",
    "jurisdiction": "Euskadi",
    "scene": "Plaza violeta de la igualdad",
    "icon": "🟣",
    "description": "Una plaza violeta con puertas idénticas y unidades de igualdad.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2023-9168",
    "primaryTopics": [
      6
    ],
    "supportTopics": [
      25
    ]
  },
  {
    "id": "LOIGUAL",
    "name": "LO 3/2007",
    "title": "Igualdad efectiva de mujeres y hombres",
    "jurisdiction": "Estado",
    "scene": "Espejos de igualdad",
    "icon": "🪞",
    "description": "Dos espejos reflejan igualdad y lenguaje inclusivo.",
    "url": "https://www.boe.es/eli/es/lo/2007/03/22/3/con",
    "primaryTopics": [],
    "supportTopics": [
      25
    ]
  },
  {
    "id": "LEPV",
    "name": "Ley 11/2022",
    "title": "Empleo Público Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Edificio de personal de Euskadi",
    "icon": "🪪",
    "description": "Una oficina de personal con credenciales, puestos y expedientes disciplinarios.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2023-353",
    "primaryTopics": [
      8,
      9,
      17,
      18
    ],
    "supportTopics": [],
    "caution": "Consultar modificaciones y régimen transitorio; corte del examen pendiente."
  },
  {
    "id": "TREBEP",
    "name": "RDL 5/2015",
    "title": "Texto refundido del Estatuto Básico del Empleado Público (TREBEP)",
    "jurisdiction": "Estado",
    "scene": "Escuela de empleados públicos",
    "icon": "🎓",
    "description": "Una escuela estatal con aulas para derechos, deberes, acceso y disciplina.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2015-11719",
    "primaryTopics": [
      9,
      17,
      18
    ],
    "supportTopics": [],
    "caution": "El manual T09 registra una reforma de noviembre de 2026 con corte y convalidación pendientes."
  },
  {
    "id": "CUERPOS",
    "name": "Ley 7/2021",
    "title": "Cuerpos y escalas de la Administración de la Comunidad Autónoma de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Escalera de cuerpos y escalas",
    "icon": "🪜",
    "description": "Una escalera de puestos, cuerpos, escalas y especialidades.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2021-20732",
    "primaryTopics": [
      17
    ],
    "supportTopics": [
      18
    ]
  },
  {
    "id": "ETICA",
    "name": "Ley 1/2014",
    "title": "Código de Conducta y Conflictos de Intereses de los Cargos Públicos",
    "jurisdiction": "Euskadi",
    "scene": "Brújula ética",
    "icon": "🧭",
    "description": "Una brújula indica abstención, integridad y conflictos de intereses.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2014-8607",
    "primaryTopics": [],
    "supportTopics": [
      9,
      31
    ]
  },
  {
    "id": "EUSKERA",
    "name": "Ley 10/1982",
    "title": "Básica de Normalización del Uso del Euskera",
    "jurisdiction": "Euskadi",
    "scene": "Libro bilingüe",
    "icon": "📖",
    "description": "Un libro abierto con una cara en euskera y otra en castellano.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2012-5539",
    "primaryTopics": [
      8
    ],
    "supportTopics": []
  },
  {
    "id": "D19",
    "name": "Decreto 19/2024",
    "title": "Normalización del uso del euskera en el Sector Público Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Reloj de perfiles lingüísticos",
    "icon": "⏳",
    "description": "Un reloj señala fechas de preceptividad sobre fichas de perfiles.",
    "url": "https://www.euskadi.eus/bopv2/datos/2024/03/2401222a.shtml",
    "primaryTopics": [
      8
    ],
    "supportTopics": [
      25
    ],
    "caution": "Reserva NV08-02: el manual conserva controversia judicial y no acredita el estado definitivo; no memorizar como derecho incontrovertido."
  },
  {
    "id": "L5_26",
    "name": "Ley 5/2026",
    "title": "Medidas para la Normalización Lingüística, modificación de la Ley 11/2022",
    "jurisdiction": "Euskadi",
    "scene": "Lente de proporcionalidad lingüística",
    "icon": "🔎",
    "description": "Una lente examina la justificación individual de cada perfil.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2026-15303",
    "primaryTopics": [
      8
    ],
    "supportTopics": [
      25
    ],
    "caution": "Reforma publicada en julio de 2026; fecha de corte del examen pendiente."
  },
  {
    "id": "RGPD",
    "name": "Reglamento (UE) 2016/679",
    "title": "Reglamento General de Protección de Datos (RGPD)",
    "jurisdiction": "Unión Europea",
    "scene": "Caja fuerte de datos",
    "icon": "🔐",
    "description": "Una caja fuerte protege datos, derechos y bases de legitimación.",
    "url": "https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679",
    "primaryTopics": [
      10
    ],
    "supportTopics": [
      23
    ]
  },
  {
    "id": "LOPDGDD",
    "name": "LO 3/2018",
    "title": "Protección de Datos Personales y garantía de los derechos digitales (LOPDGDD)",
    "jurisdiction": "Estado",
    "scene": "Huella digital protegida",
    "icon": "🫆",
    "description": "Una huella protegida por un candado con derechos digitales.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2018-16673",
    "primaryTopics": [
      10
    ],
    "supportTopics": []
  },
  {
    "id": "AVPD",
    "name": "Ley 16/2023",
    "title": "Autoridad Vasca de Protección de Datos",
    "jurisdiction": "Euskadi",
    "scene": "Vigilante de la autoridad de datos",
    "icon": "🕵️",
    "description": "Un vigilante de datos comprueba el tratamiento de datos en Euskadi.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2024-900",
    "primaryTopics": [],
    "supportTopics": [
      10
    ],
    "caution": "Solo identificación de autoridad competente según el manual; no amplía al régimen organizativo completo."
  },
  {
    "id": "PRL",
    "name": "Ley 31/1995",
    "title": "Prevención de Riesgos Laborales (LPRL)",
    "jurisdiction": "Estado",
    "scene": "Taller con casco de seguridad",
    "icon": "⛑️",
    "description": "Un casco protege a las personas en un taller con riesgos señalizados.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1995-24292",
    "primaryTopics": [
      11
    ],
    "supportTopics": [
      12,
      13
    ]
  },
  {
    "id": "RSP",
    "name": "RD 39/1997",
    "title": "Reglamento de los Servicios de Prevención",
    "jurisdiction": "Estado",
    "scene": "Puesto de evaluación preventiva",
    "icon": "📋",
    "description": "Un técnico revisa una lista de riesgos y medidas.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1997-1853",
    "primaryTopics": [
      11
    ],
    "supportTopics": [
      12
    ]
  },
  {
    "id": "PVD",
    "name": "RD 488/1997",
    "title": "Disposiciones mínimas de seguridad y salud relativas al trabajo con equipos que incluyen pantallas de visualización",
    "jurisdiction": "Estado",
    "scene": "Puesto ergonómico con pantalla",
    "icon": "🖥️",
    "description": "Un monitor sobre una mesa regulable con silla ergonómica.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1997-8671",
    "primaryTopics": [
      12
    ],
    "supportTopics": []
  },
  {
    "id": "TRANSP_EST",
    "name": "Ley 19/2013",
    "title": "Transparencia, acceso a la información pública y buen gobierno",
    "jurisdiction": "Estado",
    "scene": "Vitrina transparente de información",
    "icon": "🪟",
    "description": "Una vitrina de vidrio deja ver documentos de acceso público.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2013-12887",
    "primaryTopics": [
      14,
      23
    ],
    "supportTopics": [
      21
    ]
  },
  {
    "id": "TRANSP_EUS",
    "name": "Ley 3/2026",
    "title": "Transparencia de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Invernadero Gardena",
    "icon": "🌱",
    "description": "Un invernadero vasco transparente muestra documentos y peticiones.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2026-11851",
    "primaryTopics": [
      14,
      23
    ],
    "supportTopics": [
      21
    ],
    "caution": "No se acredita el inicio efectivo de Gardena; mantener el régimen transitorio y la reserva del manual."
  },
  {
    "id": "CVAIP",
    "name": "Decreto 128/2016",
    "title": "Comisión Vasca de Acceso a la Información Pública",
    "jurisdiction": "Euskadi",
    "scene": "Tres sillas de reclamaciones",
    "icon": "🧾",
    "description": "Tres sillas frente a un expediente de reclamación de acceso.",
    "url": "https://www.euskadi.eus/bopv2/datos/2016/09/1603956a.pdf",
    "primaryTopics": [],
    "supportTopics": [
      14,
      23
    ],
    "caution": "Régimen transitorio según manuales; verificar inicio efectivo de Gardena."
  },
  {
    "id": "REUTIL",
    "name": "Directiva (UE) 2019/1024",
    "title": "Datos abiertos y reutilización de la información del sector público",
    "jurisdiction": "Unión Europea",
    "scene": "Grifo de datos abiertos",
    "icon": "🚰",
    "description": "Un grifo vierte datos públicos reutilizables.",
    "url": "https://eur-lex.europa.eu/eli/dir/2019/1024/oj",
    "primaryTopics": [],
    "supportTopics": [
      14
    ]
  },
  {
    "id": "PRESUP",
    "name": "DL 1/2011",
    "title": "Texto refundido de las disposiciones legales vigentes en materia de régimen presupuestario de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Libro mayor de presupuestos",
    "icon": "📒",
    "description": "Un libro mayor separa créditos, gastos e ingresos.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2011-11706",
    "primaryTopics": [
      15,
      16
    ],
    "supportTopics": []
  },
  {
    "id": "HACIENDA",
    "name": "DL 1/1997",
    "title": "Texto refundido de la Ley de Principios Ordenadores de la Hacienda General del País Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Cofre de Hacienda General",
    "icon": "🧰",
    "description": "Un cofre guarda derechos económicos e ingresos públicos.",
    "url": "https://www.boe.es/buscar/act.php?id=BOPV-p-1998-90002",
    "primaryTopics": [
      16
    ],
    "supportTopics": [
      15
    ]
  },
  {
    "id": "FINANZAS",
    "name": "Ley 8/1996",
    "title": "Finanzas de la Comunidad Autónoma de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Banco de finanzas vascas",
    "icon": "🏦",
    "description": "Un banco controla los recursos financieros de la Comunidad.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2012-871",
    "primaryTopics": [
      15
    ],
    "supportTopics": []
  },
  {
    "id": "CONTROL",
    "name": "DL 2/2017",
    "title": "Texto refundido de la Ley de Control Económico y Contabilidad de la Comunidad Autónoma de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Torre de fiscalización",
    "icon": "🔭",
    "description": "Una torre de observación revisa gastos y cuentas públicas.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2017-13900",
    "primaryTopics": [
      15
    ],
    "supportTopics": [
      16
    ]
  },
  {
    "id": "P2026",
    "name": "Ley 7/2025",
    "title": "Presupuestos Generales de la Comunidad Autónoma de Euskadi para el ejercicio 2026",
    "jurisdiction": "Euskadi",
    "scene": "Calendario presupuestario 2026",
    "icon": "🗓️",
    "description": "Un calendario anual con partidas de ingresos y gastos.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2026-1257",
    "primaryTopics": [
      15,
      16
    ],
    "supportTopics": [],
    "caution": "Ley presupuestaria anual; no asumir que sus reglas temporales se trasladan a otro ejercicio."
  },
  {
    "id": "TESORERIA",
    "name": "Decreto 211/1997",
    "title": "Tesorería General del País Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Caja de tesorería con cajones",
    "icon": "🗄️",
    "description": "Una caja de tesorería reparte anticipos entre cajones.",
    "url": "https://www.euskadi.eus/bopv2/datos/1997/10/9705261a.pdf",
    "primaryTopics": [
      15
    ],
    "supportTopics": [],
    "caution": "Leer junto con su modificación por Decreto 60/2025."
  },
  {
    "id": "D60_25",
    "name": "Decreto 60/2025",
    "title": "Importes unitarios por tipo de gasto correspondientes a expedientes sujetos a fiscalización previa",
    "jurisdiction": "Euskadi",
    "scene": "Barrera de fiscalización previa",
    "icon": "🚧",
    "description": "Una barrera de control detiene los expedientes que superan los importes fijados; su disposición final modifica el régimen de tesorería.",
    "url": "https://www.euskadi.eus/bopv2/datos/2025/03/2501339a.pdf",
    "primaryTopics": [],
    "supportTopics": [
      15
    ],
    "caution": "Reforma parcial; comprobar literalidad y alcance junto a la Orden de fondos anticipados (NV15-02)."
  },
  {
    "id": "FONDOS",
    "name": "Orden de 4/7/2022",
    "title": "Régimen de los fondos anticipados en la Administración General de Euskadi y sus organismos autónomos",
    "jurisdiction": "Euskadi",
    "scene": "Monedero de fondos anticipados",
    "icon": "👛",
    "description": "Un monedero contiene pequeños pagos sujetos a justificación.",
    "url": "https://www.euskadi.eus/bopv2/datos/2022/07/2203282a.shtml",
    "primaryTopics": [
      15
    ],
    "supportTopics": [],
    "caution": "Conservar reserva NV15-02 sobre determinados límites."
  },
  {
    "id": "RECAUDA",
    "name": "Decreto 1/2021",
    "title": "Reglamento de Recaudación de la Hacienda General del País Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Caja de cobro público",
    "icon": "💰",
    "description": "Una caja recibe ingresos y devuelve cobros indebidos.",
    "url": "https://www.euskadi.eus/bopv2/datos/2021/02/2100673a.shtml",
    "primaryTopics": [
      16
    ],
    "supportTopics": []
  },
  {
    "id": "TASAS",
    "name": "DL 1/2025",
    "title": "Texto refundido de la Ley de Tasas y Precios Públicos de la Administración de la Comunidad Autónoma del País Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Mostrador de tasas",
    "icon": "🎟️",
    "description": "Un mostrador emite tickets de tasas y precios públicos.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2025-8489",
    "primaryTopics": [
      16
    ],
    "supportTopics": []
  },
  {
    "id": "CIERRE",
    "name": "Orden de 2/10/2026",
    "title": "Cierre del ejercicio presupuestario 2026",
    "jurisdiction": "Euskadi",
    "scene": "Candado del cierre anual",
    "icon": "🔒",
    "description": "Un candado cierra el libro del ejercicio 2026.",
    "url": "https://www.euskadi.eus/bopv2/datos/2026/10/2604388a.pdf",
    "primaryTopics": [],
    "supportTopics": [
      15,
      16
    ],
    "caution": "Apoyo posterior a la convocatoria, no convertir en obligación evaluable sin corte acreditado."
  },
  {
    "id": "RD203",
    "name": "RD 203/2021",
    "title": "Reglamento de actuación y funcionamiento del sector público por medios electrónicos",
    "jurisdiction": "Estado",
    "scene": "Terminal de sede electrónica",
    "icon": "💻",
    "description": "Un terminal organiza sede, documentos, copias y notificaciones electrónicas.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2021-5032",
    "primaryTopics": [
      7,
      20,
      21,
      22
    ],
    "supportTopics": [
      19,
      23,
      25,
      32
    ]
  },
  {
    "id": "D91",
    "name": "Decreto 91/2023",
    "title": "Atención integral y multicanal a la ciudadanía y acceso a los servicios públicos por medios electrónicos",
    "jurisdiction": "Euskadi",
    "scene": "Centro multicanal Zuzenean",
    "icon": "🎧",
    "description": "Un centro conecta ventanilla, teléfono, portal y registro electrónico.",
    "url": "https://www.euskadi.eus/bopv2/datos/2023/06/2303141a.shtml",
    "primaryTopics": [
      7,
      19,
      20,
      21,
      22,
      23,
      24
    ],
    "supportTopics": [
      25,
      26,
      30
    ]
  },
  {
    "id": "ENI",
    "name": "RD 4/2010",
    "title": "Esquema Nacional de Interoperabilidad (ENI)",
    "jurisdiction": "Estado",
    "scene": "Puertos de interoperabilidad",
    "icon": "🔌",
    "description": "Conectores compatibles intercambian documentos entre sistemas.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2010-1331",
    "primaryTopics": [
      20
    ],
    "supportTopics": [
      7,
      19,
      21
    ]
  },
  {
    "id": "ENS",
    "name": "RD 311/2022",
    "title": "Esquema Nacional de Seguridad (ENS)",
    "jurisdiction": "Estado",
    "scene": "Muralla digital",
    "icon": "🧱",
    "description": "Una muralla protege los sistemas públicos de información.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2022-7191",
    "primaryTopics": [],
    "supportTopics": [
      7,
      20
    ]
  },
  {
    "id": "DNI",
    "name": "RD 255/2025",
    "title": "Regulación del Documento Nacional de Identidad",
    "jurisdiction": "Estado",
    "scene": "Tarjeta DNI electrónico",
    "icon": "💳",
    "description": "Una tarjeta con chip identifica y firma.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2025-6601",
    "primaryTopics": [],
    "supportTopics": [
      7,
      22
    ]
  },
  {
    "id": "EIDAS",
    "name": "Reglamento (UE) 910/2014",
    "title": "Identificación electrónica y servicios de confianza (eIDAS, modificado por el Reglamento (UE) 2024/1183)",
    "jurisdiction": "Unión Europea",
    "scene": "Sello electrónico europeo",
    "icon": "🌐",
    "description": "Un sello europeo valida certificados e identidades entre Estados.",
    "url": "https://eur-lex.europa.eu/eli/reg/2014/910/2024-10-18",
    "primaryTopics": [
      22
    ],
    "supportTopics": [
      7
    ],
    "caution": "Usar el texto consolidado y distinguir obligaciones de aplicación diferida."
  },
  {
    "id": "CONFIANZA",
    "name": "Ley 6/2020",
    "title": "Reguladora de determinados aspectos de los servicios electrónicos de confianza",
    "jurisdiction": "Estado",
    "scene": "Certificado con sello de confianza",
    "icon": "📜",
    "description": "Un certificado electrónico lleva una marca de confianza.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2020-14046",
    "primaryTopics": [
      22
    ],
    "supportTopics": []
  },
  {
    "id": "ARCHIVOS",
    "name": "Ley 5/2022",
    "title": "Gestión Documental Integral y Patrimonio Documental de la Comunidad Autónoma del País Vasco",
    "jurisdiction": "Euskadi",
    "scene": "Archivo histórico de Euskadi",
    "icon": "🗃️",
    "description": "Un depósito de documentos conserva el patrimonio y la gestión documental.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2022-12587",
    "primaryTopics": [
      19
    ],
    "supportTopics": [
      21,
      23
    ]
  },
  {
    "id": "PGDE",
    "name": "Orden de 27/9/2016",
    "title": "Política de gestión de documentos electrónicos del sector público de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Ciclo de vida del documento",
    "icon": "🔄",
    "description": "Un documento electrónico recorre un ciclo de captura, conservación y eliminación.",
    "url": "https://www.euskadi.eus/bopv2/datos/2016/10/1604252a.pdf",
    "primaryTopics": [
      19
    ],
    "supportTopics": []
  },
  {
    "id": "D59",
    "name": "Decreto 59/2024",
    "title": "Composición, organización y funcionamiento de la Comisión de Valoración, Selección y Acceso a los Documentos de la Comunidad Autónoma del País Vasco (COVASADE)",
    "jurisdiction": "Euskadi",
    "scene": "Mesa de selección documental COVASADE",
    "icon": "📦",
    "description": "Una comisión decide qué cajas de documentos deben conservarse, seleccionarse o consultarse.",
    "url": "https://www.euskadi.eus/bopv2/datos/2024/05/2402414a.pdf",
    "primaryTopics": [
      19
    ],
    "supportTopics": []
  },
  {
    "id": "D174",
    "name": "Decreto 174/2003",
    "title": "Organización y funcionamiento del Sistema de Archivo de la Administración Pública de la Comunidad Autónoma de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Estantería de reglamentos del archivo",
    "icon": "🗞️",
    "description": "Una estantería representa las reglas organizativas del sistema de archivo que el manual contrasta con las normas posteriores.",
    "url": "https://www.euskadi.eus/bopv2/datos/2003/08/0304751a.shtml",
    "primaryTopics": [],
    "supportTopics": [
      19
    ],
    "caution": "Derogación parcial de la sección 2.ª (arts. 14–18) por el Decreto 59/2024. El manual consulta los arts. 19–23; comprobar su compatibilidad con el marco posterior y el corte aplicable."
  },
  {
    "id": "D54",
    "name": "Decreto 54/2024",
    "title": "Consejo de Archivos y Patrimonio Documental de la CAPV",
    "jurisdiction": "Euskadi",
    "scene": "Mesa del consejo de archivos",
    "icon": "🗣️",
    "description": "Una mesa de especialistas rodea documentos patrimoniales.",
    "url": "https://www.euskadi.eus/bopv2/datos/2024/05/2402238a.shtml",
    "primaryTopics": [],
    "supportTopics": [
      19
    ],
    "caution": "Apoyo limitado a identificación del órgano."
  },
  {
    "id": "SICRES",
    "name": "Resolución de 22/7/2021",
    "title": "Norma Técnica de Interoperabilidad del Modelo de Datos para el Intercambio de Asientos entre las Entidades Registrales (SICRES 4.0)",
    "jurisdiction": "Estado",
    "scene": "Cinta de asientos registrales",
    "icon": "📨",
    "description": "Una cinta envía asientos entre registros con un formato común.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2021-13749",
    "primaryTopics": [
      20
    ],
    "supportTopics": []
  },
  {
    "id": "NTIDOC",
    "name": "NTI Documento electrónico",
    "title": "Norma Técnica de Interoperabilidad de Documento Electrónico (Resolución de 19/7/2011)",
    "jurisdiction": "Estado",
    "scene": "Hoja electrónica con metadatos",
    "icon": "📄",
    "description": "Una hoja electrónica lleva firma y etiquetas de metadatos.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2011-13169",
    "primaryTopics": [],
    "supportTopics": [
      19,
      21
    ]
  },
  {
    "id": "NTIEXP",
    "name": "NTI Expediente electrónico",
    "title": "Norma Técnica de Interoperabilidad de Expediente Electrónico (Resolución de 19/7/2011)",
    "jurisdiction": "Estado",
    "scene": "Carpeta con índice electrónico",
    "icon": "📁",
    "description": "Una carpeta electrónica contiene documentos e índice firmado.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2011-13170",
    "primaryTopics": [],
    "supportTopics": [
      21
    ]
  },
  {
    "id": "NTIDIG",
    "name": "NTI Digitalización",
    "title": "Norma Técnica de Interoperabilidad de Digitalización de Documentos (Resolución de 19/7/2011)",
    "jurisdiction": "Estado",
    "scene": "Escáner de documentos",
    "icon": "📠",
    "description": "Un escáner transforma papel en una imagen electrónica.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2011-13168",
    "primaryTopics": [],
    "supportTopics": [
      19
    ]
  },
  {
    "id": "NTICOP",
    "name": "NTI Copiado auténtico",
    "title": "Norma Técnica de Interoperabilidad de Procedimientos de Copiado Auténtico y Conversión entre Documentos Electrónicos (Resolución de 19/7/2011)",
    "jurisdiction": "Estado",
    "scene": "Duplicador de copias auténticas",
    "icon": "📑",
    "description": "Un duplicador produce copias con garantías de autenticidad.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2011-13172",
    "primaryTopics": [],
    "supportTopics": [
      21
    ]
  },
  {
    "id": "D149",
    "name": "Decreto 149/1996",
    "title": "Expedición de copias de documentos y certificaciones y legalización de firmas en la Administración General y organismos autónomos de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Mesa de compulsas y legalizaciones",
    "icon": "✍️",
    "description": "Una mano certifica firmas y coteja copias.",
    "url": "https://www.euskadi.eus/bopv2/datos/textosconsolidados/199603364_vigentea.pdf",
    "primaryTopics": [
      22
    ],
    "supportTopics": [
      21,
      25
    ],
    "caution": "Compatibilidad residual de copias y compulsas con LPAC y D91; seguir la delimitación de los manuales."
  },
  {
    "id": "O2014",
    "name": "Orden de 17/3/2014",
    "title": "Reconocimiento de firmas en documentos académicos no universitarios con efectos en el extranjero",
    "jurisdiction": "Euskadi",
    "scene": "Diploma de firma reconocida",
    "icon": "🎗️",
    "description": "Un diploma recibe una firma reconocida para su uso fuera del país.",
    "url": "https://www.euskadi.eus/bopv2/datos/2014/03/1401410a.shtml",
    "primaryTopics": [],
    "supportTopics": [
      22
    ]
  },
  {
    "id": "AMBIENTAL",
    "name": "Ley 27/2006",
    "title": "Derechos de acceso a la información, participación pública y acceso a la justicia en materia de medio ambiente",
    "jurisdiction": "Estado",
    "scene": "Ventana al bosque de información",
    "icon": "🍃",
    "description": "Una ventana abre el acceso a información ambiental.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2006-13010",
    "primaryTopics": [],
    "supportTopics": [
      23
    ]
  },
  {
    "id": "DISCAP",
    "name": "RDL 1/2013",
    "title": "Texto refundido de la Ley General de derechos de las personas con discapacidad y de su inclusión social",
    "jurisdiction": "Estado",
    "scene": "Rampa de inclusión",
    "icon": "♿",
    "description": "Una rampa accesible conecta la ciudadanía con los servicios.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2013-12632",
    "primaryTopics": [
      24
    ],
    "supportTopics": [],
    "caution": "Consultar la redacción tras Ley 4/2026 y el corte aplicable."
  },
  {
    "id": "ACCES_EUS",
    "name": "Ley 20/1997",
    "title": "Promoción de la Accesibilidad",
    "jurisdiction": "Euskadi",
    "scene": "Pasarela accesible vasca",
    "icon": "🦯",
    "description": "Una pasarela sin barreras incluye señales táctiles.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2012-541",
    "primaryTopics": [
      24
    ],
    "supportTopics": []
  },
  {
    "id": "RD193",
    "name": "RD 193/2023",
    "title": "Condiciones básicas de accesibilidad y no discriminación para el acceso y utilización de bienes y servicios a disposición del público",
    "jurisdiction": "Estado",
    "scene": "Puerta automática universal",
    "icon": "🚪",
    "description": "Una puerta automática permite el acceso de todas las personas.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2023-7417",
    "primaryTopics": [
      24
    ],
    "supportTopics": [
      26
    ]
  },
  {
    "id": "RD366",
    "name": "RD 366/2007",
    "title": "Condiciones de accesibilidad y no discriminación de las personas con discapacidad en sus relaciones con la Administración General del Estado",
    "jurisdiction": "Estado",
    "scene": "Ventanilla accesible estatal",
    "icon": "🛎️",
    "description": "Una ventanilla estatal dispone de asistencia y señalización accesibles.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2007-6239",
    "primaryTopics": [],
    "supportTopics": [
      24
    ],
    "caution": "Distinguir su ámbito estatal y no trasladar automáticamente a Euskadi."
  },
  {
    "id": "RD1112",
    "name": "RD 1112/2018",
    "title": "Accesibilidad de los sitios web y aplicaciones para dispositivos móviles del sector público",
    "jurisdiction": "Estado",
    "scene": "Móvil accesible",
    "icon": "📱",
    "description": "Un móvil permite ampliar texto y escuchar el contenido web.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2018-12699",
    "primaryTopics": [],
    "supportTopics": [
      24
    ]
  },
  {
    "id": "NO_DISCR",
    "name": "Ley 15/2022",
    "title": "Integral para la igualdad de trato y la no discriminación",
    "jurisdiction": "Estado",
    "scene": "Abrazo de trato igual",
    "icon": "🫂",
    "description": "Dos personas se dan un abrazo a la entrada de un servicio público, símbolo de igualdad de trato.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2022-11589",
    "primaryTopics": [],
    "supportTopics": [
      24
    ]
  },
  {
    "id": "RD1465",
    "name": "RD 1465/1999",
    "title": "Criterios de imagen institucional y producción documental y material impreso de la Administración General del Estado",
    "jurisdiction": "Estado",
    "scene": "Papel timbrado estatal",
    "icon": "🖋️",
    "description": "Un membrete y una pluma ilustran la presentación de documentos.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1999-19277",
    "primaryTopics": [],
    "supportTopics": [
      25
    ],
    "caution": "Apoyo formal del ámbito estatal, no norma autonómica general."
  },
  {
    "id": "BIB_EUS",
    "name": "Ley 11/2007",
    "title": "Bibliotecas de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Biblioteca vasca",
    "icon": "📚",
    "description": "Una biblioteca distribuye fondos y servicios por la red de lectura pública.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2011-16754",
    "primaryTopics": [
      27
    ],
    "supportTopics": []
  },
  {
    "id": "BIB_EST",
    "name": "Ley 10/2007",
    "title": "Lectura, libro y bibliotecas",
    "jurisdiction": "Estado",
    "scene": "Librería de la lectura pública",
    "icon": "📕",
    "description": "Una librería conecta libros, lectores y bibliotecas.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2007-12351",
    "primaryTopics": [
      27
    ],
    "supportTopics": []
  },
  {
    "id": "D232",
    "name": "Decreto 232/2008",
    "title": "Consejo Asesor de Bibliotecas de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Mesa redonda de bibliotecarios",
    "icon": "📔",
    "description": "Una mesa redonda asesora sobre bibliotecas y redes.",
    "url": "https://www.euskadi.eus/bopv2/datos/2009/01/0900217a.pdf",
    "primaryTopics": [],
    "supportTopics": [
      27
    ]
  },
  {
    "id": "D389",
    "name": "Decreto 389/2024",
    "title": "Estructura orgánica y funcional del Departamento de Cultura y Política Lingüística",
    "jurisdiction": "Euskadi",
    "scene": "Organigrama de cultura",
    "icon": "🎭",
    "description": "Un organigrama identifica el servicio responsable de bibliotecas.",
    "url": "https://www.euskadi.eus/bopv2/datos/2024/12/2405521a.shtml",
    "primaryTopics": [],
    "supportTopics": [
      27
    ],
    "caution": "Apoyo organizativo; considerar la corrección de 2025/980."
  },
  {
    "id": "CODCIV",
    "name": "Código Civil",
    "title": "Código Civil (Real Decreto de 24 de julio de 1889)",
    "jurisdiction": "Estado",
    "scene": "Códice de fuentes civiles",
    "icon": "📙",
    "description": "Un códice abierto muestra ley, costumbre y principios generales.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1889-4763",
    "primaryTopics": [
      28
    ],
    "supportTopics": [
      31
    ]
  },
  {
    "id": "L6_22",
    "name": "Ley 6/2022",
    "title": "Procedimiento de elaboración de las disposiciones de carácter general",
    "jurisdiction": "Euskadi",
    "scene": "Imprenta de reglamentos vascos",
    "icon": "🖨️",
    "description": "Una imprenta ordena la elaboración de disposiciones generales.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2022-12588",
    "primaryTopics": [
      28
    ],
    "supportTopics": [
      8
    ]
  },
  {
    "id": "TRATADOS",
    "name": "Ley 25/2014",
    "title": "Tratados y otros Acuerdos Internacionales",
    "jurisdiction": "Estado",
    "scene": "Firma de acuerdos internacionales",
    "icon": "🤝",
    "description": "Dos delegaciones firman un tratado en una mesa internacional.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2014-12326",
    "primaryTopics": [],
    "supportTopics": [
      28
    ]
  },
  {
    "id": "LJCA",
    "name": "Ley 29/1998",
    "title": "Reguladora de la Jurisdicción Contencioso-administrativa",
    "jurisdiction": "Estado",
    "scene": "Juzgado contencioso",
    "icon": "🧑‍⚖️",
    "description": "Un juzgado revisa la legalidad de actos y disposiciones administrativas.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1998-16718",
    "primaryTopics": [],
    "supportTopics": [
      1,
      8,
      25,
      28,
      33
    ]
  },
  {
    "id": "SANCION",
    "name": "Ley 1/2023",
    "title": "Potestad sancionadora de las Administraciones Públicas Vascas",
    "jurisdiction": "Euskadi",
    "scene": "Semáforo sancionador",
    "icon": "🚦",
    "description": "Un semáforo controla inicio, instrucción y resolución sancionadora.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2023-9167",
    "primaryTopics": [
      32
    ],
    "supportTopics": []
  },
  {
    "id": "CJAE",
    "name": "Ley 9/2004",
    "title": "Comisión Jurídica Asesora de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Sala de dictámenes de la Comisión Jurídica Asesora",
    "icon": "💬",
    "description": "Una comisión examina dictámenes de revisión y responsabilidad.",
    "url": "https://www.euskadi.eus/bopv2/datos/textosconsolidados/200406397_20110427a.pdf",
    "primaryTopics": [
      33,
      34
    ],
    "supportTopics": [],
    "caution": "Preferir el consolidado del BOPV: el manual advierte que el BOE no integra la reforma de 2011."
  },
  {
    "id": "D73",
    "name": "Decreto 73/2011",
    "title": "Modificación del límite mínimo de cuantía en los asuntos sobre responsabilidad patrimonial que deban ser dictaminados por la Comisión Jurídica Asesora de Euskadi",
    "jurisdiction": "Euskadi",
    "scene": "Regla de cuantía del dictamen",
    "icon": "📏",
    "description": "Una regla mide si la cuantía de una reclamación patrimonial alcanza el umbral del dictamen.",
    "url": "https://www.euskadi.eus/bopv2/datos/2011/04/1102288a.shtml",
    "primaryTopics": [],
    "supportTopics": [
      34
    ]
  },
  {
    "id": "LCSP",
    "name": "Ley 9/2017",
    "title": "Contratos del Sector Público",
    "jurisdiction": "Estado",
    "scene": "Mesa de contratación",
    "icon": "📝",
    "description": "Una mesa examina contratos y responsabilidad frente a terceros.",
    "url": "https://www.boe.es/buscar/act.php?id=BOE-A-2017-12902",
    "primaryTopics": [],
    "supportTopics": [
      29,
      34
    ],
    "caution": "Apoyo delimitado, especialmente responsabilidad del contratista; no todo el régimen de contratación."
  }
];
export type LawId = AtlasLaw['id'];
export type AtlasRole = 'all'|'primary'|'support';
const normalize=(value:string)=>value.toLocaleLowerCase('es-ES').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export const topicLabel=(topic:number)=>topicOptions.find(t=>t.number===topic)?.title??'';
export function filterAtlas(query:string,topic:number,jurisdiction:Jurisdiction|'all',role:AtlasRole): AtlasLaw[] {
  const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
  return laws.filter(law=>{
    const primary=topic===0?law.primaryTopics.length>0:law.primaryTopics.includes(topic);
    const support=topic===0?law.supportTopics.length>0:law.supportTopics.includes(topic);
    const roleMatches=role==='primary'?primary:role==='support'?support:primary||support;
    const labels=[...law.primaryTopics,...law.supportTopics].map(n=>topicLabel(n));
    const haystack=normalize([law.id,law.name,law.title,law.scene,law.description,law.jurisdiction,...labels].join(' '));
    return roleMatches&&(jurisdiction==='all'||law.jurisdiction===jurisdiction)&&terms.every(term=>haystack.includes(term));
  });
}
export const atlasCoverage=topicOptions.filter(t=>laws.some(l=>l.primaryTopics.includes(t.number)||l.supportTopics.includes(t.number))).length;
export const technicalTopicNote='El tema 13 (primeros auxilios) es técnico, no un bloque de artículos legales: la LPRL aparece como remisión al tema 11. El manual recoge bibliografía GV/Osakidetza y ERC 2025 como apoyo técnico. No convertir estas guías en leyes.';
