-- Individual review of contextual legacy notes in T24/T25/T26.
-- Approved IDs: 10 + 34 + 50. Only this new review object is added.
-- Original reservations, GOLD classifications, question content and manuals
-- remain unchanged; eligibility still enforces every independent exclusion.
DO $migration$
DECLARE
  releases jsonb := $release_data$
[
  {
    "question_id": 8906,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8906,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "c8ce829dec2e796245eb2241bae1456e",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Integridad de la información. C identifica que faltan documentos indispensables y se obliga a consultar de nuevo. A trata uniformidad, B orientación a demanda y D cobertura universal; no explican el defecto de completitud descrito. El núcleo es la distinción de criterios de calidad, no un plazo o trámite legal. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "3ac0f1a7fa6e1cf7e2346ee9df5efab2"
  },
  {
    "question_id": 8913,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8913,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "c503c3eda40cd6b3c80c7c69a712fe1b",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Apoyo dirigido a la propia persona y confidencialidad ante acompañantes. A mantiene a la persona adulta como interlocutora, pregunta por el apoyo y no presupone autorización del acompañante. B interviene sin permiso, C presume incapacidad y D sustituye a la persona por el acompañante. No se prescribe un método concreto de autenticación ni una adaptación técnica instalada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "e96b8083f253b0060023758eecdf44f1"
  },
  {
    "question_id": 8918,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8918,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "f367c5e665959e2593eade44d8a0cc32",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Diseño universal desde el origen. D corresponde al diseño para el mayor conjunto de personas desde el principio y admite productos de apoyo. Las alternativas trasladan el supuesto a una adaptación individual o posterior. Se reconoce la definición del manual; no se aplica el futuro RD707 ni se certifica una oficina. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "f382c2026c6ad7912f946922a3c20abf"
  },
  {
    "question_id": 8919,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8919,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "8ea23bf24481c3eadb2815831f574bf1",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Concretar la demanda antes de informar o actuar. A aclara la petición mediante preguntas. Derivar sin escuchar, recopilar todos los datos o prometer una concesión no identifican la necesidad. La fuente marca expresamente la secuencia como pauta profesional y no como articulado. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "abb0c78d600b29242336027a89b70333"
  },
  {
    "question_id": 8920,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8920,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "2e5c5e079e44dff5d95a745f50d41870",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Clasificar canal, tiempo y asistencia de una atención. B recoge teléfono más correo electrónico, respuesta diferida y asistencia por personal. Las otras opciones confunden canal con inmediatez o autoservicio. Los medios y la respuesta al día siguiente son hechos dados, no una afirmación de disponibilidad real ni un plazo obligatorio. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "db7222f4577b858a266d7842a8f4003a"
  },
  {
    "question_id": 8925,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8925,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "5ad5fe8cc2c6a6de936007733bd794fe",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Lectura fácil sin alterar el contenido jurídico dado. A adapta redacción y presentación conservando contenido. B elimina exigencias, C sustituye todo por pictogramas y D confunde adaptación con traducción obligatoria. Se usa el primer bloque didáctico de la línea593, no su actualización futura sobre RD707. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "33b45033fb9635a77450faa53a0f6406"
  },
  {
    "question_id": 8931,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8931,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "d6393f2ad00d7329f707068f934188dc",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Ajuste razonable individual frente a diseño universal. B corresponde a la adaptación necesaria y adecuada de un caso individual sin carga desproporcionada. A se refiere al diseño desde origen y C/D a categorías ajenas. Solo se reconoce la definición ofrecida; no se decide si una actuación real cumple requisitos ni se aplica una regla futura. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "d08595d6b0d8f3a06b7eae8dc74f9408"
  },
  {
    "question_id": 8934,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8934,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "9d43631fc146b4cbf118ce66d0bc320a",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Reescribir con claridad conservando una condición exigida. A preserva el requisito que el enunciado ya da como obligatorio y lo explica con claridad. B/C permiten suprimirlo y D impide cualquier reescritura. No hay que decidir cuál es el requisito vigente de una prestación concreta. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "ff296f646b72230a4247afbf8faadd8e"
  },
  {
    "question_id": 8941,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8941,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "0eff0fadb4aaece1b06084cb900469c3",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Atención intercultural individual y comprobación de comprensión. B combina lenguaje comprensible, apoyo adecuado y comprobación sin alterar requisitos. A deniega información por idioma, C dispensa sin fundamento y D infiere necesidades por nacionalidad. No garantiza un intérprete universal ni presupone un servicio desplegado. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "57e2892ce54c1db267a1c015d13e4aeb"
  },
  {
    "question_id": 8949,
    "topic_number": 24,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8949,
      "source_version_id": "6137ca9b-c95a-4936-96fb-5b814674abef",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "2c998a3e7841f875015eb33426a57957",
      "legacy_normative_reservations": "NV24-01/02/03/04; RD707 no vigente hasta 2027-01-02",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Evitar estereotipos de origen al atender. C evalúa las necesidades de esa persona mediante atención individual. Las demás opciones presuponen necesidades por país, niegan adaptación o conceden exenciones automáticas. La respuesta se resuelve por la pauta didáctica de escuchar sin atribuir rasgos nacionales. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "382cb09adee0ed0d7d8c6e7b971ebf91"
  },
  {
    "question_id": 8954,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8954,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "65c3e10d13e9b0014943c40c9e3c1fa7",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Longitud orientativa y validez jurídica. D distingue recomendaciones IVAP de requisitos de validez. A convierte la longitud en causa de nulidad, B la limita sin fundamento a notificaciones electrónicas y C permite omitir datos preceptivos. El propio ítem rechaza convertir una cifra de estilo en obligación legal. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "6949daa4ae539994a7acbaf57b47145c"
  },
  {
    "question_id": 8956,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8956,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "6df6c4fab16801ac317b214a42731c34",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Conservar modalidad al reescribir. A cambia podrá por puede y conserva una facultad. B añade renuncia, C prohíbe y D obliga. La frase objeto de reescritura aporta el significado; no se decide el régimen vigente de alegaciones. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "e1d8f572fe2e60301f16f106ba2dcdc6"
  },
  {
    "question_id": 8957,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8957,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "0c43544e68ccd42fc4fe058b26686804",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Autorización como documento de decisión. D clasifica por función una declaración habilitante que el enunciado atribuye a un órgano competente. A acredita hechos, B valora y C transmite. No se determina quién es competente ni qué procedimiento autoriza una actividad real. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "d8f10107aa768e1481cea1c2a504faeb"
  },
  {
    "question_id": 8958,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8958,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "8a65e2a45195ea028faf83a335be635e",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Uso funcional de la voz pasiva. D permite destacar el objeto o no mencionar al agente cuando no sea necesario. A oculta responsabilidad debida, B formula prohibición absoluta y C exige rango legal. Es una pauta de redacción IVAP expresamente atribuida a esa fuente. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "82fd4145560e276f66ee74073e133aa0"
  },
  {
    "question_id": 8959,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8959,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "7941eebdb33517de2c94367575c86e1b",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Equilibrar precisión técnica y comprensión. B mantiene términos necesarios explicándolos. A elimina precisión, C excluye a la audiencia no especialista y D cambia efectos según lector. El dilema es lingüístico y no depende del conflicto D19/2024. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "da2e3c2e341624bcc885140510467ac9"
  },
  {
    "question_id": 8960,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8960,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "298304c407bfb1ea160bce9236e244f1",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Estructura, estilo y contenido del escrito. A reproduce los tres factores adicionales del IVAP. B enumera partes del esquema comunicativo general, C garantías técnicas y D componentes de un expediente. No se convierte la tríada didáctica en requisito legal documental. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "64a042dbcff792aab47125e16bcca815"
  },
  {
    "question_id": 8961,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8961,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "a7a9f25359cb6410bf3787ce4b45cce8",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Lenguaje inclusivo conservando sujeto y objeto. B conserva personas interesadas y su expediente. A/D amplían sujetos y expedientes accesibles, C los sustituye por personal y expedientes ajenos. Es equivalencia semántica de la frase dada, no decisión de acceso a un expediente. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "933be0d3c2f79c956a50eb74e54394dd"
  },
  {
    "question_id": 8962,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8962,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "93cb48ea537191ae09e6f27984917363",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Clasificación didáctica por participantes. C reconoce una clasificación posible compatible con la funcional. A la vuelve legal y cerrada, B atribuye competencia y D requisitos electrónicos. La opción correcta niega que el modelo produzca efectos jurídicos. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "f7cdc764db599514d88915b2bb2a8019"
  },
  {
    "question_id": 8964,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8964,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "7c408037db6bf8aa10378821bc82f951",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Verbo directo y responsable dado. C conserva al servicio de becas y la revisión, suprimiendo nominalización. A cambia revisar por aprobar, B cambia actor y D convierte actuación anunciada en facultativa. La competencia del servicio es una premisa del enunciado. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "81811636d365fc1bae4f06a0f1745b78"
  },
  {
    "question_id": 8966,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8966,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "01a7ff116a0e55f1ccc96e223067a515",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Sexismo y androcentrismo en la terminología IVAP. D distingue atribución de roles por sexo y centralidad universal del hombre. A invierte, B reduce a gramática y C equipara cualquier masculino a androcentrismo. No se aplica un régimen sancionador o una norma nueva de igualdad. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "145718b4c6ee58aa51fbad28551aac2e"
  },
  {
    "question_id": 8967,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8967,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "bf7fd59c3715b466f13463c2189b66c0",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Corrección de preposición, gerundio y concordancia. A corrige de acuerdo a por de acuerdo con, regulando por que regula y conserva el singular. B conserva la preposición desaconsejada, C el gerundio y D introduce discordancia. La respuesta depende de la pauta lingüística indicada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "324b18e6d0e1adca44a0edc25d9f3b1f"
  },
  {
    "question_id": 8968,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8968,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "b71bb5d2c4d08910ed5af1985a850647",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Funciones de informe, convocatoria y acuerdo. D asigna juicio, transmisión y decisión a los tres documentos descritos. A/B/C permutan funciones. No determina efectos ni validez de documentos reales, sino la clasificación funcional IVAP. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "817344f226a3171482207884758a1295"
  },
  {
    "question_id": 8969,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8969,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "be30104fdca02d72ed676cc4d1ec5217",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Grafía de la sigla IVAP. B escribe las letras juntas, en mayúsculas y sin puntos internos. A/D añaden puntos y C espacios. El punto final visible de la opción es puntuación de cierre, no un elemento de la sigla. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "3da834877c158589009e74830a6bd441"
  },
  {
    "question_id": 8970,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8970,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "370f6449ca7046d3c43079e469d75e41",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Claridad, precisión y corrección lingüística. C es la tríada literal de cualidades IVAP. Las restantes mezclan solemnidad, impersonalidad, extensión, reiteración o formalismo. No se requiere resolver una obligación normativa. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "97d256cb42e96f0247b5090808a2059d"
  },
  {
    "question_id": 8971,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8971,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "1bcf411b700ce37a5229673acc20294e",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Concordancia en pasiva refleja. C hace concordar se indicarán con los trámites. A/D dejan verbo singular con sujeto plural y B hace lo inverso. La decisión es gramatical y no afecta a plazos ni trámites. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "31f0c70f1e8ca01443aec52cb0cd97a8"
  },
  {
    "question_id": 8973,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8973,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "4201da31c627cc053dfea51390ba8799",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Asunto de correo concreto y recuperable. C anticipa los datos presupuestarios y la fecha que el enunciado aporta. A/B/D son títulos genéricos que no permiten localizar la tarea. No se calcula ni se crea un plazo administrativo. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "f69898703c212bf4a14497dcd9353729"
  },
  {
    "question_id": 8974,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8974,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "0eabf72e38d6f7f69616e250fa6235da",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Efecto halo como barrera personal descrita. D nombra el sesgo explícito de la primera impresión sobre preguntas posteriores. A afecta al código, B a ausencia de respuesta y C a ruido ambiental. Se clasifica una conducta descrita, sin diagnosticar a una persona por un gesto. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "23d85eb371d5e01749ed12ba73dd8443"
  },
  {
    "question_id": 8975,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8975,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "b349e4918de9a7e1631a2387ea1fd541",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Jerarquía visual para legibilidad. B aporta intertítulos, énfasis selectivo y espacios. A elimina jerarquía al resaltar todo, C quita pistas y D densifica. No se utiliza la referencia futura a RD707 de la línea247 para justificar la clave. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "2b6b07bc8c55475cbd5b222af22b4f32"
  },
  {
    "question_id": 8976,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8976,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "774cfcd3a98fdd4d3a7dacd6f5bb7718",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Barra limitada y rechazo de arroba en la pauta IVAP. B reserva barra a impresos, encabezados o firmas y evita arroba. A invierte la recomendación y C/D equiparan o generalizan signos. El ítem pregunta por una guía de estilo, no por una lista legal obligatoria de fórmulas. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "e3404eb7b9441f5fadd7787ece04bc92"
  },
  {
    "question_id": 8979,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8979,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "b151cdb54346536fe13756f6b04d0f7a",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Datación ortotipográfica. A usa coma, mes minúsculo y año sin punto de millares. B/D añaden fórmulas y mayúscula desaconsejadas; C omite coma y puntúa el año. No evalúa fecha de eficacia de un acto ni autenticidad de una firma. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "359c69641f990dd3766d0ae70b6763c6"
  },
  {
    "question_id": 8981,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8981,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "d22c3482994c1a3793f46e8fac2aa3fe",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Barreras semántica y física. A corresponde al tecnicismo incomprendido y al ruido de obras. B/C cambian la naturaleza del obstáculo y D invierte ambas. No se decide el significado jurídico del efecto desestimatorio. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "a550a20c42934060f40cea14af49e084"
  },
  {
    "question_id": 8982,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8982,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "d7ce0cf938c21fa69ecd58318bbbfb55",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Constancia frente a decisión. A distingue conocimiento acreditativo de voluntad decisoria. B homogeneiza, C invierte y D confunde constancia con transmisión. La clasificación IVAP basta sin resolver competencias o efectos del D149. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "6a460c09546d21f9fb4e03d520bacbca"
  },
  {
    "question_id": 8983,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8983,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "828156e5bc5c25c291eb5538bf132e0c",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Permanencia del escrito y respuesta no necesariamente inmediata. C permite conservar y releer y no impone simultaneidad. A exige respuesta inmediata, B elimina toda distorsión y D niega estructura/contexto. La redacción suele y puede evita elevar una tendencia a regla universal. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "5e1d6b98301631faba6ffb48c4daf9a3"
  },
  {
    "question_id": 8985,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8985,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "fd456d7d22f5f7691db8d9b02ab6b291",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Certificado de asistencia como constancia. C acredita un hecho ya comprobado mediante persona competente. A reproduce un acta, B valora y D comunica una sanción. La respuesta se apoya en IVAP y la distinción de funciones; no se escoge un órgano certificador ni se resuelve la compatibilidad residual D149/LPAC. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "d94d17bde3251389c6d28ca0e5e90414"
  },
  {
    "question_id": 8986,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8986,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "7fea775c0a8b8b55a065e303c633cb75",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Cargo femenino en alusión individual conocida. C denomina directora a la mujer destinataria. A confunde órgano y titular, B desdobla innecesariamente y D impone sustituir la persona por el órgano. Es la pauta lingüística individual del IVAP. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "58982b0cbf25793bf58140706d1ed0af"
  },
  {
    "question_id": 8987,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8987,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "c9a5b1fbe4f4dcc05da2a4b51cd79576",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Retroalimentación para comprobar comprensión. B es la respuesta del receptor que permite comprobar la comprensión. A codifica, C describe circunstancias y D repite sin obtener respuesta. No se infieren aceptación, recurso ni efectos de notificación. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "87625eec55096aa9b98057141cf606ba"
  },
  {
    "question_id": 8992,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8992,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "6f2ec693d78b8a8c06bc0c12557953f6",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Tecnolecto como variedad especializada. B define una variedad propia de la actividad administrativa. A la reduce al soporte, C crea una lengua oficial independiente y D excluye todo lenguaje común. No se resuelve régimen de cooficialidad ni D19/2024. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "0ebf577bbefba338c9f8ba07f1acc323"
  },
  {
    "question_id": 8993,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8993,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "b70d99d9312d8aa1416feacbb2ee2d41",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Código frente a canal. A identifica euskera como sistema de signos y correo electrónico como medio. B los invierte, C confunde mensaje/contexto y D respuesta. Usar euskera es una premisa del ejemplo, no un juicio sobre elección o aplicabilidad lingüística. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "959fc56185a5d4a3c59eea6fb6d991cf"
  },
  {
    "question_id": 8994,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8994,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "c0922c31941ad2aa354169a1fa39834a",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Carta protocolaria para agradecimiento. B corresponde al agradecimiento institucional sin acto que notificar. A acredita un acuerdo, C valora y D notifica resolución. El enunciado excluye precisamente la decisión jurídica cuya notificación exigiría otro análisis. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "49b2084c4371c66f7212ed6f56178fce"
  },
  {
    "question_id": 8995,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8995,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "910e49deb8224e6da8c1e8c131a1ecf8",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; No trasladar automáticamente un modelo AGE a Euskadi. D mantiene la separación entre el modelo estatal usado por IVAP y requisitos aplicables en Euskadi. A/C universalizan plantilla o competencias y B desplaza LPAC40. Se libera la cautela sobre alcance del modelo, sin determinar la norma aplicable a un documento real ni la vigencia de D19/D149. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "a98591f445d1a2da2ad8327cd2314964"
  },
  {
    "question_id": 8996,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8996,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "d076c50d04f9766fe6cb6e74034c7a4a",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Oficio como transmisión entre unidades. A transmite a otra dirección un listado ya elaborado. B valora, C habilita y D es petición de particular. La clasificación del género basta; no se fija el canal oficial ni la lengua exigible. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "09c994775ab86d7e2f78fd5a3326541a"
  },
  {
    "question_id": 8997,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8997,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "bae619bc29cc44b50bc52e48adc69b66",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Salto semántico. A nombra el cambio de masculino supuestamente genérico a exclusivo. B desdobla, C nominaliza y D trata concordancia. La fuente define el fenómeno y no hace falta aplicar un mandato legal de igualdad. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "141fb4731b020f9f8014edfa6ddb4dd8"
  },
  {
    "question_id": 8999,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 8999,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "5d5a3f785b43812dfa4da0e02e05ad50",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Cuatro partes del encabezamiento orientativo IVAP. B enumera cabecera, título, datos generales y destinatario. A describe carta, C contenido resolutivo y D pie/diligencia. El propio enunciado califica el modelo como orientativo y evita universalizarlo como plantilla jurídica. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "99fc01d058fb7bbdccfdf77dce70be06"
  },
  {
    "question_id": 9000,
    "topic_number": 25,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9000,
      "source_version_id": "608d799d-c80c-4808-a6bc-30859bdc1239",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "4c7d1c700b1e64479744dca7e148a7f2",
      "legacy_normative_reservations": "NV25-01/02/03/04; no calificar aplicabilidad D19/2024",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Genérico para documento abierto. D usa persona solicitante cuando no se conoce destinatario. A presupone género, B aplica regla de documento cerrado y C borra un requisito. La forma inclusiva conserva la identificación que pueda exigirse, sin decidir cuál exige un procedimiento concreto. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "12f3da2ac127001180dabb552d1479b9"
  },
  {
    "question_id": 9034,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9034,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "ca728a773d975b58826900ae230cbed8",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Datos necesarios de una nota de devolución de llamada. A conserva fecha/hora, contacto, nombre facilitado y resumen; cargo o entidad solo si pertinente. B exige datos innecesarios, C pide una contraseña y D divulga ausencia privada y omite asunto. El enunciado excluye identificación oficial; no se crea un protocolo de autenticación. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "8e9afec95131c29225e66351e2715037"
  },
  {
    "question_id": 9035,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9035,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "fc03ac9e110de82fde526ed7cb9e26fa",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Dejar terminar y sintetizar un relato largo. B deja terminar y resume para confirmar antes de responder. A interrumpe sistemáticamente, C cambia el asunto y D supone comprensión sin contrastar. Es una técnica IVAP de escucha, no un efecto jurídico del relato. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "a4e476c95f7e239e5769511aed155912"
  },
  {
    "question_id": 9036,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9036,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "3d717fe120e0f11d4099e813450e138d",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Continuidad cuando no es posible acompañar físicamente. D informa por teléfono al compañero autorizado solo de lo pertinente. A obliga a repetir, B asume competencia ajena y C divulga a cualquier extensión. El hecho de no poder acompañar está dado; no se garantiza una infraestructura concreta. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "8f413030f9ccb2f8d52bef9293dd3c98"
  },
  {
    "question_id": 9037,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9037,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "f5380682269673166de12af3e2eac2fc",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Paralingüística como aspectos no semánticos de la voz. A clasifica volumen, timbre, ritmo y silencios. B gestos/postura, C distancia y D significado léxico no son la categoría pedida. No se extrae de esas cualidades intención, personalidad o identidad jurídica. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "a356a72c71069a71815735af8eba5fa1"
  },
  {
    "question_id": 9039,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9039,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "fe8307f03c7894a867937a99b8ce43b5",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Presentación del servicio al descolgar. C identifica unidad y persona que atiende, saluda y ofrece ayuda. A confunde presentación con pedir DNI a todos, B omite elementos y D guarda silencio. El límite de la línea246 distingue presentación del servicio y autenticación de quien llama. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "6c36d599d384e3fd3cb300e2ce6ad2f4"
  },
  {
    "question_id": 9042,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9042,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "504b4945ebc18ef30a779df16125da96",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Cuatro fases didácticas de la atención telefónica. B ordena presentación, escucha/identificación de necesidad, respuesta y cierre. A responde antes de identificar, C añade derivación/encuesta obligatorias y D registro/autenticación universales. Es modelo de atención IVAP, no fases de un procedimiento legal. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "eed11de2581aba11bd0eb5f2a345432f"
  },
  {
    "question_id": 9043,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9043,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "cb4bc02540514b4067f85667527c7d9e",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Intervalos de Hall según IVAP. D reproduce las cuatro franjas de la tipología citada; A/B/C intercambian categorías. Enunciado y explicación atribuyen cifras al temario y niegan obligación física. No se elige un punto fronterizo ni se infiere conducta individual. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "560615c7ff5479eaddd20fd1a3284d7a"
  },
  {
    "question_id": 9044,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9044,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "1aecd8297506a8c19c192254b297b94e",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Anotación y llamada posterior. C corresponde a consulta interna de la misma unidad y respuesta posterior. A confunde consulta con transferencia, B atención inicial con respuesta inmediata y D pierde seguimiento. No se promete un plazo legal ni disponibilidad real no acreditada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "77a4fdaae2065dae3350ac8ec03dc865"
  },
  {
    "question_id": 9045,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9045,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "c9a2b92a05046277131dc8b020871df6",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; No confiar en tapar el auricular como garantía. A evita transmitir la conversación confidencial. B ofrece garantía técnica absoluta, C aumenta volumen y D comparte todo. El cuidado de no divulgar está documentado; no se prescribe qué botón, aplicación o mecanismo interno debe emplearse. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "95edeb3c1b5514295ade698dfcae8154"
  },
  {
    "question_id": 9046,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9046,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "34e44d069c1b6eba694bc18fe6ebbeba",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Información esencial antes de la complementaria. C ordena lo principal y luego detalles. A empieza por excepciones, B deja desorden y D oculta la instrucción hasta después. La fuente lo presenta como sintaxis y planificación oral. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "62589a42e03f1446976ff8aa5bd69c76"
  },
  {
    "question_id": 9047,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9047,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "32631282dfac615ca589f8c3be584d5f",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Gesto que regula el turno. B corresponde al gesto cuya función de ceder turno está expresamente descrita. A/C atribuyen contradicción o emoción necesaria y D certificación formal. No se infiere intención oculta de una señal aislada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "4629a76388cafa9f0496c92b998005ce"
  },
  {
    "question_id": 9048,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9048,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "f1a8f6ee1d365aa455358805500d34d3",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Fases de atención presencial. D ordena acogida, identificación, gestión y cierre. A/B alteran orden y C elimina gestión. La línea137 delimita expresamente fases didácticas frente a procedimiento administrativo. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "0893bf9e34b8b63bc06365382051f956"
  },
  {
    "question_id": 9049,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9049,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "21e6e6c8d20d8b6067a95f50f3726514",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Asertividad con firmeza y respeto. B expresa criterio y escucha sin agresión. A presupone renuncia, C imposición agresiva y D solo preguntas. La limitación legal es premisa del ejemplo; no se decide su vigencia o alcance. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "7fa4a4f8e49965d7723bcf41662450f6"
  },
  {
    "question_id": 9050,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9050,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "886b58f364e87aa33702fff3771d457c",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Explicar la espera y ofrecer alternativas. D explica búsqueda y ofrece espera o contacto posterior. A impone espera muda, B afirma información no comprobada y C transfiere indiscriminadamente. Es pauta general condicionada a posibilidades, sin tiempo garantizado ni protocolo interno concreto. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "7ef583499c18fcee24f7007f6d9e3bf6"
  },
  {
    "question_id": 9051,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9051,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "c65faf2b7fa63acb9f93700de8a5cb88",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Cantidad de información pertinente. A facilita lo necesario evitando añadidos confusos. B sobrecarga, C deja información insuficiente y D suprime requisitos difíciles. No se decide el contenido legal de esos requisitos. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "cca2735a701f2d0726453e295f8b29f9"
  },
  {
    "question_id": 9052,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9052,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "86701e2419de884c5540a3e1bc0f1378",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Recibir crítica fundada como mejora. D acepta y canaliza una crítica acreditada para mejorar. A la personaliza, B acepta incluso pretensión ilegal y C niega fallos. La respuesta no crea derecho a una resolución favorable. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "4bf292e78478a33d7bedd7449d20bfd4"
  },
  {
    "question_id": 9053,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9053,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "a1e02aced0088343346fcde3d5a45853",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Alternativas ante destinatario ocupado. A informa demora y ofrece opciones o mensaje. B impone espera indefinida, C niega alternativas y D transfiere a persona no autorizada. No inventa hora de disponibilidad ni divulga causa privada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "0b2e277457f3e42d9c75d15bd0b2418e"
  },
  {
    "question_id": 9054,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9054,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "ecf6015026404d85bd4ed7ec82717003",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; No inferir intención o capacidad por evitar mirada. B escucha, verifica y adapta. A presume incapacidad de comprensión, C exige contacto visual y D atribuye ocultación. La opción correcta aplica precisamente la cautela NV26-03 y evita diagnóstico o denegación por gesto. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "bccb7df9ca1734600c29696cde64d1c5"
  },
  {
    "question_id": 9055,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9055,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "1e2116b5a8f8be51ebe8f76ba8d92ac9",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Condicional de cortesía. A formula una petición con podría. B ordena tajantemente, C amenaza y D vuelve opaco el mensaje. La pauta es lingüística IVAP, no una fórmula legal obligatoria. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "ce05af36511f9e5f20e1da2dd1debb85"
  },
  {
    "question_id": 9056,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9056,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "33c606b95952211a1617a987620777ec",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Sonrisa telefónica como tono cordial. D alude a amabilidad en voz. A presume imagen, B risa constante y C infantilización. No permite conocer por el tono el estado mental de quien llama. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "9219b5c59f1710c7e18052c28da776f2"
  },
  {
    "question_id": 9057,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9057,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "99a186534d3139482eef965b1fbee54d",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Orientación sin traslado efectivo. C indica quién y dónde sin transferir petición. A requiere traslado, B gestión directa y D solo cierre. Se clasifica la gestión descrita, sin atribuir competencia resolutoria adicional. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "149b55a92cf7beb6cb4f92f42692e63b"
  },
  {
    "question_id": 9059,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9059,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "5bcde30ccc3f1f45a64de259d7bc54d6",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Explicar tecnicismo necesario con lenguaje común. D conserva término y añade paráfrasis. A elimina el requisito, B sube volumen y C añade jerga. No se decide si una condición concreta es legalmente exigible; esa necesidad viene dada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "67f811883c353113447a8857bfd6905e"
  },
  {
    "question_id": 9060,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9060,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "47ef89a2888e66f8c52fe17f22687f5d",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Contradicción aparente sin inferir mentira. C reconoce la función didáctica y niega prueba de mentira. A confunde confirmación, B legitimación y D certeza mental. La cautela está incorporada en la clave y en evidencia secundaria exacta. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "78452578fc8848c21071c475ac18ebc1"
  },
  {
    "question_id": 9061,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9061,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "252d124a7fe2f81c3248e4e021ad26fb",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Vocalización que cubre una dificultad verbal. D identifica mmm mientras se busca palabra. A autentica identidad, B presupone contradicción y C sustituye procedimiento. La función está dada en contexto; no se diagnostica duda o intención oculta. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "f24ec9faa205a704d976bedb01374e57"
  },
  {
    "question_id": 9062,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9062,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "9fce34bdd5d51c0cea4712ee09c29e6f",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Carácter efímero de oralidad sin constancia. B explica dificultad de recuperar literalmente un mensaje sin registro. A alternancia y D adaptación no explican conservación; C es rasgo escrito. El enunciado excluye grabación lícita y no afirma que exista ni que se pueda grabar en un servicio concreto. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "12670ad3239570b9194819ba88c1c9cf"
  },
  {
    "question_id": 9063,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9063,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "d126932ff6246ae178394699004fa591",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Bidireccionalidad como alternancia. A alterna emisor/receptor. B niega intercambio, C confunde con dos canales y D atribuye resolución automática. La propia fuente separa respuesta comunicativa inmediata y decisión administrativa. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "82b17365f54c52c910ae937958159218"
  },
  {
    "question_id": 9064,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9064,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "9661c7c7d4b9431cbef6e206fa0733dc",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Acompañar y presentar si es posible. C acompaña y transmite asunto pertinente con confidencialidad. A orienta sin acompañar, B fuerza repetición y D divulga datos irrelevantes. La posibilidad física es premisa y no se presume representación legal del acompañante. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "d14461a7fa08e4a8410b799facf9b2de"
  },
  {
    "question_id": 9065,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9065,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "819e061a8a5b47703d6437961870cb91",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Kinésica como disciplina de gestos y postura. D es la categoría de los movimientos/expresiones enumerados. A estudia espacio, B voz y C una función comunicativa. No se usan asociaciones de posturas como diagnóstico individual. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "44a89d014b3b2dc4405f8dc70e44c26b"
  },
  {
    "question_id": 9066,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9066,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "fd89c5bb81f64259a7479f9103f5b156",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Explicar una consulta intermedia. B informa de la búsqueda para evitar desconcierto. A silencia el motivo, C termina atención y D responde sin comprobar. El uso de base de datos es un hecho del escenario, no autorización de acceso ni protocolo prescrito. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "5f585c4a7415247ee647361d729cf1fe"
  },
  {
    "question_id": 9067,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9067,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "31b36d09d51489bb6ed1ab95557fad1e",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Reconocer malestar expresado y concretar necesidad. D reconoce la frustración que la persona expresa y pregunta para continuar. A la niega, B promete concesión y C escala el tono. Se responde a emoción verbalmente expresada, no inferida por lenguaje corporal. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "2bb56310fbf9f8e26827d087bcc7c28c"
  },
  {
    "question_id": 9068,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9068,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "14d9e7e410401015e0ec8a1e4958f96f",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Aclarar posibilidad de contacto antes de nombre en pauta IVAP. B sigue la secuencia explícita y pide identificación solo cuando proceda. A recopila DNI/domicilio sin necesidad, C causa privada y D expedientes completos. La fuente separa esta cortesía de la autenticación para información particular; no se omite una comprobación legal necesaria. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "9ef157d5eec8dde31fd2c5a22a5dc42a"
  },
  {
    "question_id": 9069,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9069,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "308a54a2257e558559485f77ad54185e",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Tercer tono y treinta segundos como referencias de calidad. C conserva cifras y las llama pautas profesionales. A/B/D cambian magnitud o confunden con plazos legales. Enunciado, respuesta y explicación permiten aplicar NV26-03 sin universalizar cifras. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "d0864e73217b603c626b56873d9f7004"
  },
  {
    "question_id": 9070,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9070,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "0997e0f6536998b8010e694d346b8472",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Cerrar con consulta resuelta o encaminada. C comprueba la necesidad comunicativa. A exige aceptación, B notificación y D tiempo mínimo. La fuente distingue consulta de expediente, por lo que no se requiere una resolución jurídica para terminar la llamada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "ab7b35d499efef255b220ecb9349cab8"
  },
  {
    "question_id": 9071,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9071,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "d3a51f1711051d676e6d4f31369006d8",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Acogida con disponibilidad e interés. B transmite disponibilidad durante la tarea interna. A la declara prioritaria siempre, C condiciona saludo y D obliga a hablar sin escuchar. No impone un orden operativo universal frente a protocolos o urgencias. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "3cd76e2cf28f658ada143967c63c5a94"
  },
  {
    "question_id": 9072,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9072,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "a67296bc6e5550dd5bba1714710800fd",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Identificar la convocatoria y confirmar comprensión. A pregunta y resume antes de dar documentos. B recoge identidad sin conocer si hace falta, C usa una convocatoria no confirmada y D deriva sin objeto. El núcleo profesional evita información inventada; no fija un método de identificación ni un derecho procesal nuevo. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "6b93b87442919e371e10280e025e0ef4"
  },
  {
    "question_id": 9073,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9073,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "7c4b0eafe829edc24a531d0f5f4e72fc",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Dar contacto adecuado si transferencia no es posible. A ofrece contacto de la unidad que puede contestar. B abandona, C declara resuelta y D transfiere arbitrariamente. La imposibilidad está dada, se conserva la alternativa condicional IVAP y no se afirma un despliegue técnico concreto. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "617963f758383a76de79cff3e611f604"
  },
  {
    "question_id": 9074,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9074,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "d7871128e413faad274826f011831ff3",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Adaptación del registro oral frente al escrito. A distingue adaptación durante exposición y antes de terminar el texto. B la retrasa hasta después, C la impide durante conversación y D hasta respuesta del destinatario. Es comparación didáctica de modalidades, no regla jurídica de forma. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "b92852ef3248e21eb9a065fd065780f5"
  },
  {
    "question_id": 9075,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9075,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "af623df29cfa592e9586a632593564fd",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Derivación con traslado efectivo. D describe el traslado a unidad especializada. A supone gestión directa, B acogida y C ausencia de traslado. Repite el criterio de9057 desde el caso opuesto; se conserva una sola familia compartida, no se infla cobertura. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "1c85b77c3c319524f70f2bc150dd2733"
  },
  {
    "question_id": 9076,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9076,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "845a7878f93f94e4fb7145950b95d8c3",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Doscientos centímetros en la franja social IVAP. C ubica200cm dentro de120–360. A/B/D son otras franjas. El punto no cae en fronteras solapadas y la explicación dice clasificación, no obligación; no se fija distancia real de atención. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "7f6f3980f45b14e4d319010f0bce7b7f"
  },
  {
    "question_id": 9077,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9077,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "6b0e49be74e64baf4bdb8fdce254b973",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Indagar mediante preguntas y confirmar por síntesis. B distingue las dos estrategias. A las invierte, C confunde comprensión e identidad y D las clasifica como respuesta final. La fuente limita preguntas a necesidad, sin recopilación indiscriminada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "af8e7279204ada3290d2c2cf92f9217e"
  },
  {
    "question_id": 9078,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9078,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "a6ae263e867cb1b482a552b3338966eb",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Cierre presencial con próximos pasos. A resume realizado, pendiente y continuación. B solo da horario, C presume desestimación y D exige reinicio sin guía. El cierre comunicativo se separa de la terminación del procedimiento. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "91eddb942bbbe89901f04343585649d4"
  },
  {
    "question_id": 9079,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9079,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "d114a638fad6d4ba4beeb86078a0c7a6",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Transferencia atendida con datos pertinentes. D explica/acuerda espera, comprueba destino y comunica solo lo pertinente a unidad autorizada. A fuerza repetición, B divulga íntegramente a cualquiera y C transfiere sin comprobar. Se libera la secuencia de calidad documentada, sin afirmar un protocolo interno específico ni su mecanismo técnico. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "e08992ef4b163969862f699ff637ab70"
  },
  {
    "question_id": 9080,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9080,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "de8c0a48a3fe3aecff416688e25259fd",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Vocalizar y moderar velocidad telefónica. D sigue la pauta IVAP de hablar más despacio que presencialmente. A acelera, B impide adaptación y C confunde volumen con claridad. No se impone velocidad universal ni se infiere intención del ritmo. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "95d373bcc142ebd999a7d5637ed26f05"
  },
  {
    "question_id": 9081,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9081,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "82dea5c731027bd83ea4b9f88e9f365f",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Escucha centrada en persona y mensaje. C centra atención en lo comunicado. A/D la trasladan a reloj/cola y B anticipa respuesta sin escuchar. No se prescribe un protocolo específico ni se mide psicológicamente al interlocutor. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "3f357e19f1b442340d5e2484e92489fd"
  },
  {
    "question_id": 9082,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9082,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "b133dbea5fa37208b421ef396c82b68f",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Pausa y silencio como distinción temporal del manual. C reproduce0–1segundo frente a más de1. A invierte, B confunde espera telefónica y D niega la referencia. La explicación niega universalidad; NV26-03 se mantiene como límite operativo de la liberación. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "6f9a7a9cb7c30d8e20115486829c6d24"
  },
  {
    "question_id": 9083,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9083,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "ba5d267e73a3195ddbbc3d441d806e8f",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Comunicar ausencia de forma neutra. A informa no disponibilidad y ofrece ayuda/aviso sin motivo privado. B divulga diagnóstico, C contacto personal y D abandona la atención. No se confirma un retorno ni se exige un sistema de mensajes concreto. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "c240e97de9e715ca75de36ec2c0451d4"
  },
  {
    "question_id": 9084,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9084,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "aa55ef97b523d6d9d5ec225622fa2695",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Timbre distinguible sin autenticación jurídica por sí solo. A identifica timbre y rechaza que reconocer una voz baste como medio de identidad. B confunde volumen/representación, C distancia/interés y D ritmo/firma. No se prescribe qué sistema de autenticación existe ni se valora una prueba biométrica regulada. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "699066fc3e31dcb7e99ce2d5103c77d3"
  },
  {
    "question_id": 9086,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9086,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "79d62aed8f66fc9c4aca33f787620ac6",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Ritmo orientativo de cien a ciento cincuenta palabras. B reproduce el intervalo IVAP; A/C/D cambian cifras. Tanto el enunciado como la explicación dicen orientativo y adaptado al interlocutor. No se presenta como estándar universal, diagnóstico o umbral legal. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "340d3468ebb328e6d18ccc9a19ec6284"
  },
  {
    "question_id": 9087,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9087,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "215cb088e67490efb72acf1428d64f56",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Excluir salud innecesaria de un aviso. B conserva solo datos y resumen pertinentes. A/C transcriben información innecesaria y D solicita credenciales. La falta de necesidad está explícita en enunciado; no se establece un protocolo interno de conservación o autenticación. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "b272eea4340c7484594adfb0dc22659c"
  },
  {
    "question_id": 9088,
    "topic_number": 26,
    "training_release_v1": {
      "decision": "release_legacy_context_only",
      "question_id": 9088,
      "source_version_id": "b0f18cb8-2581-4147-925e-167df2852b2b",
      "map_version": "GOLD-MAP-0.5.0",
      "question_content_md5": "a1e59eb57463650a699219ced2caf3e0",
      "legacy_normative_reservations": "NV26-01/02/03/04; cifras IVAP orientativas; no inferencia de intención",
      "rationale": "GOLD-TRAINING-LEGACY-CONTEXT-T24-T26-20261205; Gestionar directamente explicando solución y pasos. B reflexiona, personaliza, explica y comprueba comprensión. A usa plantilla sin escuchar, C omite pasos y D deriva siempre. Se aplica una pauta IVAP a una unidad que puede gestionar; no se concede competencia fuera del supuesto. Solo excepción a la nota legacy exacta para prueba GOLD; corte no acreditado y otras reservas se conservan.",
      "reviewed_at": "2026-12-05T11:18:06Z"
    },
    "audit_metadata_md5_before": "4ed920b7e15689c589bb16abb96925d1"
  }
]
$release_data$::jsonb;
  changed integer;
BEGIN
  IF jsonb_array_length(releases)<>94
    OR (SELECT count(DISTINCT value->>'question_id') FROM jsonb_array_elements(releases))<>94
    OR (SELECT count(*) FROM jsonb_array_elements(releases) WHERE value->>'topic_number'='24')<>10
    OR (SELECT count(*) FROM jsonb_array_elements(releases) WHERE value->>'topic_number'='25')<>34
    OR (SELECT count(*) FROM jsonb_array_elements(releases) WHERE value->>'topic_number'='26')<>50 THEN
    RAISE EXCEPTION 'Unexpected reviewed GOLD release manifest';
  END IF;

  UPDATE public.preguntas p
  SET audit_metadata=jsonb_set(
    p.audit_metadata,
    '{gold_families_v1,training_release_v1}',
    e.training_release_v1,
    true
  )
  FROM jsonb_to_recordset(releases) AS e(
    question_id bigint, topic_number integer,
    training_release_v1 jsonb, audit_metadata_md5_before text
  )
  WHERE p.id=e.question_id
    AND p.curriculum_key='gv_adm_c1_2026'
    AND p.opposition_id='d6414eb0-9de5-4180-a01f-ad2ce932166f'::uuid
    AND p.audit_status='approved'
    AND p.private_owner_user_id IS NULL
    AND p.question_origin IN ('own','academy','official')
    AND nullif(btrim(p.respuesta_correcta),'') IS NOT NULL
    -- This hash was captured after GOLD preparation, immediately before this
    -- activation. Do not compare against the pre-GOLD editorial snapshot.
    AND md5(p.audit_metadata::text)=e.audit_metadata_md5_before
    AND NOT (p.audit_metadata->'gold_families_v1' ? 'training_release_v1')
    AND md5((to_jsonb(p)-'audit_metadata'-'updated_at')::text)
      =e.training_release_v1->>'question_content_md5'
    AND p.audit_metadata->'normative_reservations'
      =e.training_release_v1->'legacy_normative_reservations'
    AND p.audit_metadata->'gold_families_v1'->>'source_version_id'
      =e.training_release_v1->>'source_version_id'
    AND p.audit_metadata->'gold_families_v1'->>'map_version'
      =e.training_release_v1->>'map_version'
    AND e.training_release_v1->>'question_id'=p.id::text
    AND e.training_release_v1->>'decision'='release_legacy_context_only'
    AND NOT (p.audit_metadata->'gold_families_v1' ?| ARRAY[
      'normative_reservation','documentary_reservation'
    ])
    AND NOT (p.audit_metadata ?| ARRAY[
      'regulatory_reserve','reserve','assessment','assessment_reserved','usage_kind'
    ])
    AND NOT EXISTS (
      SELECT 1 FROM public.practical_case_questions c WHERE c.question_id=p.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM oposik_editorial.master_question_intake m
      WHERE m.topic_code LIKE 'GV-ADM-C1-2026-%'
        AND (m.usage_kind IN ('assessment','reserve') OR m.selection_decision ILIKE 'RESERVA%')
        AND (
          m.live_question_id=p.id
          OR (nullif(btrim(m.origin_item_key),'') IS NOT NULL AND m.origin_item_key=p.origin_item_key)
          OR (
            nullif(btrim(m.question_text),'') IS NOT NULL
            AND lower(regexp_replace(btrim(m.question_text),'[[:space:]]+',' ','g'))
              =lower(regexp_replace(btrim(p.pregunta),'[[:space:]]+',' ','g'))
          )
        )
    )
    AND EXISTS (
      SELECT 1
      FROM public.study_topics t
      JOIN public.study_documents d ON d.topic_id=t.id AND d.kind='manual'
      JOIN public.study_document_versions v ON v.document_id=d.id AND v.status='published'
      WHERE t.id=p.study_topic_id AND t.topic_number=e.topic_number
        AND t.curriculum_key=p.curriculum_key AND t.opposition_id=p.opposition_id
        AND t.status='published'
        AND v.id::text=e.training_release_v1->>'source_version_id'
        AND (SELECT count(*) FROM public.study_document_versions v2
             WHERE v2.document_id=d.id AND v2.status='published')=1
        AND private.gold_manual_anchor_exists_v1(
          v.body_md,p.audit_metadata->'gold_families_v1'->>'rule_id'
        )
    );
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed<>94 THEN
    RAISE EXCEPTION 'GOLD release guards failed: expected 94 unchanged reviewed rows, got %',changed;
  END IF;

  -- Prove that the new object is the only metadata change and that even
  -- triggers did not alter any reviewed question content.
  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(releases) AS e(
      question_id bigint, topic_number integer,
      training_release_v1 jsonb, audit_metadata_md5_before text
    )
    JOIN public.preguntas p ON p.id=e.question_id
    WHERE p.audit_metadata->'gold_families_v1'->'training_release_v1'
        IS DISTINCT FROM e.training_release_v1
      OR md5(jsonb_set(
        p.audit_metadata,'{gold_families_v1}',
        (p.audit_metadata->'gold_families_v1')-'training_release_v1',false
      )::text) IS DISTINCT FROM e.audit_metadata_md5_before
      OR md5((to_jsonb(p)-'audit_metadata'-'updated_at')::text)
        IS DISTINCT FROM e.training_release_v1->>'question_content_md5'
  ) THEN
    RAISE EXCEPTION 'GOLD review changed data outside its new release object';
  END IF;
END
$migration$;
