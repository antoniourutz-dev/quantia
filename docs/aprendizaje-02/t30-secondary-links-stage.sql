-- APRENDIZAJE-02.5A | Controlled transcription of existing complete secondary links.
-- Adds only a separate staged field; never changes original answers or primary objective_ids.
-- Run only against the reviewed T30 snapshot. All 102 hashes must match.
WITH expected(id,h) AS (VALUES (7578,'42cdb35563ce45b1aa65a075aa8ccf66'),
(7579,'6396c632ba614dda2e71504645ac9ddf'),
(7580,'b1ef04859e78f7ebf192202cba699a5f'),
(7581,'58eac613a48d276fc01540c16470dda6'),
(7582,'9dee057ea2abbfd32adc911cd7190fbf'),
(7583,'8dc26cf6d1a09aaeae07e97800ef233e'),
(7584,'eb22571584e1ded21a04c6ede6fad6f0'),
(7585,'a2b1bd5cb660fd5da541b637611e6200'),
(7586,'822eeccf2d483c80ef62857bcf22ef8d'),
(7587,'74824de9d773ac686aa9bd5ec1d46a25'),
(7588,'a55cfc0c0e38b108186dca52f02746d6'),
(7589,'429f0cda6d6e1db4153f10816bb49f3d'),
(7590,'133887640a64454bef96cb62778941e3'),
(7591,'50fafe88582dac945ff9bcc79b20f2a8'),
(7592,'50537fce2c4ba0b61fa88f48f5fdfa34'),
(7593,'c113b5121b37d4541106753b059b86d3'),
(7594,'771c7a6a39d6fb6635c79b1663176c97'),
(7595,'431c5dd399a985de89852c657684af2e'),
(7596,'23a732fb8b7c93bbf3380a13f4c7b765'),
(7597,'2f57605ae91612d3f0e2d27ad63c3afc'),
(7599,'8cd87fc7b7c53638bbcb62f595052e55'),
(7600,'fff2a4088a617ac508ec6b8bf78efc49'),
(7601,'bfebbdd4cc2145156cd774490aaf43a0'),
(7602,'aaf7eea3a6e73870b634a232df9f1222'),
(7603,'fc945817d5d6f8d0d80ed47671a1fce3'),
(7604,'595af5a83994d318ce5f9e278c8d0467'),
(7605,'80c3298346f50001283b2dfb61273978'),
(7606,'1cd336d02675e2ec27f91a88cd2ec2d4'),
(7607,'44b8c93226d45d5b35c65678d4572401'),
(7608,'715a2b892f56fbc1c8d5d0452747249f'),
(7610,'0fedc9b25108dcba9ddbb0922703f820'),
(7611,'17d2b32b7e7c2b10a17c7946761c6045'),
(7612,'08c9a93b779c38bac8de1c6599f3a23d'),
(7613,'6b56d86b8b493d11c62d0cce3a64c3fa'),
(7614,'350f982878be907c97be4a228813b18a'),
(7615,'4860acc57525de0aade9e0907c5f0b44'),
(7616,'5f947636bda00b9e889b1d3869148ab1'),
(7617,'55af6097b56bf8dc47119b3abd27499b'),
(7618,'b51e18baa80142ae7ae0a33fe7afd738'),
(7620,'8b79d92494db134fec08f7db025efef5'),
(7621,'92a7789087fd131051247dac13885374'),
(7622,'e3b65f7cf1ae760f22a94529e3935d85'),
(7623,'f75f12d75e01dc2d44214543b99fdd9c'),
(7624,'3911b9600bc28f39fe69224c75da7f0d'),
(7625,'1cd6e8d5421568808632fb2e022aed32'),
(7626,'bca82e91887dc89824df93cef31ec75c'),
(7627,'8020dcc77fd761246f62a7922ef2ee67'),
(7628,'cae390430b3fc58d06a3a352d7c452e7'),
(7629,'eb8f4e05ad1717178b9ede0c4ab29a52'),
(7630,'aa44881e8ac4d026bf4a02e33b242f4a'),
(7631,'eab0ab71fa53a6f9c31cb0c81dc9103e'),
(7632,'27d40fdbdba4dfc254e2e15792d213b8'),
(7633,'bbd7cbf57ade3fe736861927375cc6d0'),
(7634,'f7bc47024ca751054e7a3e3c73303459'),
(7635,'9a0be808a8d6612a9016b3c727022c28'),
(7636,'b30cd8c408c21baf70d6b13a6f2c207e'),
(7637,'4ad4e4c3e1278d46873fa94db907ab7d'),
(7639,'05b709e84d79718393502eb2925afccd'),
(7640,'75bd598e915bf101a876698380534c84'),
(7641,'34929e23773b5e68fffdb863153f0eea'),
(7642,'09a28e856185ef04fc75609e1200bda0'),
(7643,'91bdf0745bc100d1a0fe1cb7614e0407'),
(7644,'3144fd1fed31de6c6602902b25a58a33'),
(7645,'d5e25aa4a3c100720e8e6c9f5f1631d0'),
(7646,'073aaf53ac846e40139ec3971fe7ebea'),
(7647,'6e47ab822a4074ec139e1940b0591027'),
(7994,'6fd209f19cd225230593e4103cc406cb'),
(7995,'9988c83711a67872bf42b7a4c9fc790b'),
(7996,'1eb3f0062720f134f246a049f9288b45'),
(8065,'9640f23cc959859543f1db06c7a7a5f8'),
(8068,'4e8f8d82263adad828516a22c312b862'),
(8069,'0fba6ca90387d0173d7cf2d89669f9f0'),
(8070,'742d206e3fa1a1e52ee8cab3b8e773d4'),
(8082,'e98c522893f6adf496a575b52c5f7e94'),
(9251,'e145c28298af45793fd07e412a13c307'),
(9252,'37d765b38f30db11b19550ed25a144f8'),
(9253,'bf6f1e7eb6630d43e7c717169b6e7f31'),
(9254,'16239547bf849b42f188df69064abec4'),
(9255,'f6a470c0666e0fa4547ced296c0154c0'),
(9256,'43f68faa6466bade486e5205f6159e04'),
(9257,'0ab3819e821bda99509e2a9f6d8319f3'),
(9258,'26e3a0c7bd03340a07c97ae71c2e9e65'),
(9259,'e6396ef157fe737d5bc0e67bbd7d99da'),
(9260,'eb442268d43ec7a635675aecc661d9f2'),
(9261,'97f2230866fd05db1e7849b57e2f3579'),
(9262,'220fd5aebc29c8c6710bf57a880fca3e'),
(9263,'2746085cf17156cc6773cc344621b2f0'),
(9264,'20c8aebd00b8e2fd62734f92e8d966c6'),
(9265,'b68a2e64f1e42dfd607b661525b330c2'),
(9266,'c5fd15dfa752385ff13fd6f672e5ec31'),
(9267,'fda70410b53c108da56be55920d000d1'),
(9268,'c300073e996257b16c572cbb8dbdb9ab'),
(9269,'ba454ad2bb4985a7c50bdf5de652721c'),
(9270,'d94674dc8e6b83a271fc1c22f3b627b4'),
(9271,'5c7ec4bcc4dc379315d083e169383e78'),
(9272,'cea6680f860d852bd338f13373afbeca'),
(9273,'0d647a0988be411695ba8e56437a6bfb'),
(9274,'127787b3d6bda10b24b6ad7dd2bc0ea3'),
(9275,'b49a9c06531d4604d2e3f08aa7723fe2'),
(9276,'bc9431785464d8ffc0ee7c16c56ce7d0'),
(9277,'068062f53815a956ccefd614011e5ddd'),
(9278,'ea2959bdbff79eb73585b0532ec28452')
), proposed(id,h,link) AS (VALUES (7604,'595af5a83994d318ce5f9e278c8d0467','{"objective_id":"T30-E02-R009-K01","rule_id":"T30-E02-R009","source_version_id":"a40a92bf-59e0-4411-98ee-63b2c3d27715","source_line_start":107,"source_line_end":109,"map_version":"GOLD-MAP-0.5.0","kind":"secondary_full","context":"theory","review_status":"staged_editorial_transcription","activation_status":"staged","count_as_primary":false,"release":"APRENDIZAJE-02.5A-0.1.0","reason":"B exige órgano competente; C introduce explícitamente incompetencia. El metadato previo reconoce objetivo completo secundario; no se atribuyen requisitos y procedimiento por aparecer sin contraste."}'::jsonb),
(9253,'bf6f1e7eb6630d43e7c717169b6e7f31','{"objective_id":"T30-E04-R017-K01","rule_id":"T30-E04-R017","source_version_id":"a40a92bf-59e0-4411-98ee-63b2c3d27715","source_line_start":175,"source_line_end":175,"map_version":"GOLD-MAP-0.5.0","kind":"secondary_full","context":"theory","review_status":"staged_editorial_transcription","activation_status":"staged","count_as_primary":false,"release":"APRENDIZAJE-02.5A-0.1.0","reason":"C exige motivación sucinta con hechos y fundamentos. El metadato previo reconoce objetivo completo secundario; conservar R014 como regla primaria."}'::jsonb),
(7995,'9988c83711a67872bf42b7a4c9fc790b','{"objective_id":"T30-E06-R035-K02","rule_id":"T30-E06-R035","source_version_id":"a40a92bf-59e0-4411-98ee-63b2c3d27715","source_line_start":367,"source_line_end":367,"map_version":"GOLD-MAP-0.5.0","kind":"secondary_full","context":"case_only","review_status":"staged_editorial_transcription","activation_status":"staged","count_as_primary":false,"release":"APRENDIZAJE-02.5A-0.1.0","reason":"D afirma que falta de aviso no invalida el acceso real; metadato previo reconoce objetivo completo secundario. Conservar caso completo y no usar en pool teórico."}'::jsonb)
), actual AS (
  SELECT p.id,md5(jsonb_build_object('stem',pregunta,'options',jsonb_build_array(opcion_a,opcion_b,opcion_c,opcion_d),'key',respuesta_correcta,'reference',ley_referencia,'explanation',coalesce(explicacion_editorial,explicacion),'metadata',audit_metadata->'gold_families_v1')::text) AS h
  FROM public.preguntas p WHERE p.curriculum_key='gv_adm_c1_2026' AND p.study_topic_id='983acc43-539a-47b6-8187-05d5808e4607' AND p.audit_status='approved' AND p.private_owner_user_id IS NULL
), checked AS (
  SELECT x.* FROM proposed x JOIN actual a USING(id,h)
  JOIN public.preguntas p ON p.id=x.id
  JOIN private.gold_knowledge_objectives o ON o.objective_id=x.link->>'objective_id' AND o.map_version=x.link->>'map_version'
  JOIN private.gold_knowledge_map m ON (m.map_version,m.opposition_id,m.rule_id)=(o.map_version,o.opposition_id,o.rule_id)
  JOIN public.study_document_versions v ON v.id=m.source_version_id AND v.status='published' AND v.body_sha256=m.source_sha256
  WHERE m.topic_id=p.study_topic_id AND m.source_version_id::text=x.link->>'source_version_id'
  AND m.rule_id=x.link->>'rule_id' AND (x.link->>'source_line_start')::int>=m.source_line_start AND (x.link->>'source_line_end')::int<=m.source_line_end
  AND v.body_sha256='b0f96ff29ccf73988cb44dff7bac74e3689d681c53569d9772a7ebe6f6757b34'
  AND p.audit_metadata->'gold_families_v1'->>'activation_status'='staged'
  AND p.audit_metadata->'gold_families_v1'->>'link_status'='direct'
  AND p.audit_metadata->'gold_families_v1'->>'objective_link_note' LIKE '%Objetivo secundario '||(x.link->>'objective_id')||' evaluado íntegramente:%'
  AND NOT (p.audit_metadata->'gold_families_v1' ? 'objective_secondary_full_links')
  AND ((x.link->>'context'='case_only' AND p.audit_metadata->'gold_families_v1'->>'theoretical_pool_eligible'='false')
    OR (x.link->>'context'='theory' AND jsonb_typeof(p.audit_metadata->'gold_families_v1'->'case_memberships') IS DISTINCT FROM 'array'))
), gate AS (
  SELECT (SELECT count(*) FROM actual)=102 AND
    (SELECT count(*) FROM expected JOIN actual USING(id,h))=102 AND
    (SELECT count(*) FROM checked)=3 AND
    (SELECT count(DISTINCT id) FROM checked)=3 AS ok
), updated AS (
 UPDATE public.preguntas p SET audit_metadata=jsonb_set(p.audit_metadata,'{gold_families_v1,objective_secondary_full_links}',jsonb_build_array(x.link),true)
 FROM checked x CROSS JOIN gate g
 WHERE g.ok AND p.id=x.id AND md5(jsonb_build_object('stem',pregunta,'options',jsonb_build_array(opcion_a,opcion_b,opcion_c,opcion_d),'key',respuesta_correcta,'reference',ley_referencia,'explanation',coalesce(explicacion_editorial,explicacion),'metadata',audit_metadata->'gold_families_v1')::text)=x.h
 RETURNING p.id
)
SELECT (SELECT ok FROM gate) AS gate_ok, (SELECT count(*) FROM updated) AS changed, (SELECT jsonb_agg(id ORDER BY id) FROM updated) AS ids;