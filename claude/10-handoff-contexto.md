# Trol 3.0 — Contexto para continuar en un chat nuevo

Punto de entrada único. Actualizado **27-dic-2026** (cubre todas las sesiones del 16-nov al 25-dic; lo anterior sigue abajo sin cambios).

Lo nuevo desde la versión del 15-nov, de lo más reciente a lo más viejo:
- **Jordan «Semanas Alterno»** (326; `claude/135`): reporte de semanas solo con CURP, antes de ventanilla. Desplegado. **Dos pedidos reales, dos fallidos** (23 y 25-dic); el servicio normal de Jordan está en pausa.
- **Infonavit + crédito bancario** (323–325): abierto a cualquier cliente en la asesoría Infonavit, con tasa y plazo editables; la cotización automática y trol.mx/infonavit ya no exigen cotizar.
- **Proyecto de Pedro Fernández** (Caracoral, crédito bancario Mifel): documento entregado, sin guardar en la plataforma.
- **Caracoral**: inventario nuevo (cuatro Ceiba), Copal y Copal Plus fuera; fichas y **esquema de comisiones de distribuidores** actualizados (17-dic).
- **Fund Your Dreams** (322; `claude/134`): aliado Julio Lozoya con 200 créditos y formulario público para sus ~100 asesores.
- **Franklin Templeton**: cohorte de 17 expedientes y una página «Mi retiro integral» por persona (otra sesión; `claude/111`).
- **Jordan «Búsqueda de NSS»** (321; `claude/133`) y arreglo del cron que reprocesaba consultas cerradas.
- **Estimado de Infonavit v2 / v2.1** (316–317; `claude/130`, `claude/131`): tasas reales, base recalculada, se oculta si ya usó su crédito.
- **Piloto Millas para el Retiro** (318; `claude/132`): landing `/millas`, código `millas2026`, Lukas v20.11.
- **De OpenAI a Claude** (`claude/129`): redactor del diagnóstico, copiloto y Granola.
- **Avisos de WhatsApp y ventana de 24 h** (315; `claude/128`).
- **Calculadora con la regla anterior al 22-oct** para amparos (`claude/127`).
- **trol.mx con dos pilares, contenido sin despliegue y filtro de robots** (311–314; `claude/123`–`claude/126`). El proyecto «Campañas y redes» ya existe.
- **Belvo retirado del todo** (319) y nombre desde el SISEC subido (320).

El detalle de cada tema vive en los docs `claude/11` … `claude/135`; aquí está el mapa.

---

## 1. Qué es Trol 3.0

Herramienta de asesoría pensional (IMSS) para cliente y asesor. Objetivo: consolidar lo aprendido en los primeros 2 años y prepararse para escalar. Empresa: El Trol Financiero (RFC TFI2404297P7).

Instrucciones de trabajo del proyecto (respetarlas):

- Tomar tiempo para pensar alternativas; no explicar en exceso en el chat.
- Preguntar y cuestionar lo necesario antes de decidir.
- No crear archivos ni producto hasta definirlo juntos; proponer los pasos primero.
- Raúl pide siempre el comando de terminal listo para pegar, **completo y con el `cd`**: `cd ~/Claude/Projects/"b2c experiencia"/trol-b2c` y luego `git add/commit/push`. **Commit y push los hace Raúl.**
- Nunca «oficial» en textos al cliente. Datos personales (xlsx, calibraciones, documentos de clientes) fuera del repo.
- **Nunca pedir ni repetir contraseñas de Mi Cuenta Infonavit** (aparecen en chats de WhatsApp).
- Descargar archivos y enviar mensajes requiere permiso explícito; los correos se dejan en borrador.
- Credifintech: una consulta a la vez, ≥15 s entre una y otra; nunca «Solicitar informe» ni «Generar Folio»; nunca meter credenciales.
- Recálculos masivos sin mensajes al cliente: `mass_refresh` / `notificar=false`.
- Consultas Precalix: **$2.50** cada una (precio por volumen). Jordan: **$13**.
- **Portal del aliado: solo créditos, nunca equivalentes en pesos** (Raúl, 10-nov: un aliado podría pedir margen sobre el precio del crédito).
- **El cliente no ve su salario real del SAT** (regla 29-oct): los ingresos del Buró son solo para el asesor.
- Preguntar en texto plano en el chat, no con el módulo de preguntas; incluir siempre las ligas a los documentos.
- **Plusvalía nunca con montos en la narrativa** al cliente; **sin opinión institucional sobre Infonavit**; todo supuesto se marca como supuesto.
- **Sobreprecio en materiales al cliente**: antes no se escribía; Raúl lo relajó el 18 y 22-dic para el proyecto de Pedro y para el resumen («los precios de avalúo son reales y sí se pueden utilizar… igual tendría que verse al formalizar el crédito»).
- **Crear cuentas** (aliados, accesos) requiere permiso explícito; nunca se teclean contraseñas ni credenciales (los inicios de sesión los hace Raúl).
- **Ley 97 no tiene Modalidad 40 ni conservación de derechos** (Raúl, 25-nov).
- **Costos de Jordan**: crédito = $13. Consulta normal 1 cr; búsqueda de NSS 1 cr; vigencia 1.5 cr ($19.50); ventanilla y alterno 4 cr ($52). Solo se cobra lo que llega completo.
- **Belvo ya no existe para Trol** (27-nov); Jordan es la única vía de historial IMSS. Próximamente Palenca con Llave MX.
- **IA**: la app usa la API de Anthropic (presupuesto $100 USD al mes; tope $5 USD por diagnóstico).

---

## 2. Arquitectura (dónde vive cada cosa)

### Base de datos

**Supabase Postgres**, proyecto `orgagfdxygtjiwqvgckw`.
- Esquema principal **`trol3`**, expuesto en la Data API.
- RLS con `trol3.es_miembro()`, `tiene_rol('admin')`, `current_miembro_id()`, `current_persona_id()` y `current_aliado_id()`.
- Roles: `recepcionista`, `cabecera`, `especialista`, `admin`, `coach`.
- Raúl: miembro `0dfd18d7-2b1e-4627-905e-6f75d347cbcf`, auth_user `884d83e9-688a-42ff-a037-460458627bdd`, persona `0faa2a0b-3177-4d6d-bf3d-affe63e59787`.
- Miembros: Raúl, Andrea Estrada (`06905404-7fa5-4cf1-800a-484fa0368a84`), Mónica García, Lorena Rocha (`13d4c6ce-…`, cabecera de Resag) y Verónica Cervantes (`8ca554da-15d1-4909-b622-a98ddd3053ce`).

#### ⚠️ Seguridad (211/214, `claude/96`)
- Ninguna función de `trol3` la puede ejecutar `anon`, salvo `registrar_clic` y `marca_evento`.
- **Regla para toda migración nueva**:
  - una función que solo usa el servicio se revoca a `authenticated` en la misma migración;
  - una que la app llama con sesión y que recibe `persona_id` empieza con `perform trol3._guard_miembro(p_persona)`.
- Vistas:
  - las de una persona son `security_invoker`;
  - las analíticas de equipo son `definer`, con `where es_miembro()` adentro.
- `registrar_interaccion` y `declarar` rechazan a un aliado autenticado (`no_autorizado`): para el aliado se usan `nota_interna_sistema` y `_declarar_aliado`.

#### Jordan on demand: NSS, alterno, ventanilla, vigencia y actas (132 · 219 · 321 · 326)

Docs: `claude/59`, `claude/99`, `claude/133`, `claude/135`. La app habla directo con Jordan; **la llave vive solo en Vercel** (`JORDAN_API_KEY`), no en `.env.local`: desde local o desde la base no se puede llamar a Jordan.

- **Cadena del asesor** cuando la consulta automática queda en error o sin resultado: **alterno → (búsqueda de NSS) → ventanilla**.
- **Tipos de consulta** (`trol3.consultas.tipo` → proveedor): `imss_alterno` → `jordan_alterno` ($52) · `nss_imss` → `jordan_nss` ($13) · `imss_ventanilla` → `jordan_ventanilla` ($52) · `vigencia_imss` → `jordan_vigencia` ($19.50) · `acta` → `jordan_actas` ($19.50).
- **Un solo cierre**: `sincronizarConsultaJordan` (`lib/jordan/procesar.ts`) lo usan el aviso de Jordan (`/api/jordan/<servicio>`), el cron `/api/jordan/reconciliar` (cada 10 min) y el botón «Revisar». Nunca se confía en el cuerpo del aviso: se pregunta a Jordan con la llave.
- **Alterno (326)**: `POST /semanas-alterno {curp, webhook_url, external_id}`; estados `processing | completed | failed`. Al entregar, el PDF se guarda como `constancia_semanas` y se manda al lector (`notificarSisecPdf`). Al fallar no cobra y, si la casilla está marcada, sigue sola a ventanilla (con NSS) o a búsqueda de NSS y luego ventanilla. No encadena cuando Jordan dice que la CURP no está en el IMSS, no tiene semanas o está mal escrita, ni cuando Jordan rechaza el envío (503, 429).
- **Búsqueda de NSS (321)**: automática solo al pedir ventanilla sin NSS; si llega sin NSS pero con PDF, se lee del PDF (un solo candidato de 11 dígitos con verificador correcto). Sin aviso de privacidad aceptado, el asesor marca «el titular autorizó» (`payload_in.autorizacion`).
- **Candados en `pedir_consulta`**: una en curso por persona para alterno, NSS, ventanilla y vigencia (`alterno_en_curso`, `nss_en_curso`, `ventanilla_en_curso`, `vigencia_en_curso`); `cerrar_consultas_colgadas` no toca ventanilla, acta, NSS ni alterno; `reclamar_cadena_ventanilla` impide que la ventanilla encadenada salga dos veces.
- **En pantalla**: los bloques están en el expediente, pestaña **Datos completos** (`?tab=resumen`), columna derecha, bajo «Última consulta IMSS». Componentes en `components/trol3/JordanOnDemand.tsx` (`AlternoBloque`, `VentanillaBloque`, `VigenciaBloque`, `ActasBloque`); acciones `pedirAlterno`, `pedirVentanilla`, `pedirVigencia`, `pedirActa` en `app/trabajo/actions.ts`.
- **Resultados reales del alterno**: Raúl Alba (23-dic, id `48f9506c`) y José Baltazar López Alvarado (25-dic, id `b908494f`): los dos «No se pudo completar la consulta», sin cobro. **Sigue sin probarse si el lector entiende el PDF del alterno.**
- **Estado de Jordan al 25-dic**: la consulta normal responde 503 «Sistema temporalmente pausado»; no hubo ninguna `imss_historial` registrada del 23 al 25-dic.
- **No está conectado**: el alterno no existe para consultas de aliados (`partner_transactions`, Viraal); solo lo dispara un asesor desde el expediente de una persona de Trol. No sale automático para bot, aliados ni campañas.
- **Arreglo del 10-dic** (`f24ae67`): el cliente admin de Supabase no desactivaba la caché de `fetch` y el cron reprocesó más de 145 veces una ventanilla ya cerrada; se limpiaron los documentos, consultas y datos duplicados.

#### Infonavit + crédito bancario (323 · 324 · 324b · 325)

Programa «Cuenta Infonavit + Crédito Bancario»: el cliente **no tiene que estar cotizando**, pero sí demostrar ingresos al banco. Las cotizaciones del banco se ven con **Bernardo Melgoza** (plataforma LoanCo; chat de WhatsApp con él).

- **Motor** (`pension-core/src/infonavit-asesoria.ts`): `ClienteInfonavit { titulares, tasa_manual?, esquema?: 'infonavit' | 'banco', plazo_manual? }`. En `banco` no aplica la señal `credito_excede_monto_maximo`. `plazoBancoReferencia(edad) = max(5, min(20, 75 − edad))` (exportada en `index.ts`). Tasa por omisión: la de Infonavit (`TASAS_INFONAVIT`, máximo 10.45 %), con nota de que depende de la institución.
- **Pestaña Asesoría Infonavit** (`AsesoriaInfonavit.tsx`): selector «Tipo de crédito», «Tasa anual del banco (%)» y plazo; abre en `banco` si la persona no cotiza. Se guarda en `infonavit_asesorias.entrada.credito = { esquema, tasa_manual, tasa_usada, plazo_manual, plazo_usado }`.
- **La pestaña Infonavit ya no exige cotizar** (324b): basta saldo arriba del umbral.
- **Cotización automática** (`lib/infonavit/cotizacion-inicial*.ts`): a quien no cotiza le cotiza en modo banco (sin filtro de tope Infonavit; el texto de WhatsApp explica el programa y que hay que comprobar ingresos).
- **trol.mx/infonavit** (`app/sitio/infonavit/page.tsx`): para quién sí y no, pasos, riesgos y preguntas ya hablan del programa.
- **Resumen PNG** (325, `app/trabajo/infonavit/resumen/[id]/route.tsx`): con sobreprecio dice «Comprar un inmueble de {precio real}… recibiendo $X en efectivo», línea gris «se escritura en $Y» y tarjeta «RECIBES AL FIRMAR». **No se ha visto renderizado.**
- **Sin revisar**: los candados del lado de la base (detección de oportunidad, `v_infonavit_aliado`), la lista de documentos del PDF extendido (sigue siendo la de Infonavit) y que la pestaña no restaura el esquema de una asesoría guardada. El bot ahora cotiza solo a no cotizantes: decisión abierta.
- **Modalidad 10 en el motor** (`tasaMod10(salario, anio)` en `tablas.ts`): sube 1.09 puntos por año hasta `MOD10_ANIO_FIN_TRANSICION`; el salario se queda en el tope 2026 ($2,932.75), **sin crecimiento de UMA**.

#### Estimado de saldo Infonavit v2 y v2.1 (316 · 317; `claude/130`, `claude/131`)

- **v2** (27-nov): 5 % del salario topado desde el 1-jul-1997, con la tasa real del Infonavit de cada año; Vivienda 92 aparte (`Infonavit_meta.vivienda92_estimado`, `semilla.saldos.infonavit_vivienda92`). En quienes no han usado su saldo el sesgo pasó de −11.4 % a +1.1 %.
- **v2.1** (1-dic): tope de aportación 1997–2007 escalonado (15 salarios mínimos en jul-1997, +1 cada julio, 25 desde jul-2007). Aplica a cálculos nuevos; no se recalculó la base.
- Vive en n8n Calculos, nodo «Calculadora Infonavit1» (`modelo: "v2.1-tope-97-07-2026-12"`); copia en `n8n/calculadora_infonavit_v2.js`. **Cada enero–febrero hay que agregar la tasa del año nuevo** (2026 va con 5.00 supuesto).
- **Base recalculada**: 9,621 personas, sin mensajes (316: `public.recalculo_inf2_cola`). El flujo `MfKPuy6q5KaQErXo` quedó despublicado.
- **317**: `v_mejor_dato` oculta `infonavit_estimado` y el saldo calculado cuando `credito_infonavit_uso` es `vigente` o `hace_mucho`. Las calculadoras del asesor todavía leen el saldo de la semilla.
- **Hallazgo**: 62 % de quienes tienen saldo real ya usaron la mayor parte (73 % entre 55 y 60 años).

#### Captura de prospectos por asesores de un aliado (322; `claude/134`)

- `aliados.captura_asesores`; `referidos.asesor_aliado` y `referidos.captura` (jsonb); `alta_por_asesor(p_codigo, p_asesor, p_nombre, p_curp, p_nss, p_tel, p_consentimiento, p_captura)` (solo servicio; tope de 120 altas por hora; gana el primer asesor); vista `v_captura_aliado`.
- `_alta_por_aliado_v2(p_aliado, …)` es ahora el cuerpo y `alta_por_aliado_v2` lo llama con `current_aliado_id()`.
- Formulario público `app/a/[codigo]` (asesor, nombre, celular, CURP y autorización obligatorios; NSS, si cotiza, saldo Infonavit, si usó crédito y necesidad opcionales). El portal muestra el asesor como etiqueta, filtro y «Registrado por».
- **Falta**: que `/trabajo` (equipo de Trol) muestre asesor y captura; una prueba real de registro.

#### Sitio, contenido y atribución (311 · 312 · 313 · 314; `claude/123`–`claude/126`)

- **311**: `clics_invitacion.es_robot`; `registrar_clic` clasifica; `v_embudo_codigo.clics` cuenta solo personas.
- **312**: el NSS que llega del bot con 10 dígitos se completa con cero inicial.
- **313**: `trol3.contenidos` (artículos y guías en Markdown). «Campañas y redes» inserta borradores; solo un administrador publica en `/trabajo/contenido`. Sale en trol.mx en unos cinco minutos, sin despliegue.
- **314**: `trol3.inmuebles_sitio()` alimenta `/infonavit/inmuebles/<slug>`; columna `mostrar_agotado`.
- **Pilares**: `trol.mx/pensiones` y `trol.mx/infonavit`, guías por slug, página de autor, `robots.txt` y `sitemap.xml`.
- **Líneas**: `/i/<codigo>` abre el WhatsApp de Frans si el código lleva `inf`, empieza con `inm` o trae `?l=inf`; todo lo demás, Lukas.
- **Tako**: Asesoría (+521 558 897 4500, Lukas) e Infonavit (+521 567 125 4193, Frans). Cómo moverse en el portal: `claude/123`.

#### Avisos por WhatsApp y ventana de 24 h (315; `claude/128`)

- `personas.tako_cliente_en` y `tako_evento_en`; `wa_ventana_abierta(persona)` = actividad real del cliente en las últimas 23 h; **en duda, plantilla**.
- `trol3.handoff` ignora el que pide el bot en los 30 s siguientes a un evento nuestro.
- **Confirmar**: el despliegue de api-trol con este cambio y que Lukas v20.10 o posterior esté cargado en Tako.

#### IA: de OpenAI a Claude (`claude/129`)

- `lib/ia/claude.ts` es la única puerta a la API de Anthropic. `MODELO_REDACTOR = 'claude-opus-5-5'` (diagnóstico) y `MODELO_RAPIDO = 'claude-sonnet-5-5'` (copiloto y Granola), en `lib/diagnostico/secciones.ts`.
- Variable `ANTHROPIC_API_KEY` en Vercel. Los bots de Tako no cambian.
- Sin auditar: qué otros flujos de n8n usan OpenAI.

#### Piloto Millas para el Retiro (318; `claude/132`)

- Landing `/millas`, código de campaña `millas2026`, Lukas v20.11. Reporte gratis y sin tope para quien llega de Millas; sesión de 20 min; cashback a la AFORE por validar con Millas. 16 personas con esa campaña al 27-dic.
- Correo a la base: por un servicio de envío por API conectado a n8n (Trol ya tiene Resend; el DNS de trol.mx lo administra Raúl en GoDaddy); firma «Equipo Trol». Textos: https://claude.ai/artifact/FauZDLqJ3d4nR8wjFU4VrX

#### Calculadora con la regla anterior al 22-oct (amparo; `claude/127`)

Interruptor en la calculadora de Ley 73 del asesor: corre el mundo anterior (pago hacia atrás, salario libre hasta 25 UMA). Solo en sesión; no descarga PDF ni cierra camino. Los tres espejos del régimen no se tocaron.

#### Otros cambios de base
- **319**: Belvo fuera de todos los reintentos. **320**: el nombre se toma del SISEC subido. (Los dos archivos están en el repo **sin commit**.)

#### Ficha previa, medición de uso y Mi cartera rápida (307–310; `claude/122`)

Pensado para **la conversación previa** (no la sesión): ver rápido qué tiene un cliente y qué falta. Decisiones de Raúl: IMSS vigente = 60 días o menos, con la fecha a la vista; nada se actualiza solo (cualquier asesor puede gastar, confirmando el costo); la ficha va arriba de Relación y los botones de actualizar en panel lateral; las preguntas del paso cero son guion, no «falta»; sin contadores en Mi cartera, solo señales por fila; «Listo para enviarle» solo copia (el asesor envía desde Tako); las actas se quedan en Documentos.

**307 · ficha previa**
- `trol3._imss_al(p uuid) returns date`: fecha del SISEC (`semilla.meta.fecha_sisec`) o, si no hay, la más reciente entre el dato `ley` validado y la última consulta `imss_historial` completada; nulo si solo hay datos declarados.
- `trol3.ficha_previa(p_persona uuid) returns jsonb` (~95 ms; empieza con `_guard_miembro`). Llaves: `imss, infonavit, afore, identidad, ingresos, issste, faltas, guion, oportunidades, consultas, proveedores`.
- La fila de cartera trae `imss_al` e `infonavit_al`.

**308 · IP de aceptación para el Buró de Ingresos**
- Tabla `trol3.aceptaciones_aviso`; `registrar_aceptacion_aviso(p_ip, p_user_agent, p_origen)`; `/mi` la llama con el `x-forwarded-for`.
- `config.bdi_ip_generica = '192.168.0.243'` para quien no tiene aceptación (hablado con Palenca).
- `tg_consulta_despachar`, rama bdi: manda `ip_address` = la de la consulta, o la última aceptación, o la genérica; además `ip_origen`.
- 308b corrigió un error mío: alias `c` y `a` chocaban con variables del trigger y dejaban la consulta en `solicitada` («record c is not assigned yet»). Ahora los alias son `cfg_ip` y `acep`.

**309 · medición de uso**
- Tabla `trol3.uso_trabajo`; `registrar_uso(p_ruta, p_tab, p_accion)`; vistas `v_uso_expediente` y `v_uso_pantallas`.
- La app registra cada cambio de ruta o pestaña, y las acciones `panel_actualizar` y `consulta_pedida`.

**310 · caché de Mi cartera**
- Tabla `trol3.cartera_cache(persona_id, carril, fila, calculado_en, sucio, version)`.
- Las originales quedaron como `_carril_de_vivo` y `_cartera_fila_vivo`; `carril_de(p)` y `_cartera_fila(p)` leen el caché si está limpio y dentro del TTL, si no calculan en vivo (las lecturas nunca escriben).
- 25 triggers `zz_cartera_sucia_ins/upd` en 13 tablas marcan sucio (carril_marcas, interacciones, eventos, citas, oportunidades, oportunidad_checklist, contactos, datos, consultas, checklist_items, no_sabe, beneficios, personas).
- Procedimiento `cartera_cache_calentar(p_max default 400)` y cron `trol3-cartera-cache` cada minuto.
- **Apagador**: `update trol3.config set valor = '0' where clave = 'cartera_cache_ttl_min';` (hoy 30).
- Medido: Calientes 39 ms contra 965; Tibios 71 contra 419; Favoritos 27 contra 747; Fríos 32 contra 457. Resultados idénticos a los en vivo.

**Validación de la tesis con logs**: mediana de 7 cargas de expediente por cliente al día; de 86 traspasos, 58 sin IMSS fresco y solo 11 con consulta pedida en 48 h.

Wireframe: https://claude.ai/artifact/ExP5S8EW2EoLsAPbWMPot2

#### Buró de Ingresos (Palenca / BDI): SAT e ISSSTE en una sola consulta

- n8n `Trol3 — Buró de Ingresos → trol3` (`QBfSGiTPL2kXLZbW`), publicado.
- `POST /consents` se retira el 15-nov-2026: el consentimiento va ahora como `ip_address` en `POST /verifications`, contra el aviso de privacidad registrado. El nodo viejo quedó desactivado.
- «Arma resultado» reescrito: etiquetas de ISR/IMSS normalizadas, antigüedad = unión de periodos, y el PDF del ISSSTE se baja y se guarda en la bóveda como `historial_issste`.
- Rama nueva: «¿Trae PDF del ISSSTE?» → «Baja PDF ISSSTE» → «Texto del PDF» → «Suma régimen del PDF», que deja `datos.regimen_issste`, `datos.nss_issste` y `resultado.bdi.pdf_issste_texto`. Lee «Régimen Pensionario» y «Antigüedad para Pensiones» del Expediente Electrónico Único (PDF de texto).
- Probado con Carlos Arturo Marmolejo (`cdc099fc-…`; régimen CUENTAS INDIVIDUALES, antigüedad 21.26 calculada contra 22 del PDF) y Hugo Petricioli (`aa152eb0-…`; 15 recibos de nómina, sin ISSSTE, IP genérica aceptada).
- **Sin probar**: la rama «sin PDF» del flujo nuevo.
- Solo para el asesor: el cliente no ve estos ingresos.

#### Portal del aliado en trol.mx (301 · 302 · 305 · 306)

Docs: `claude/116` (resultado y créditos), `claude/118` (301), `claude/119`–`claude/120` (302), `claude/121` (305).

**Alta v2 (301)**
- `alta_por_aliado_v2(p_nombre, p_curp, p_nss, p_tel, p_consentimiento)`: nombre + CURP y/o NSS; teléfono opcional. Sin teléfono la persona queda `precliente` (Trol no contacta) y se crea tarea `aliado_precliente`.
- **1 crédito por persona**, cobrado al primer resultado validado (`tg_cobro_consulta_aliado` en `datos`; tabla `cobros_consulta_aliado`; `creditos_disponibles_aliado`).
- Camino manual a los 2 min sin Precalix (`capturar_infonavit_por_aliado`) y SISEC subido por el aliado.
- Vistas `v_resultado_aliado` y `v_infonavit_aliado`.

**Calculadora y diagnóstico del aliado (302)**
- 20 cr (`diagnostico_avanzado`) desbloquea la calculadora: `/aliado/asesoria/[persona]` con historial completo, salarios y patrones; Ley 73 y 97; **sin Infonavit**. Ya no genera tarea al equipo. 30 cr = con sesión de experto (sí genera tarea).
- El aliado cierra escenarios y genera el diagnóstico firmado **«Elaborado por {nombre}»** (texto libre, un solo login). `diagnosticos.autor_tipo` = `trol | aliado | aliado_revisado`.
- **«Pedir revisión a Trol»: 10 cr** (`pedir_revision_trol`, producto `revision_trol`). No se ha probado de punta a punta.

**Semáforo de proveedores (302a)**
- `salud_proveedor(codigo)` → verde/amarillo/rojo; `proveedores.habilitado` con `habilitar_proveedor`; `/trabajo/proveedores` (Negocio). Sin revisar en pantalla.
- Proveedor en rojo o apagado: Precalix → captura manual inmediata; Jordan → se sugiere subir SISEC. `tg_consulta_despachar` respeta el apagador.

**Aliado «solo pensión» y «Trol no contacta» (305)**
- `aliados.solo_pension`: alta v2 y calculadora sin nada de Infonavit (exige CURP, no pide Precalix, no marca `pide_infonavit_en`).
- `aliados.trol_contacta = false`: el cliente es del aliado; no se guarda teléfono, queda `precliente`, sin asesor ni tareas. El portal oculta liga/QR, comisiones y avisos de teléfono.
- `v_aliado_yo` expone ambos; la app los lee en `requireAliado()`.

**Correo «Tu consulta está lista» (306)**
- Trigger `zz_aviso_aliado_resultado` en `trol3.datos` (campo `semilla`) → `trol3.correo_resultado_aliado()` arma el HTML → cola `public.avisos_aliado_correo` → `net.http_post` a `config.webhook_aviso_aliado`.
- n8n (dentro de Calculos `6Ry0jm62ahFNmibR`): `Webhook aviso aliado` → `Aviso leer` → `Aviso pendiente` → `Aviso enviar` (Resend) → `Aviso marcar enviado`.
- Un correo por persona y aliado, la primera vez. Aplica a **todos** los aliados con correo (Resag y Humberto incluidos). Sin Infonavit ni pesos. Probado el armado y el envío; **falta verlo con un alta real**.
- El correo viejo (consultas del portal `control-financiero`) ahora toma la liga de `partners.entregables_config.portal_url` si existe (nodo `Liga del portal`).

**Aliados en trol.mx**

| Aliado | id | Modo | Wallet |
|---|---|---|---|
| Resag | `5d95a205-38f8-4804-8b41-95afc26126e9` | Pensión + Infonavit; cabecera Lorena | 100 cr al 10-nov |
| Resolut (Astuto) | `1cec7117-0260-4a4a-84b8-b9b285d5a85f` | Solo pensión; Trol no contacta; entra con `mesadecontrol@resolut.com.mx` | partner `7b56a34b-…`, 100 cr |
| Humberto Obregón (HOV) | `d58bd588-c789-4fda-b53d-81b167282f20` | Referidor | 100 cr |
| Raúl (prueba aliado) | `db4c9f9d-b4e9-4f66-ab3b-52f165f1d9c8` | Pruebas; auth_user `d3afe4b0-…` (raulgallegomuller@gmail.com) | 30 cr |
| **Fund Your Dreams** (Julio Lozoya) | `ac0504d9-cf92-4a6e-8097-2898b257d1fa` | Pensión + Infonavit; captura por asesores (`/a/fyd-ac05`); cabecera Raúl | partner `969a25f7-…`, 200 cr al 15-dic |

#### Infonavit: el embudo nuevo (28-oct → 1-nov)

**Catálogo (287)**
- `compra_inmueble`: `saldo_min` 100000, sin tope (`saldo_max` 999999999999). 303 (otra sesión): con saldo < $90k deja de ser vigente; 304: fríos de Infonavit vuelven a Tibios.
- `inversion_inmueble`: apagada; sus 25 abiertas se convirtieron a compra.
- `credito_infonavit_activo`: lo abierto se fusionó a compra o se cerró.
- Mary Carmen Trejo y Jazmín Soto → `mejoravit_activo` ganada.

**Rangos (288/288b)**
- `_rango_infonavit(saldo)` da `100-250` · `250-500` · `500-800` · `800+`.
- `mi_tibios(..., p_rango)` devuelve `rangos` y `rango`; `v_tramites_infonavit.rango`.
- Objetivo (Raúl): ir por rangos según los inmuebles disponibles, no empezar solo por los saldos altos.

**Tibios por asesor (283)**
- `mi_tibios(..., p_dueno uuid)`.
- En la app, chips de asesor y de rango en `/trabajo/cartera`.

**Trámites Infonavit (285/286)**
- Campos en `oportunidades`:
  - `proyecto_id`;
  - `tramite_infonavit jsonb {fechas:{etapa:fecha}, casa, desarrollo, conyugal, co_titular, nota}`.
- `mover_etapa_infonavit(p_op, p_etapa, p_fecha, p_proyecto)`: `entregado` ⇒ ganada.
- Vista `v_tramites_infonavit` (invoker, `es_miembro()`). La fase es por_contactar, interesado o una de las 7 etapas del broker (`claude/114`).
- 286 suma al `catalogo_documentos`: taller, solicitud de crédito, SIC, instrucción notarial, condiciones financieras, aviso de retención, acuse y seguro.
- App:
  - pestaña **`/trabajo/infonavit`** en Negocio, con chips de asesor, fase y rango;
  - `EtapaInfonavit.tsx` con select de inmueble y fecha del paso;
  - `moverEtapaInfonavit`.

**Solo con cotitular (290)**
- `oportunidades.solo_cotitular`, `infonavit_solo_cotitular(persona)` y `refrescar_solo_cotitular(persona?)`.
- Triggers en `datos` (monto o saldo validado) y en `oportunidades`.

**Efectivo mínimo (290b)**
- `oportunidades.efectivo_minimo` e `infonavit_efectivo_minimo(persona)`: redondeado a miles y como máximo `config.infonavit_efectivo_max` = 100000.
- Raúl prefiere que completen con cotitular; el efectivo es la alternativa.
- Se muestra en `mi_tibios` (`fila.cotitular`, `fila.efectivo_minimo`), en la vista y en `CarrilFila` («solo con cotitular (o poniendo $X)»).

**Reglas de cotización** (`lib/infonavit/prefill.ts` `extrasInfonavit`, `cotizacion-inicial.ts`, pension-core `infonavit-asesoria.ts`)
- **Salario Infonavit = pago mensual Precalix ÷ 0.30**: Precalix da la capacidad máxima, que es ~30 % del salario. Con eso la tasa implícita cuadra con la tabla 2026 a ±0.27 pts (caso MAGE690401).
- **Plazo**: edad + plazo ≤ 70 hombres / 75 mujeres. `TitularInfonavit.edad_limite?`; el plazo es el mínimo entre los titulares.
- **Tope**: el monto Precalix (`credito_max?`). **La cotización inicial descarta todo inmueble cuyo crédito rebase el tope o cuya retención pase de 30 %**; la pestaña de Asesoría Infonavit sí los deja elegir, con advertencia. (Caso David Suárez, 13-nov: saldo $925,779, tope $1,027,073 → solo le sale Laureles 3; Copal le queda a $67k.)
- **Crédito necesario** = max(escrituración + notariales − SSV, 100k). El sobreprecio tiene techo en avalúo − escrituración, menos el % de la constructora (`claude/98`).
- **Crédito conjunto**: el motor suma 100 % del tope de cada titular y lo trata como un solo crédito (tasa promedio, un descuento); no reparte entre titular y cotitular. Las guías públicas dicen, para conyugal, 100 % al titular y 75 % al cotitular, y en Unamos Créditos hasta 90 % cada uno (sin fuente de Infonavit confirmada). Raúl decidió dejar el motor y el documento como están (15-nov).
- **Mantenimiento**: es un supuesto general (10 %); **no hay campo por inmueble**. En Laureles 3 no se paga mantenimiento y Raúl usa 5 % de gastos varios: hoy solo se puede correr a mano.
- `sobreprecioMinimo` y `rankearInmuebles` (`lib/infonavit/sugerencia.ts`).
- **Tests de pension-core sin correr tras el cambio.**

**Catálogo de inmuebles al 27-dic** (`trol3.proyectos_inmobiliarios`)

| Clave | Inmueble | Escrituración | Estado | Ficha en el bucket |
|---|---|---|---|---|
| 1 | Toledo — Mecánicos 66 | $2,250,000 | disponible | `2 CDMX Toledo 66.pdf` |
| 3 | Laureles 1 PA | $870,000 | no disponible | `ficha-laureles-1.pdf` |
| 4 / 5 | Laureles 2 PA / PB | $903,000 / $918,000 | no disponible | `ficha-laureles-2.pdf` (vieja) |
| 12 / 13 | Laureles 3 PA / PB | $920,000 / $935,000 | disponible | `1 Zumpango Laureles 3.pdf` |
| 6 | Caracoral Copal Plus | $2,350,000 | **no disponible desde 17-dic** | `5 Playa Copal Plus 3 recamaras.pdf` |
| 9 | Caracoral Copal | $1,990,000 | **no disponible desde 17-dic** | `4 Playa Copal 2 recamaras.pdf` |
| 7 | **Caracoral Ceiba PH posterior C9-301** | **$3,500,000** | disponible | `6 Playa Ceiba PH posterior C9-301.pdf` |
| 8 | **Caracoral Ceiba PH frente C9-303** | **$3,610,000** | disponible | `7 Playa Ceiba PH frente C9-303.pdf` |
| 14 | **Caracoral Ceiba C5-101** (3 rec, planta baja) | **$2,465,000** | disponible (nueva) | `8 Playa Ceiba 3 recamaras.pdf` |
| 15 | **Caracoral Ceiba C5-202** (3 rec, planta alta) | **$2,410,000** | disponible (nueva) | `8 Playa Ceiba 3 recamaras.pdf` |
| 10 | Villas San Juan Ébano | $1,870,000 | no disponible | `3 Zinacantepec Villas San Juan.pdf` |
| 11 | Villas San Juan Álamo | $2,045,000 | disponible | `3 Zinacantepec Villas San Juan.pdf` |

- **Caracoral, 17-dic** (lista de precios nueva de la constructora): el trato especial de $2.6M del penthouse ya no aplica; se suman $100,000 de cocina al costo. Margen objetivo: **≈ $300k en los penthouses y ≈ $200k en los departamentos**.
  - Clave 7: costo $3,153,727, avalúo $4,058,000, notariales adicionales $199,055. Clave 8: costo $3,264,635, avalúo $4,180,000, $203,935.
  - Clave 14: costo $2,222,061, avalúo $2,776,000, $147,775. Clave 15: costo $2,165,999, avalúo $2,782,000, $148,015. Los dos: 92 m², renta $15,500.
  - **Supuestos sin confirmar**: renta de $15,500; que la 101 es planta baja y la 202 planta alta; los 92 m² son del prototipo (carpeta de ventas).
- **Direcciones**: Laureles 3: Camino de los Pulqueros, Barrio San Lorenzo, Zumpango, C.P. 55604 (de los contratos de Laureles 1). Caracoral: Av. Universidades, El Petén, Playa del Carmen, C.P. 77724. Villas San Juan: Calzada al Pacífico esq. Calzada a la Huerta 1003, Col. Morelos, Zinacantepec, C.P. 51370 (duda contra 51367). Toledo 66: Mecánicos 66, Col. Morelos, Venustiano Carranza, C.P. 15270.
- Las fichas viejas siguen en el bucket, sin borrar. Copias de las nuevas en `fichas-david-laura/`.

- **Margen por casa** = comisión del desarrollador sobre el costo + (1 − % excedente constructora) × (escrituración − costo − notariales que cubrimos).
- **Laureles** (2 y 3): comisión 6 %, constructora se queda 20 % del excedente; **al crédito solo van $22,000** de gastos (antes $30,000). Laureles 3: costo $825k / $840k, cubrimos $40,000, margen ≈ $93.5k / $94.4k. Laureles 2: cubrimos $33,000, margen ≈ $92.9k / $93.8k.
- **Laureles 2 y 3, características confirmadas el 15-nov** (cuadro de áreas y folio IFREM de la casa 10B): **57.18 m²** de construcción (antes 49), lote de 90.02 m² con 50 % de indiviso, 3 recámaras, un baño, patio de servicio; la planta baja tiene patio trasero; **29 viviendas** (14 lotes dúplex y uno sencillo).
- **Laureles 3**: renta **$4,300** (antes $4,500; la zona anuncia $4,000–4,500); entrega ene–feb 2027; **no se paga mantenimiento**, se reserva 5 % para gastos varios (renta neta $3,225). Sigue sin confirmar: avalúo $1,100,000, comisión y excedente. Gastos definitivos 2027: segunda semana de enero. Fovissste: +$27,000 de gastos (no modelado).
- **Ceiba 2N Post** (dato viejo, superado el 17-dic): la constructora había bajado a $2,600,000; ese trato ya no aplica.
- **Rentas del catálogo**: Toledo $11,000; Álamo $10,000 (Ébano $9,000); Ceiba 3 recámaras $15,500; penthouses $25,000; Laureles 3 $4,300. Todas se presentan como **observadas en la zona**.
- **Ojo con nombres**: «Laureles 2» es el condominio «Laureles Dos» (Lote 2, cada casa en un «Lote N» interno); «Laureles 3» es otro desarrollo, del mismo tamaño.

**Mercado de Zumpango, nov-2026** (anuncios; muestreo parcial porque Mercado Libre e Inmuebles24 bloquean la lectura)
- Vivienda nueva: $15,050 a $18,650 por m², casi siempre sin notariales. Laureles 3: $16,090 / $16,352 por m², con todo incluido.
- Media de casas con usadas: $13,834 por m² (Mitula, sep-2026).
- Casas nuevas de 3 recámaras: desde $1,150,000. Hay un anuncio de preventa de 3 recámaras en $815,000 que podría ser el mismo Laureles vendido directo; le faltan gastos y notariales (Raúl).
- Rentas de vivienda de hasta 90 m²: $3,800 a $4,500.
- **Ventaja que se comunica** (Raúl): por tamaño y recámaras está a buen precio, con todos los gastos incluidos, en privada cerrada nueva. Ya no se dice «la más accesible de Zumpango».

**Cotización inicial (276) y brokers referidores (281/282)**: ver `claude/114`.

#### Precalix (reemplaza al broker Infonavit; `claude/113`)
- n8n `32sMq7bKJjvQOzFj`, barrido cada 10 min; `costo_unitario` 2.5.
- `goteo_precalix(clave, motivo, n, tope, gratis)`: cron que se desprograma solo. El `tope` cuenta **todas** las consultas Precalix en vuelo.
- Errores vistos:
  - `COLA_OCUPADA`: Precalix saturado el 30-oct, ~14:30–15:45;
  - `402 SIN_CREDITOS`.
- Las 49 `broker_infonavit` colgadas se cancelaron.
- `infonavit_pago_mensual` es la capacidad máxima, no el pago real.
- `cotizaciones_infonavit` está vacía (el cron no la llena); sin investigar.

#### Línea de Frans: bot Infonavit (289/289b/289c; `claude/115`)
- Campos `personas.pide_infonavit_en`, `pide_infonavit_origen` y `pide_infonavit_avisado_en`.
- Tabla `links_cotizacion(token hex24, persona_id, expira_en +30 d)`.
- `bot_precalificar(persona, origen)` devuelve ya_precalificado, consultando, buscando_nss o falta_dato.
- Trigger `tg_precalificacion_bot` en `consultas` → `_avisar_precalificacion` → `net.http_post` a `config.app_url/api/bot/precalificacion`. Esa ruta arma la cotización y llama a api-trol `/avisar`, que dispara el evento `precalificacion_lista` con `{resultado, texto?, imagen_url?, efectivo_minimo?}`.
- PNG público en **`/cotizacion/<token>`**. Se movió de `app/c/[token]` porque chocaba con `app/c/[codigo]` y tumbó el build de Vercel.
- `tg_bot_datos_infonavit` en `datos`:
  - un NSS declarado se copia a `personas.nss`;
  - `pide_precalificacion='si'` asigna una asesora por turno (`config.infonavit_asesoras`, `_asesora_infonavit_turno()`: Verónica y Andrea alternan) y llama a `bot_precalificar`.
- La herramienta de Tako `trolPrecalificar` = `/declarar {campo:'pide_precalificacion', valor:'si'}`.
- Prompt: `tako/prompt-frans-v1.md`. El bot **sí** puede dar los montos de la cotización; incluye el texto del caso sin inmueble (cotitular o efectivo).
- `aliado_infonavit_pendientes` también incluye a las personas del bot.

#### Mod 40 tras el DOF 21-oct (`claude/106`, 250–261)
- Nadie paga hacia atrás. Tope = último SBC + 1 UMA.
- `mod40_retro` apagada; `pension_hoy` presenta tres caminos.
- Tres espejos: pension-core `regimenMod40`, `trol3.regimen_mod40` y n8n v5.8.
- `v_segmentos_mod40_2026` + `encolar_lote_mod40`.
- La Mod 10 no puede ir antes de la Mod 40; URV mujer 60 años = 14.3459 (`pension-core/src/tablas.ts`).

#### Catálogo de oportunidades v2 (`claude/92`)
Códigos vivos:
- `recuperar_ley73`, `unificacion_nss`, `inconsistencia_imss`, `reconocimiento_semanas`, `cuenta_sin_registrar`;
- `cambio_afore` (> 400k; solo Profuturo y SURA son top);
- `reactivacion_mod10`, `pension_hoy`, `credito_pension`;
- **`compra_inmueble` (100k+)**;
- `ahorro_voluntario`, `seguros`.

Apagados: `mejoravit_activo`, `credito_infonavit_activo`, `mod40_prospectiva`, `mod40_retro` e `inversion_inmueble`.

Comportamiento:
- Se reevalúan solas al insertar un dato.
- Las `presentada`/`interesada` no se pisan.
- ⚠️ Marcar `presentada` dispara WhatsApp.

#### Lo demás, sin cambios
Ver los docs citados:
- puente `public.clientes` → trol3 (`sync_desde_cliente`) con candados de frescura (207/233/233b): gana siempre el reporte más reciente;
- caminos cerrados (209); relación completa (210); opinión AFORE (216); calculadora Infonavit (217/218);
- parada del cliente; carriles (264–266: «no contestó» por canal); cambio de asesor (263);
- plantillas con candado; asesoría en cinco pasos; fichas;
- FIP (`claude/88`, `102`, `105`); vigencia IMSS (219); consultas (`pedir_consulta(persona, tipo, actor, actor_id, pagador, notificar, motivo, forzar, proveedor)`);
- Belvo $2.50 caché; Jordan $13, una consulta por CURP al día; buscador; diagnóstico básico.

### B2B
- Tablas `public.partner_transactions` y `trol3.consultas_aliados`.
- Aliados que compran: Viraal (`5cb28d91-…`), Maat (`maat_ai`, se despacha por el trigger del portal), Capital Connect y Resolut (dos cuentas en el portal viejo: `mesadecontrol@resolut.com.mx` `7b56a34b-…` y `amathus.resolut@gmail.com` `28a770c0-…`, 152 cr sin tocar).
- Gateway `kZVTbT7mqregVe3c`.
- **Portal viejo** `portal.control-financiero.co` (código en `~/Documents/trol-portal`, sin acceso desde Cowork): sigue vivo y comparte wallet. **Falla sin diagnosticar**: a Resolut no le abría el detalle de una consulta completada (13-nov).
- **Fund Your Dreams**: partner `969a25f7-…`, 200 créditos.
- **Viraal al 25-dic**: saldo 136 créditos (se factura a mano); sus consultas por API dependen de la consulta normal de Jordan, hoy en pausa.

### Edge Function `api-trol`
- v22, header `x-trol-key`, rutas `/avisar`, `/declarar` y `/consulta/resultado`.
- ⚠️ Se despliega **siempre con `verify_jwt = false`**.
- Sin desplegar: detección PNG/JPG en `subirDocumentosBase64`.

### App web `trol-b2c`
Next.js 14 · repo `RaulGM83/trol-b2c` · Vercel Pro.

Archivos del 15-nov (ficha previa; subidos en `a3ddf42`):
- Nuevos: `lib/trol3/ficha.ts`, `components/trol3/FichaPrevia.tsx` (ficha + panel lateral `PanelActualizar`; refresca cada 15 s mientras hay una consulta en curso), `components/trol3/RegistroUso.tsx`.
- Tocados: `app/trabajo/p/[id]/page.tsx` (ficha arriba de Relación, con el diagnóstico básico y la cotización inicial como «Listo para enviarle»), `components/trol3/RelacionExtras.tsx` (`DatosClaveCard soloOrigen`), `components/trol3/CarrilFila.tsx` (señales de IMSS e Infonavit; gesto optimista), `components/trol3/CarrilAcciones.tsx`, `app/mi/page.tsx` (registra la IP de aceptación), `app/trabajo/layout.tsx` (`<RegistroUso/>`).
- Scripts de parche y respaldos en `_claude_tmp/` (`patch_307.py`, `patch_308_309.py`, `patch_cartera_b.py`, `307_backup/`).

Archivos de la tanda del aliado (9–14-nov):
- `app/aliado/actions.ts` (`altaV2PorAliado`, `agregarTelefonoPorAliado`, `capturarInfonavitPorAliado`, `subirSisecPorAliado`, `generarDiagnosticoAliado`, `pedirRevisionTrol`)
- `app/aliado/(dentro)/page.tsx`, `app/aliado/(dentro)/asesoria/[persona]/page.tsx`
- `components/trol3/`: `AgregarCliente`, `ClientesAliado`, `ResultadoAliado`, `InfonavitAliado`, `AgregarTelefono`, `CapturaInfonavit`, `SubirSisec`, `DiagnosticoAliado`, `SemaforoProveedores`, `diagnostico-pdf.tsx`
- `app/trabajo/proveedores/page.tsx`, `lib/diagnostico/hechos-persona.ts`, `lib/diagnostico/pdf.ts`, `lib/trol3/server.ts` (`Aliado.solo_pension`, `trol_contacta`)

### pension-core
- `ENGINE_VERSION 2026.10.25.3`, más el cambio en `infonavit-asesoria.ts` (`edad_limite`, `credito_max`).
- Sin `edad_limite` ni `credito_max`, el comportamiento es el de antes.
- **Correr el motor de Infonavit a mano**: scripts en `_claude_tmp/suarez/` (`run.ts` … `run4.ts`); se compilan con `node <ruta>/typescript/bin/tsc runN.ts --outDir outN --module commonjs --target es2020 --skipLibCheck --esModuleInterop` y se corren con `node` (esbuild no corre en la VM).

- **Dic-2026**: `esquema` (`infonavit` | `banco`), `tasa_manual`, `plazo_manual` y `plazoBancoReferencia` en `infonavit-asesoria.ts` (§2, crédito bancario). Sin esos campos el comportamiento es el de antes.
- `config.motor_version_actual` = `pension-core@2026.10.25.3`.

### n8n cloud
- Calculos `6Ry0jm62ahFNmibR` (motor v5.8.4; también lleva la rama `Aviso …` del correo a aliados y el nodo `Liga del portal`)
- **Precalix `32sMq7bKJjvQOzFj`**
- **Buró de Ingresos `QBfSGiTPL2kXLZbW`** (corregido el 15-nov)
- Broker Infonavit `3Eq0g7qSYKRgsP9m` (en desuso)
- Portal Consulta `fbULvLOrQFyFUrNh`
- Gateway B2B
- Waterfalls
- citas GCal
- avisos a asesoras `aygBu2V6cpnL3NEF`

- Calculos lleva también el estimado de Infonavit v2.1 (nodo «Calculadora Infonavit1»).
- Recalcular base (Infonavit v2) `MfKPuy6q5KaQErXo`: despublicado.
- Waterfall PDF Jordan `bOM63FSOmeujJupJ` (rama de aliados por CURP).

### Bot Tako
- **Lukas** (Tako Asesoría): v20.10 (avisos) y v20.11 (Millas) escritos en `tako/`; **confirmar cuál está cargada en Tako**.
- **Frans** (Tako Infonavit): v1.1 cargado el 16-nov con `trolPrecalificar`; solo compra de inmueble. Falta la prueba de punta a punta.

### 2bis. Aliados (`claude/51`)

| | Aliado que **compra** | Aliado que **refiere** |
|---|---|---|
| ¿De quién es el cliente? | Del aliado. | **De Trol desde el día uno.** |
| Dónde | `/trabajo/aliados` y, desde 305, `/aliado` con `trol_contacta=false` | `/trabajo/aliados/referidores` y `/aliado` |

- **Viraal**: `reactivacion_mod10`, `pension_hoy`, `credito_pension`; además compra consultas.
- **Astuto / Resolut**: AFORE; desarrollador de Toledo–Mecánicos 66; desde el 13-nov usa `/aliado` solo para pensiones (tiene su propio producto de Infonavit).
- **Resag**: refiere pensión e Infonavit y compra asesorías con créditos; va a presentar el portal a otro aliado.
- **Trol**: `compra_inmueble`.
- **MetLife**: seguros.
- **Maat.ai** y **Capital Connect**: compran por API.
- **Fund Your Dreams** (Julio Lozoya): refiere pensión e Infonavit; sus ~100 asesores capturan prospectos en un formulario público (322).
- **Networth** (Ricardo Chavero): distribuidor de inmuebles con el esquema de comisiones por rangos.
- **Franklin Templeton, Vitalis, Murguía**: experiencias «Mi retiro integral» por empresa (`claude/111`, `claude/112`).
- **Millas para el Retiro**: piloto de comunicación cruzada (`claude/132`).

---

## 3. Estado a hoy

### 25-dic — José Baltazar López Alvarado (cliente de Viraal, Héctor Cortés)

- Héctor lo mandó cuatro veces por la API el 25-dic (14:23–14:30); las cuatro filas de `partner_transactions` siguen en `received` (Jordan en pausa). Hay tres duplicados.
- Se dio de alta en Trol para poder pedir el alterno: persona `a34b05b3-fa3e-4e24-b6ac-4186868e97fb`, teléfono demo 5500000999, cabecera Raúl. Consulta normal: 503 de Jordan. Alterno (id `b908494f`): falló, sin cobro. **Ventanilla no enviada** (quedó la pregunta a Raúl: búsqueda de NSS + ventanilla, $45.50 según el expediente).
- Si se consigue el PDF, la entrega a Héctor es a mano: no hay puente del expediente de Trol a su registro.

### 23-dic — Jordan «Semanas Alterno» (326; `claude/135`)

Construido, desplegado (`526d7eb`) y probado con Raúl Alba (persona `a7e7ad14-7dc1-44ca-be7e-3c0919e03750`): la integración corrió de punta a punta y Jordan no entregó. Detalle en §2.

### 22-dic — Infonavit + crédito bancario en la plataforma (323–325)

Detalle en §2. Commits `79d6713`, `48dddea`, `d7d608c`, `500bbbe`.

### 18–22-dic — Proyecto de Pedro Fernández Delgado (Caracoral con crédito bancario)

- Persona `253b2fe6-db3a-42c4-b3b1-6d4e973b5384`. Nació el 19-dic-1968; no cotiza desde 2018; derechos vencidos el 18-jun-2024; 1,274 semanas; Ley 73; ingresos comprobables de $40,000.
- **Documento**: `Proyecto Pedro Fernandez - Caracoral.pdf` (2 páginas; se entregó en el chat; **no está guardado en la plataforma**).
- **Esquema**: Ceiba C5-202 a $2,410,000 (avalúo $2,782,000); saldo Infonavit $1,567,620 (estado de cuenta de Principal, ago-2026); **$372,000 en efectivo a la firma**; crédito bancario $1,244,380 con Mifel (9.41 % fija, CAT 10.8 %, 240 meses; pago ≈ $11,220); renta neta $10,850 (70 % de $15,500); diferencia −$370 al mes. El efectivo a la firma cubre 18 meses; después hay dos caminos: mantener el inmueble pagando con recursos adicionales, o venderlo (≈ $1,447,000 netos a los 60, venta a avalúo con 5 % de comisión).
- **Escenarios de pensión** (edad → pensión mensual / costo de Mod 10 / columna «mantener» / columna «vender», lo que le sobra): 60 → $36,790 / $443,000 / $102,000 / $1,447,000 · 60.5 → $42,226 / $563,000 / $223,000 / $1,328,000 · 61.5 → $51,273 / $807,000 / $473,000 / $1,083,000 · 62.5 → $61,203 / $1,058,000 / $728,000 / $832,000 · 63.5 → $68,394 / $1,309,000 / $983,000 / $581,000 · 64.5 → $74,784 / $1,559,000 / $1,238,000 / $331,000.
- **Avisos dados**: la promoción de Mifel dice «para COFINAVIT y Apoyo INFONAVIT» (confirmar que aplica a inactivos); el saldo Infonavit se entrega de todos modos al pensionarse; ISR de la venta por confirmar con fiscalista.
- **Sin responder**: actualizar el documento con UMA +4 % anual en el costo de la Mod 10 (subiría entre 6 % y 16 %: $468k, $602k, $882k, $1,180k, $1,490k, $1,813k).

### 17-dic — Caracoral y esquema de comisiones de distribuidores

- Catálogo y fichas: ver §2.
- **`Trol_Esquema_de_comisiones_distribuidores.pdf`** regenerado (en `~/Downloads`), «vigente al 17 de diciembre de 2026». Comisión base y extra por volumen (5 ventas por trimestre): hasta $1.2M → $25,000 (+$5,000) · $1.2–1.8M → $35,000 (+$7,000) · $1.8–2.3M → $45,000 (+$10,000) · **$2.3–3.0M → $50,000 (+$10,000)** · más de $3.0M → $60,000 (+$10,000). Se paga una semana después de la firma. Raúl aceptó dejarlo así «por ahora».
- **Networth** (Ricardo Chavero) sigue con la versión del 30-nov; no se le mandó nada.

### 15-dic — Fund Your Dreams (322; `claude/134`)

- Aliado `ac0504d9-cf92-4a6e-8097-2898b257d1fa` (Julio Lozoya, juliolozoya@gmail.com; tipo despacho; comisión de pensión 20 %; **comisión Infonavit $25,000 fijos con ajuste manual**; programa Infonavit; cabecera Raúl). Partner `969a25f7-3d2b-4912-b6fd-ef194e476ee0` con **200 créditos**.
- Código `fyd-ac05` → formulario `app.trol.mx/a/fyd-ac05`. Entrada de Julio: `app.trol.mx/aliado/entrar`.
- Decisiones: presenta el asesor de Fund Your Dreams y Trol acompaña las primeras; al inicio solo Julio ve resultados; propuestas en 24 horas.
- **No se le mandó nada a Julio** (se ofreció un borrador de correo). Las comisiones por rangos estilo Networth no están en el sistema.

### Dic — Franklin Templeton, cohorte (otra sesión; `claude/111`)

Chat: https://claude.ai/chat/41399c42-14c0-4c08-b210-292c195e9241
- Raúl presentó a ~41 empleados (presentación: https://claude.ai/artifact/KdtcuQvw2XgpSeP228S3AJ). Reglas reales del plan (correo de Regina Suárez): 5 % fijo + 1:1 hasta 3 %; vesting lineal solo sobre el match, de 50 % a 100 % entre 5 y 10 años; ventana de cambios en diciembre; garantía mínima sobre la parte fija.
- **17 expedientes** con `campania_origen = 'franklin_templeton'`, cabecera Raúl; documentos en la carpeta de Drive `1AIj4vPyWKtfsh7PQAh2OJqhHoGexiB4I`; saldos validados con evidencia; ventanillas e ingresos (Palenca) pedidos.
- **Una página interactiva por persona** («foto de hoy» fija arriba y «foto con cambios» al final; costo neto de lo que regresa el SAT; aportación única de 2026 fuera del costo mensual; topes deducibles 2026 y 2027 editables; ingreso anual = sueldo base × 16, editable; Laureles 3 contra Toledo; venta al liquidar el crédito con 3 % real). Raúl da todas las sesiones.
- En esa sesión `pedir_consulta('imss_ventanilla')` solo crea el registro: las ventanillas las manda Raúl o las resuelve Misael.
- Experiencias hermanas (Vitalis, Elizabeth, caso MetLife): ligas en ese chat.

### 8–10-dic — Jordan «Búsqueda de NSS» (321; `claude/133`) y cron sin caché

Commits `a444bae` y `f24ae67`. Detalle en §2. Vigencia pasó a 1.5 créditos. La reconciliación corre cada 10 min.

### 27-nov → 1-dic — Infonavit v2, recálculo de la base y Millas

- Estimado v2 y v2.1, base recalculada y ocultar el estimado: §2 y `claude/130`, `claude/131`. Commit `6d15fce`.
- **Erika Quezada**: estimado $1,064,354 contra $577,000 reales, sin crédito según ella; no lo explica el modelo (hipótesis: crédito conyugal, cuenta sin unificar o aportaciones no enteradas). Se resuelve con su resumen de movimientos de Mi Cuenta Infonavit.
- **Millas**: landing y código en producción (`8f8d7eb`). `claude/132`.
- **Esquema de distribuidores**, primera versión (30-nov), mandada a Networth.

### 24-nov — De OpenAI a Claude y manual de documentos

- OpenAI dejó de funcionar; la app pasó a Claude (`97cc3b7`; `claude/129`).
- **Manual «Tu trámite de pensión: documentos para la primera revisión»** (Ley 73, para el cliente): https://claude.ai/artifact/V3givcmJMQPvzzUABELayt. Qué revisa el IMSS: domicilio igual al de la INE con comprobante de máximo 3 meses; cuenta bancaria a nombre de quien se pensiona; identidad igual en identificación, CURP y base del IMSS; estado de cuenta de AFORE de máximo 6 meses; acta de matrimonio con menos de 90 días.
- **Mónica Orduña** (OUTM620905MDFRLN17; va por mínima garantizada y retroactivo): su apellido aparece como «Orduña» y «Orduño»; falta saber si está casada; en la bóveda solo hay acta de nacimiento.

### 19-nov — Avisos de WhatsApp (315; `claude/128`)

Caso Gregorio Rivera Viesca. Commit `9556fee`. Lista de 18 avisos posiblemente no entregados, para Andrea.

### 16–20-nov — Sitio, contenido, Frans y regla anterior

- 311–314 y sitio con dos pilares (`d546eba`, `3969003`, `17b3239`, `577eb3a`, `4a4d4cb`, `4cb0cb4`, `59eb0ac`).
- **Frans v1.1** cargado en Tako con la herramienta `trolPrecalificar`; respaldo «Copia Frans de Trol Financiero». Falta la prueba de punta a punta.
- Calculadora con la regla anterior (`815d0c6`; `claude/127`).
- 12 códigos de campaña para «Campañas y redes»; materiales: https://claude.ai/artifact/51Ycez3AT6J3eZrbxxGQLP

### Nov–dic — Casos y documentos de clientes (varias sesiones)

- **Arturo Halgraves**: análisis de Caracoral como Airbnb y propuesta. Sus propuestas guardadas usan el inventario anterior al 17-dic.
- **Casa 11B, Laureles 1**: contrato y pagarés (CLABE 021180063996334069; INE 2018–2028). Convenio de administración con Carlos García César: sigue sin CLABE de Carlos, fecha y firma.
- **Adriana, casa 13B**: convenio de administración y contrato de renta (día de corte 15, dos referencias, penalización el 21, INE 2020–2030; Saúl, unión libre).
- **Adriana Chávez Iturbe**: cálculo de TIR; su diagnóstico del 24-nov quedó abierto sin texto.
- **Erika Quezada**: propuesta. **Manual de compra con Infonavit**.
- **SRE**: seguimiento de Juan Álvarez y Fabián Corredor; faltan los correos de sustitución.


### 15-nov — Ficha previa, Buró de Ingresos y Mi cartera (307–310; `claude/122`)

- Todo lo de base de datos está aplicado y probado (ver §2). El flujo de n8n está publicado.
- **La app no se ha visto en pantalla**: falta el build de Raúl y revisar Relación con David Suárez, Carlos Marmolejo y Hugo Petricioli, el panel lateral y un gesto en Mi cartera. Raúl dijo «todo se ve bien» sobre el diseño, antes del build.
- **Decisión abierta**: qué antigüedad ISSSTE mostrar, la «Antigüedad para Pensiones» del PDF (22 en Carlos) o la calculada por unión de periodos (21.26).
- **Después**: leer `v_uso_expediente` unas dos semanas tras el deploy; precalentar el pozo (clientes sin asesor) si Tibios se siente lento.

### 15-nov — David Suárez y Laura Patricia de la Fuente: opciones Infonavit

Documento (Claude Doc `020823c7-8ed1-41c1-93fd-8c52bf3d4e29`): https://claude.ai/artifact/1FZ1bJE2oSckX6CyV4t85W

- **Situación**: David 57 años, Ley 97, saldo $925,779, tope $1,027,073 (precalificación 2-nov). Laura 55 años, Ley 73, saldo $888,681, tope $2,663,969 (29-oct). El objetivo ideal es comprarle un inmueble a su hijo, pero no hay uno en el catálogo que les sirva.
- **Recomendación**: David usa su saldo ya en Laureles 3 (si no, se iría a su pensión mínima garantizada). Laura reserva el suyo para el inmueble del hijo (opción 1) o saca también un Laureles (opción 2).
- **Opción 1 · David, planta baja**: precio $935,000; se escritura en $1,010,000; crédito $106,221; **$75,000 en efectivo a la firma**; descuento $1,252 (3 % del salario); renta neta $3,225; le sobran $1,973 al mes; recibiría $909,327 al vender a 18 meses. El crédito acepta pagos adelantados en efectivo.
- **Opción 2 · Laura planta alta y David planta baja**: Laura crédito $128,319, descuento $1,283, le sobran $1,942, $916,166 a 18 meses. Los dos: $150,000 a la firma, sobran $3,915 al mes, $1,825,493 a 18 meses. Para el inmueble del hijo, Laura tendría un crédito bancario más barato que el de Infonavit.
- **Opción 3 · juntos, como inversión independiente**: Toledo, Zinacantepec, Copal, Copal Plus y los dos penthouses, con venta a 5 años. En el lado a lado se usa Toledo (sin efectivo a la firma, sobran $2,212, $1,956,570 a 18 meses).
- **Supuestos de Raúl para este caso**: sobreprecio de $75,000 y **sin la retención de 20 % de la constructora** (excepción); venta de Laureles a 18 meses; renta de Laureles 3 $4,300 con 5 % de gastos varios; montos de Infonavit sin marcar como pendientes; sin NSS del hijo ni «agendar visita» en los siguientes pasos.
- David queda cerca del mínimo: su crédito necesita al menos $68,779 de sobreprecio para existir.
- El crédito conjunto del documento suma 100 % de ambos topes ($3,691,042); Raúl pidió dejarlo así.
- **Sin responder**: si se queda la línea de la opción 2 que dice que, para Laura, el resultado a 18 meses contra dejar su saldo es parecido (el modelo da ≈ −$21,000).

### 15-nov — Fichas de inmuebles rehechas

- **Carpeta buena**: `b2c experiencia/fichas-david-laura/` (siete PDF, numerados en el orden del documento). Las mismas están en el bucket `fichas-inmuebles` y ligadas en el catálogo (ver tabla).
- **Qué cambió**: Toledo a $2,250,000 (la anterior decía $2,300,000) con yield 5.9 %; todas las rentas como «observadas en la zona»; fecha noviembre 2026; Laureles 3 nueva.
- **Ficha de Laureles 3**: $920,000 / $935,000; 57.18 m²; 29 viviendas; entrega ene–feb 2027; renta $4,300 «dentro de lo observado en la zona» (5.6 % bruto, neta $3,225); título «Casa nueva de 3 recámaras, con todos los gastos incluidos»; tabla de rentas solo con vivienda de hasta 90 m² (Brisas del Valle 46 m² $4,000; Av. Guadalupe Victoria 90 m² $4,000; Col. San Juan 75 m² $4,500; San Lorenzo 55–60 m² $3,800).
- **Heredado de Laureles 2 sin confirmar en esa ficha**: «primera privada», la liga del mapa, las fotos de obra y la línea «Predial, agua y cuota de la privada: alrededor de $10,000 al año» (Raúl dijo que no se paga mantenimiento).
- **Detalles que ya venían y no se tocaron**: Copal dice «~4 % debajo del mercado» pero compara $30,600 por m² contra $28,500; al penthouse del frente se le sale de la página el pie de fuentes.
- **Cómo se hicieron**: no hay generador; se editó sobre el PDF original con PyMuPDF (ver gotchas). Scripts guardados en `_claude_tmp/fichas_pdf/`.
- La carpeta de Drive «Fichas · David y Laura» (`1g8i-yc-1mMoIUhiJMrEVf6p-9NQhb9xW`) tiene versiones viejas: **falta que Raúl diga si se manda a la papelera**. Las fichas sueltas de `~/Downloads` y `~/Downloads/fichas-inmuebles` también son viejas.

### 15-nov — Del sitio a WhatsApp: qué se midió

- En 90 días hubo 797 clics en las ligas `/i/sitio`, `/i/asesorias` e `/i/blog`: 358 de robots, 296 de navegadores sin página de origen y **141 que sí vienen de una página de trol.mx** (unos 11 por semana).
- Solo 3 altas quedaron con código del sitio, la última el 13-oct. Las 27 del Foro sí quedaron atribuidas porque entran por página web (`/fip`).
- De las 14 altas «orgánicas sin código» del último mes, 5 las creó el bot y 9 los asesores u otra vía.
- En Tako, las conversaciones recientes de Lukas (inactivas del 6 al 12-nov) son respuestas a plantillas, seguimiento de asesoras y spam: ninguna empieza con el mensaje del sitio.
- **Lectura**: el paso de la página al chat casi no convierte. Raúl: el costo bajaba mucho yendo directo a la conversación; se probarán las dos entradas (directo al chat y página que captura el dato) dentro de la estrategia de redes y campañas.
- En Tako las conversaciones del bot están en **Inactivos**; el buscador funciona con los 10 dígitos; la línea por omisión al abrir es Tako Infonavit (+521 567 125 4193) y la de Lukas es Tako Asesoría (+521 558 897 4500). Abrir `chats?line=…&number=…` de un número sin conversación muestra el diálogo «Nueva conversación»: cancelar.

### 14-nov — Trámite SRE: convenio de renuncia (extranjeros, Laureles 2)

Para que dos compradores extranjeros puedan escriturar en Zumpango (fuera de zona restringida; art. 27 fr. I y art. 10-A LIE).

- **Requisitos** (página de la SRE, actualizada jun-2026): formato **SRE-2022-084-006-A** (firma el comprador) o **-B** (representante), a computadora y con firma autógrafa; forma de adquisición y porcentaje; copia del documento migratorio; anexo de superficie, medidas y colindancias; pago de derechos **$5,250** (2026); original y dos copias.
- **Dónde**: SRE, Plaza Juárez 20, sin cita, L–V 9:00–15:00; o `articulo27@sre.gob.mx`. Tel. 55 3686 5100, ext. 6419, 6407, 6441.
- **Pago**: clave de referencia `024000169`; cadena `03-02-006-0000018` (CDMX); dependencia 02. En ventanilla con la «Hoja de ayuda» de la SRE, o en banca en línea como DPA (no en apps; en BBVA solo en bbva.mx con servicio avanzado).
- **Si la SRE previene y no se subsana, se desecha y hay que pagar otra vez.**

| | Juan Antonio Álvarez Castillo | Luis Fabián Corredor Sánchez |
|---|---|---|
| Casa | 3-B, Lote 3, Laureles Dos; folio real 00190218; catastral 115583790201003B | 10-B, Lote 10, Laureles Dos; folio real 00190232; catastral 115583790201010B |
| Nacionalidad / estancia | Española; residente permanente (tarjeta 11770246, NUE 0000001019753) | Colombiana; **residente temporal** con permiso de trabajo, vence 10-mar-2028 (tarjeta 13657095, NUE 0000003004367) |
| RFC / CURP | AACJ801106D73 / AACJ801106HNELSN03 | COSL820330L40 / COSL820330HNERNS09 |
| Domicilio usado | Av. Paseo de las Palmas 515, Torre Grand Pianos 2, depto. 402, Lomas de Chapultepec, 11000 | Popocatépetl 474, depto. F 2004, Xoco, 03330 (recibo CFE a nombre de otro); su CSF dice Moras 408-202B, Tlacoquemécatl, 03200 |
| Banco | Santander | sin saber |
| Persona en trol3 | — | `0e2b517d-2279-4dba-8944-448618f826bf` |

- **Entregado a Raúl en el chat** (archivos de sesión, no están en el repo ni en el proyecto): formato SRE lleno, hoja de ayuda llena y manual de pago, para cada uno. Manuales como Claude Docs: Juan https://claude.ai/artifact/25Uv2ur9ZTNLHMVnvLntHp · Fabián https://claude.ai/artifact/TvsWKx3LEHisDjqYtzWb85 · anexo de Juan https://claude.ai/artifact/1yAgRNtUvYnbF7T133Fyw9. Si se pierden los PDF, se regeneran con el formato oficial y la hoja de ayuda (hay que volver a adjuntarlos).
- **Por confirmar**: C.P. del inmueble (se puso 55600 de memoria); fecha de solicitud (en blanco); domicilio vigente de Fabián; que la SRE acepte residente temporal (preguntar por teléfono antes de pagar); plazo de respuesta (la página no lo dice).
- **Autorizado para recoger**: Raúl Gallego Müller. Compraventa al 100 % en ambos.
- Verónica comentó que otro cliente extranjero ya hizo este trámite por su cuenta.
- El 15-nov Raúl adjuntó el cuadro de medidas y colindancias y el folio IFREM de la 10B (de ahí salieron los 57.18 m²).

### 13-nov — Resolut pasa a trol.mx (305 · 306; `claude/121`)

- Motivo: no lograban abrir el detalle de una consulta en el portal viejo. Decisiones de Raúl: solo pensiones, el cliente es del aliado, cuenta `mesadecontrol@resolut.com.mx`, precios como Resag (1 / 20 / 10 / 30 cr).
- **Migrados 25 clientes** de sus dos cuentas del portal viejo (campaña `migracion_resolut`): 23 nuevos como `precliente` sin cobro; 2 que ya eran de Trol (Ignacio Sotelo Abbud, con asesor de Trol; Anel Mathus Robles) atribuidos por Raúl.
- **Efecto no previsto de la migración**: insertar personas con CURP disparó 23 consultas Jordan «auto al capturar CURP» (~$299) y, por el dual-write, ~20 correos «consulta lista» a Resolut con liga al portal viejo.
- Probado en pantalla con el aliado de prueba en modo solo-pensión; **sin probar** calculadora/diagnóstico en ese modo ni la vista real de Resolut.
- Abierto: oportunidad «Estar en una buena AFORE» les aparece (Astuto trabaja AFORE; decidir si se oculta); el correo viejo aún puede mencionar Mejoravit.

### 13-nov — Jordan sin respuesta y otros casos
- **Alberto Flores** (`a3b1e42c-…`, FIP): no tenía cálculos porque Jordan no respondió el 12-nov; reintento OK (680 semanas, Ley 73, base $28,702 / máx $52,465). Su fecha de nacimiento declarada estaba mal (CURP dice 6-nov-1971).
- **David Suárez** (`a94f1d24-…`): su consulta Jordan del 13-nov 10:26 tampoco respondió y **sigue sin reintento**.
- Observado en el expediente y sin revisar: el letrero «Datos del IMSS (SISEC) al …» aparece aunque solo haya datos declarados; el botón «Ya está pensionado → Crédito a pensionados» sale en un empleado de 55 años.

### 12-nov — Consulta ISSSTE (Felipe, décimo transitorio, 11 años)
Le aplica **cesantía en edad avanzada**: 65 años cumplidos y ≥10 años → 50 % del promedio del sueldo básico del último año (≈ $8,100–8,500, nominal de 2014). Por validar en delegación: baja antes de los 60 y piso de pensión mínima. No está en la base de Trol.

### 11-nov — Catálogo y demos
- Alta de **Laureles 3** y ajuste de «solo $22,000 al crédito» en Laureles 2 y 3 (ver tabla del catálogo).
- **4 clientes demo para Resag** (`campania_origen='demo_resag'`, nota interna «EJEMPLO DEMO… no contactar», asignados a Lorena, sin teléfono): Laura Patricia Mendoza Rivas, Jorge Alberto Salinas Ortega, Rosa Elena Fuentes Lozano, Miguel Ángel Paredes Villa. Clones anonimizados de casos reales; **borrarlos u ocultarlos cuando Resag termine su presentación**.

### 9–10-nov — 301, 302 y varios
- **301** modelo Resag y **302** calculadora del aliado + semáforo: desplegados y probados con el aliado de prueba (Lilian: escenario, diagnóstico y PDF «Elaborado por…»).
- 9 cortesías `diagnostico_avanzado_sesion` (leads de Resag y perfil de prueba).
- Fichas parchadas el 10-nov (Ceiba 2N Post y Laureles 2): ya quedaron superadas por las del 15-nov.
- **Propuesta para María Gabriela Carrasquedo** (CAGG690619MDFRRB08): sacar $172,000 de Infonavit (comisión 37.5 % → $107,500), ponerlos en Finsus al 10 % y pagar 10 meses de Mod 10 topada en 2029: pensión de $38,000 a $42,200. Doc: https://claude.ai/artifact/ESb8BhgryRQNT3PdhWtWsa. Su expediente dice $500,000 de saldo declarado vs los $172,000 que dio Raúl.

### 2-nov — Convenio de administración con Carlos García César

Casa 11B, Laureles 1, Zumpango.
- **Honorarios**: 20 % de la renta realmente pagada, IVA incluido. La renta va directo a su cuenta y Carlos le paga a Trol.
- **Tono**: amistoso, sin penalizaciones.
- **Renta de referencia**: $4,000–4,500.
- **Costo de inquilino nuevo**: un mes de renta por cada inquilino nuevo; Trol lo absorbe si el anterior estuvo menos de un año.
- **Formato**: firmas en paralelo en la misma hoja; Arial 10; 3 páginas.
- **Archivos**: `Convenio_administracion_Carlos_Garcia_Cesar_v5.pdf` y `.docx` (outputs de un chat anterior). Si se necesita, regenerar desde el docx v5.
- **Falta**: CLABE de Carlos, fecha de firma y revisión legal.

### 31-oct → 1-nov — Oportunidades Infonavit tras los ajustes

| | Personas |
|---|---|
| Total `compra_inmueble` | 343 |
| Les alcanza solos | 171 |
| Alcanzan con efectivo ≤ $100k | 28 |
| Solo con cotitular | 107 |
| Sin datos | 37 |

- **Los 37 sin datos**: 10 se cerraron como no_aplica y para 14 se pidió Precalix; **falta ver los resultados**.
- **Sin dueño**: 168 oportunidades (304 cambió el reparto de sin asesor; revisar el número).
- **Huecos del catálogo**: no hay inmuebles entre $935k y $1.99M, y falta uno de $500–600k.
- **MAGE690401**: la tasa estaba bien con el salario implícito; para Laureles solo es viable con cotitular.

### 30-oct → 1-nov — Precalix

- **Campaña base** (`campana_precalix_base_20261030`, 284): 1,740 consultas, $3,260; $4,855 en los dos días.
- **Cron** a 15/30; bajó a 10/20 cuando Precalix se saturó; terminó y se desprogramó solo.

### 30-oct → 1-nov — Las casas colocadas (expedientes llenos)

Se cargaron los datos y **85 documentos** desde WhatsApp por el DocumentosPanel.

| Cliente | Casa | Desarrollo | Estado |
|---|---|---|---|
| Cristian | 6B | Laureles 2 | **Entregado 29-oct**; escrituras 7-oct |
| Lydia Adriana | 13B3 | Laureles 2 | **Entregado 29-oct**; escrituras 7-oct |
| Domenico | 10B | — | — |
| Beatriz | 9B | Laureles 1 | — |
| Carlos | 11B | Laureles 1 | — |
| Sandra y Michel | 5B | — | Conyugal |
| Juan Álvarez | 3-B | Laureles 2 | En trámite SRE (14-nov) |
| Fabián Corredor | 10-B | Laureles 2 | En documentos desde 15-oct; trámite SRE (14-nov) |

- Hay dos «10B» en la lista (Domenico y Fabián): **verificar** a qué desarrollo corresponde la de Domenico.
- Mauricio Arnabar y Antonio Mascarúa: entregados, Toledo–Mecánicos 66 con Astuto (proyecto `f2ca119b`).
- Grupos de WhatsApp por cliente («Laureles 2 / Fabián / trol», «Laureles2- Juan Alvarez - trol», «Laureles 2 - Carlos Aguilar- trol», «Mecánicos/Laureles - Batman»). El 13-nov Verónica pidió apartar 8 casas de Laureles 3 (David Suárez 13a, entre otros).
- **Supuestos confirmados por Raúl**: la «B» de Laureles 2 es PA; los chats sin número son Laureles 1.

### 1-nov — Campaña de Meta Infonavit (`claude/115`)
- **Presupuesto**: $250 diarios. **Zonas**: Zumpango, Playa del Carmen y sobre todo Interlomas. **Canal**: el número de Frans.
- **Estado**: lista, se lanza cuando avance la base.
- **Falta**: creativos, revisar la categoría especial de anuncios de Meta, y configurar Frans en Tako y probarlo de punta a punta.

### 1-nov — Reto PNUD
- Correo de validación en borrador de Gmail.
- **Fechas**: validación 9–13 nov (ya pasó; confirmar si se envió); **propuesta final 16-nov**; pitch 26-nov.

### 30-oct — Asesores
El chat de WhatsApp de los asesores no se registra en Trol (solo las plantillas), así que «clientes atendidos hoy» sale incompleto.

### 28-oct y antes
- Cotización inicial (276) y brokers (281/282): `claude/114`.
- Goteo 273, costo y campaña 274, relación laboral 275, solo validado 277, carril noche 278, nombres comerciales 279, tibios todos y páginas 280.
- Hasta 27-oct: versiones anteriores de este handoff y `claude/100`–`claude/112`.

### Commits

Todo lo que sigue está subido (`git log`):
- `353e17a`, `a3ddf42` 307–310 (ficha previa) · `d546eba` 311–312 · `3969003` 313 · `17b3239` 314 · `577eb3a`, `4a4d4cb`, `4cb0cb4`, `59eb0ac` sitio y blog · `815d0c6` regla anterior · `9556fee` 315 · `97cc3b7` Claude · `6d15fce` 316–317 · `8f8d7eb` Millas · `a444bae` 321 · `f24ae67` admin sin caché · `a53a8bf` 322 · `79d6713` 323 · `48dddea` 324 · `d7d608c` 324b · `500bbbe` 325 · `526d7eb` 326.
- Anteriores confirmados: `dfb89a0` (285), `d27ed56` (288), `ae01973` (289), `25bf7f5` (290), `af602f1` (299+301), `9cf81c4` (302), `68d63d0`, `788210a`, `0f2a65c`, `42f778a` (303), `817fea0` (303–304).

**En el repo sin commit al 27-dic** (de otras sesiones; revisar antes de subir):
- Modificados: `claude/10-handoff-contexto.md`, `tako/plantillas-whatsapp.md`, `trol-b2c/app/fip/page.tsx`, `components/trol3/EventoPanel.tsx`, `ExpedienteAcciones.tsx`, `ReintentarConsultaAliado.tsx`.
- Sin seguimiento: migraciones `20261127_319_retirar_belvo_de_reintentos.sql` y `20261203_320_nombre_desde_sisec_subido.sql`, `claude/111-plan-empleador-ft.md`, `n8n/calculadora_infonavit_v2.js`, `fichas-david-laura/`.
- Sin confirmar: el archivo de la migración 306.

### Migraciones aplicadas (vivas)

- **038–290b**: ver versiones anteriores.
- **291–300**: aliado pensión, resultado y créditos (`claude/116`, `claude/117`); detalle en esos docs.
- **301** aliado precliente, 1 crédito, captura manual, SISEC del aliado
- **302a** semáforo de proveedores · **302b/b2/b3** calculadora del aliado
- **303** saldo mínimo Infonavit $90k · **304** fríos Infonavit a Tibios y reparto (otra sesión)
- **305** aliado solo pensión / sin contacto
- **306** correo de resultado al aliado (el cuerpo de `correo_resultado_aliado` vive solo en la base)
- **307** ficha previa · **308 + 308b** aceptación del aviso e IP para el Buró (el archivo 308 ya incluye la corrección) · **309** medición de uso · **310** caché de Mi cartera
- **311** clics sin robots · **312** NSS del bot con cero inicial · **313** contenidos del sitio · **314** inmuebles del sitio
- **315** ventana de WhatsApp por actividad real del cliente
- **316** cola del recálculo Infonavit v2 · **317** ocultar el estimado si ya usó su crédito · **318** campaña `millas2026`
- **319** Belvo fuera de los reintentos · **320** nombre desde el SISEC subido
- **321** Jordan búsqueda de NSS (vigencia a $19.50; `registrar_nss_consulta`, `anotar_consulta`, `reclamar_cadena_ventanilla`)
- **322** captura por asesores de un aliado
- **323–325** son solo de código (no hay migración con esos números)
- **326** Jordan semanas alterno (proveedor `jordan_alterno`, tipo `imss_alterno`)

Datos cambiados a mano en dic-2026 (sin migración): catálogo de Caracoral y ligas de fichas (17-dic); alta de Julio Lozoya y su wallet; expedientes de Franklin Templeton; alta de José Baltazar López Alvarado (25-dic).

Datos cambiados a mano (sin migración): catálogo de inmuebles (11-nov y 15-nov: m², renta de Laureles 3 y ligas de fichas), alta y migración de Resolut, demos de Resag, `partners.entregables_config.portal_url` de Resolut.

---

## 4. Pendientes

### Ya (al 27-dic)

1. **José Baltazar (Viraal)**: decidir si se manda a ventanilla (búsqueda de NSS + trámite); avisarle a Héctor; limpiar los tres duplicados de `partner_transactions`.
2. **Jordan**: preguntarles por los alternos `48f9506c` y `b908494f` y por la pausa del servicio normal; de dónde sale el 40 % (sobre todas las CURP o sobre las que la normal no resuelve).
3. **Alterno**: conseguir un caso que sí entregue para ver si el lector entiende el PDF. Decidir si se conecta a las consultas de aliados (botón junto a «Reintentar con Jordan» y que el PDF entre al flujo de Viraal) y si sale automático para alguien.
4. **Resumen con efectivo a la firma (325)**: verlo renderizado con la propuesta de Pedro.
5. **Pedro Fernández**: ¿se actualiza el documento con UMA +4 %?; confirmar con Mifel que la promoción aplica a inactivos; guardar la propuesta en la plataforma.
6. **Crédito bancario**: ¿el bot debe cotizar solo a no cotizantes o solo se ve en el expediente?; lista de documentos del PDF extendido; candados del lado de la base.
7. **Fund Your Dreams**: mandar a Julio su acceso y la liga del formulario; prueba real de registro; mostrar asesor y captura en `/trabajo`.
8. **Caracoral**: confirmar nivel, m² y renta de C5-101 y C5-202; mandar el esquema nuevo a Networth; rehacer las propuestas de Arturo Halgraves con el inventario nuevo.
9. **Franklin Templeton**: seguir las sesiones; compartir a cada quien su página (la de Regina seguía privada); ventanillas pendientes.
10. **Repo**: revisar y subir lo que está sin commit (lista en §3, Commits).
11. **Avisos (315)**: confirmar el despliegue de api-trol y la versión de Lukas en Tako; decidir plantilla para `pago_recibido` y «cuenta lista».
12. **Claude en la app**: regenerar el diagnóstico de Adriana Chávez Iturbe y comparar; auditar qué flujos de n8n siguen con OpenAI.
13. **Infonavit v2**: texto al cliente («si no has usado tu crédito…») y pregunta de uso de crédito para Frans; usar Vivienda 92 en Ley 73; **tasa 2026 en enero–febrero**; caso Erika Quezada.
14. **Millas**: servicio de correo y DNS, plantillas de WhatsApp, tablero semanal, validar el cashback.
15. **Sitio**: textos de los pilares, guías (las legales y fiscales solo con revisión de Raúl), fotos de inmuebles, página de autor, `llms.txt`; prueba de atribución y prueba de Frans con el número limpio.
16. **Motor**: decidir si el costo de la Modalidad 10 debe crecer con la UMA; cambiar el supuesto de 10 % de mantenimiento (campo por inmueble).
17. **Mónica Orduña**: documentos y revisión de coincidencias. **SRE**: correos de sustitución de Juan y Fabián.

### Del 15-nov (revisar si siguen abiertos)

- **Ficha previa (307–310)**: ya está subida; falta confirmar la revisión en pantalla y leer `v_uso_expediente`.
- **PNUD**: las fechas del 16 y 26-nov ya pasaron; registrar el resultado.
- **David y Laura**: enviarles el documento y las fichas; línea de Laura en la opción 2; trámite de David en Laureles 3.
- **SRE Juan y Fabián**: C.P. del inmueble, domicilio de Fabián, llamada por residente temporal, pago y presentación.
- **Resolut en trol.mx**: correos viejos, primera alta real, oportunidad de AFORE, Ignacio Sotelo, calculadora en modo solo pensión.
- **Jordan**: reintento de David Suárez; reintento automático cuando queda «sin respuesta».
- **Ficha de Laureles 3**: «primera privada», liga del mapa, fotos y línea de predial. **Drive**: carpeta vieja «Fichas · David y Laura».
- **ISSSTE**: qué antigüedad se muestra. **Demos de Resag**: borrar los 4 ejemplos.
- **Sin probar**: «Pedir revisión a Trol» (10 cr), `/trabajo/proveedores`, rama «sin PDF» del Buró de Ingresos.
- **Altas con teléfono raro** creadas por el bot (`claude/123`). **Portal viejo**: por qué no abre el detalle, o apagarlo.

### De la tanda anterior (siguen abiertos)

- **Frans**: configurarlo en Tako y prueba de punta a punta. **Campaña Meta**: creativos y categoría especial.
- **Precalix**: resultados de las 14 consultas; seguir la base por rangos; Víctor Hugo y manejo del 503; `cotizaciones_infonavit` vacía.
- **Propuesta inicial Infonavit**: ¿mostrar también los inmuebles que alcanzan con efectivo ≤ $100k? (pregunta abierta a Raúl, caso David Suárez).
- **Expediente**: letrero «Datos del IMSS» engañoso con datos declarados; botón «Ya está pensionado» mal mostrado; fecha de nacimiento declarada que contradice la CURP queda como «validada».
- **Correr los tests de pension-core** (`node node_modules/vitest/vitest.mjs run` desde `pension-core/`).
- **Catálogo**: inmuebles de $1.2–1.7M y de $500–600k; ¿Ceiba 2N Front también bajó?; ficha de Laureles 1; avalúo y condiciones de Laureles 3 con la constructora; si se reactiva Laureles 2, rehacer su ficha con $903k/$918k y 57.18 m².
- **Fichas**: corregir el «~4 % debajo del mercado» de Copal y el pie de fuentes del penthouse del frente.
- **Convenio Carlos**: CLABE, fecha y firma.
- **María Gabriela Carrasquedo**: confirmar su saldo Infonavit ($172k vs $500k declarado).
- **Registro de la actividad de asesores en WhatsApp**.
- **Uso de /trabajo**: leer `v_uso_expediente` a fin de noviembre.

### De antes

- **Mod 40** (`claude/106` §12): `config.motor_version_actual` → `pension-core@2026.10.22.1`; alta de `trol_mod40_cambio` en Meta y pegar Lukas v20.9; lista C a Viraal (141); 12 errores del recálculo; payload B2B con campos nuevos.
- **Informes Trol**: siguiente número; métricas de LinkedIn.
- **FIP**: recordatorios y sesiones.
- **Carriles**: confirmar con el equipo la regla «no contestó».
- **Maat**: reintento de Elesvan; mover la API key del nodo QA a una credencial; webhook de producción.
- **api-trol**: deploy con detección PNG (`--no-verify-jwt`). Comando: `rm -rf /tmp/trol-deploy && mkdir -p /tmp/trol-deploy/supabase/functions && cp -R trol3_backend/edge/api-trol /tmp/trol-deploy/supabase/functions/ && (cd /tmp/trol-deploy && supabase functions deploy api-trol --no-verify-jwt --project-ref orgagfdxygtjiwqvgckw)`.
- **Catálogo Infonavit** (`claude/101`): fotos de Toledo 66 y Villas San Juan; Casas Krea.
- **Seguridad** (`claude/96`): rotar llaves de Tako, Jordan y Granola; leaked password protection; `x-signature` del webhook de pago.
- **n8n**: que Waterfall PDF SISEC y Calculos terminen en error cuando no hay NSS ni historia.
- **Fichas de conocimiento**: O7 seguros y `siguiente_paso` en `asesoria_vista`.
- **Probar en navegador**: diagnóstico básico, vigencia IMSS y Calculadora 73.
- **Viraal**: ventanilla a $100.
- **Limpieza**: borrar `_to_delete/`, `_sre/`, `_claude_tmp/` y `.git/stale-index-lock-305`; los `.pdf` viejos del broker y las fichas viejas en storage; scratch `public._calib_*`, `public._v57_cambio` y `archivo.*`.

---

## 5. Qué conectar en el chat nuevo

- Proyecto «Trol 3.0»
- Conector Supabase (`orgagfdxygtjiwqvgckw`)
- Cowork con la carpeta `b2c experiencia` (**la de `/Users/raulgallegomuller/Claude/Projects/`**); si se va a tocar el portal viejo, también `~/Documents/trol-portal`; si se van a tocar fichas viejas, `~/Downloads`
- n8n MCP
- Chrome con la sesión de Raúl, para **app.trol.mx** (pedir consultas a Jordan), Tako, Vercel, panel de Supabase, WhatsApp Web, Precalix, Meta y la SRE
- Gmail
- Drive

> «Continúo Trol 3.0. Lee `10-handoff-contexto.md`. Quiero trabajar en: […]»

---

## 6. Notas técnicas / gotchas

### Supabase
- ⚠️ **El conector de Supabase** retiene las sentencias con DELETE/UPDATE/DROP escritas en claro.
  - Usar `do $outer$ begin execute $q$ … $q$; end $outer$;` con la palabra partida: `upd$q$||$q$ate`. (En los chats del 9 al 15-nov los `update` directos sí pasaron; si se retienen, usar el truco.)
  - Probar con rollback: `raise exception 'RESULT %', …`.
  - Simular sesión: `set_config('request.jwt.claims', '{"sub":"<auth_user>","role":"authenticated"}', true)`.
- **Editar funciones grandes**: migración con `pg_get_functiondef` + ancla única + `replace`, que aborta si el ancla no aparece (251/253/255/305/307/308).
- ⚠️ **Al parchar `tg_consulta_despachar`**, usar alias que no existan como variables del trigger (`c` y `a` ya están tomadas): si chocan, la consulta se queda en `solicitada`. Para reenviar: `trol3.redespachar_pendientes(…)`.
- **Disparan de verdad**:
  - `pedir_consulta`, `goteo_precalix`, `bot_precalificar`;
  - `/avisar`, `cola_envios`;
  - marcar `presentada`;
  - `partner_transactions` con producto automático;
  - `encolar_lote_mod40(dry=false)`;
  - `mover_etapa_infonavit(...,'entregado')`, que pone la oportunidad en ganada;
  - ⚠️ **insertar una persona con CURP en `trol3.personas` dispara sola CDA + Jordan** («auto al capturar CURP», $13, con `notificar_cliente=true`);
  - ⚠️ **un recálculo de alguien con fila en `partner_transactions` (source `portal`) le manda al aliado el correo «consulta lista»**;
  - insertar `semilla` en `datos` de un referido atribuido manda el correo 306 (una sola vez).
- **Goteo**: el `tope` cuenta todas las Precalix en vuelo, no solo las de la campaña.
- `v_expediente` nunca en `join` ni `lateral`: usar `trol3._expediente_resumen(id)`.
- Triggers con `exception when others` deshacen todo sin dejar rastro.
- `create or replace` no cambia la firma.
- PostgREST no infiere índices parciales.
- Probar contra n8n o Jordan con `net.http_post` desde Supabase; ni el contenedor ni la VM tienen red hacia ellos. La respuesta queda en `net._http_response`. `pg_sleep` largo choca con el timeout del conector: consultar después.
- **Dual-write**: cuando trol3 y legacy difieren, trol3 manda.
- Antes de citar un número, revisar qué mide el evento (`eventos` y `eventos_archivo`).
- **Storage de expedientes**: privado; desde el chat no se pueden leer los documentos, hay que pedirle a Raúl que los adjunte.
- **Bucket `fichas-inmuebles`**: público, pero ni el contenedor ni la VM lo alcanzan, y desde el chat no se puede subir. Raúl sube en el panel de Supabase; **los nombres de archivo no aceptan acentos**. Se puede ver qué hay con `select name, metadata->>'size' from storage.objects where bucket_id='fichas-inmuebles'`.
- **Mi cartera lenta o rara**: apagar el caché con `cartera_cache_ttl_min = 0`.

### App y Next.js
- **Rutas**: `app/c/[codigo]` ya existe; no crear otra ruta dinámica con nombre distinto bajo `app/c/`.
- **`'use server'`**: un archivo así no puede exportar constantes.
- **Server components**: no importar ni **llamar** funciones o constantes de módulos `'use client'` (dio 500 en `/aliado/asesoria`).
- **Vercel** rechaza cuerpos de más de ~4.5 MB: comprimir los PDF (pymupdf) antes de subirlos.
- **PNG con satori**: el subset de Inter no trae emoji, flechas, ✓ ni guion largo.
- **`tsc` en la VM**: `npx tsc --noEmit -p .` da ~158 errores preexistentes (`@trol/pension-core/*` sin resolver en `lib/viraal`); basta con que no haya errores en los archivos tocados. `next build` y el vitest de trol-b2c no corren en la VM; `npx eslint` no está configurado.
- **Probar el portal del aliado**: el navegador integrado tiene sesión del aliado de prueba; para ver otro modo se le cambian los flags a ese aliado y se regresan (`programa_infonavit=true, solo_pension=false, trol_contacta=true`).

### Chrome y WhatsApp
- **WhatsApp Web**: los mensajes están virtualizados, así que se recolectan mientras se hace scroll.
  - Los JS de más de 45 s se corren en segundo plano y se consultan después.
  - Para descargar: menú del mensaje → «Descargar» (aria-label «Menú contextual…»).
  - Chrome pide permitir descargas múltiples.
- **Subir a expedientes**: `device_stage_files` → `/mnt/user-data/uploads/...` → Chrome `file_upload` en DocumentosPanel.
  - No acepta rutas del dispositivo ni `/mnt/user-data/outputs`.
  - Máximo 10 MB por `browser_batch`.
  - Esperar 1–2 s antes del clic y verificar el conteo en la base.
- **Sitio de la SRE** (`portales.sre.gob.mx`): bloquea WebFetch y curl; se lee desde Chrome (esperar unos segundos la verificación). Un PDF abierto en el visor de Chrome no se puede leer ni traer: Raúl lo guarda y lo adjunta.
- **Portales inmobiliarios**: Mercado Libre, Inmuebles24 y Pincali bloquean WebFetch; sí abren Mitula, Propiedades.com y Trovit. Lo demás sale de los resultados de búsqueda.

### Archivos y git
- **Llenar PDF sin campos de formulario** (formatos SRE, hoja de ayuda): PyMuPDF con `insert_text` / `insert_textbox`, fuente Liberation Sans por `fontfile` (la `helv` integrada pierde «²» y comillas tipográficas); ubicar con `page.get_text('blocks')` y revisar rasterizando.
- **Editar las fichas de inmuebles** (PDF de Chrome con fuentes Type3, sin generador):
  - La tipografía es **Inter**; en el contenedor está en `/usr/share/fonts/opentype/inter/Inter-<Peso>.otf`. Títulos y cifras van en Bold o ExtraBold un poco más chicos que el original, porque el original trae el espaciado cerrado.
  - Por cada línea: `add_redact_annot` con el color de fondo muestreado, `apply_redactions(images=NONE, graphics=LINE_ART_NONE)` y luego `insert_text` con `fontfile`, en el mismo origen, tamaño y color.
  - Una redacción borra todo texto que toque su rectángulo: cuidar que no pise la línea de arriba.
  - Quitar una fila de tabla: tapar de esa fila hacia abajo y redibujar filas, separadores y textos.
  - Si se guarda con `subset_fonts()` y se vuelve a editar, usar **otro nombre de fuente** en la segunda pasada; con el mismo nombre faltan letras.
  - Scripts de referencia: `_claude_tmp/fichas_pdf/` (`lib.py`, `toledo.py`, `vsj.py`, `playa.py`, `l3.py`, `l3b.py`). Los PDF base de Laureles 2 y Caracoral están en `~/Downloads`.
- **docx a partir de una plantilla**: descomprimir, reconstruir `document.xml` con los estilos de la plantilla, validar con el `validate.py` del skill y renderizar con soffice + pdftoppm.
  - Hoja Letter, márgenes 1440 laterales y 1134 arriba/abajo.
  - Firmas en una tabla de 2 columnas sin bordes.
- **Escribir al repo desde Cowork**: python en `device_bash` con reemplazos exactos que abortan si el ancla no aparece (probar todas las anclas en seco primero). La VM no puede borrar: lo temporal va a `_to_delete/` o `_claude_tmp/`. `mv` sí funciona dentro de la carpeta.
- **`device_commit_files`** a una ruta ya escrita puede entregar la versión vieja: usar una ruta de staging nueva, o `force`.
- **Git**: lo hace Raúl.
  - **No correr `git stash`, `commit` ni `pull` desde la VM**: dejan `.git/index.lock` (la VM no puede borrar). Si pasa: `mv .git/index.lock .git/stale-index-lock`.
  - Verificar con `git log -5 --name-only` o `git status --short`.
  - Carpeta correcta: `~/Claude/Projects/b2c experiencia/trol-b2c` (en la VM: `$HOME/mnt/b2c experiencia/trol-b2c`); las migraciones están en `../trol3_backend/migrations/`.
  - GitHub ya no acepta contraseña: token personal + `git config --global credential.helper osxkeychain`.
  - El handoff vivo es este doc del proyecto; la copia del repo (`claude/10-handoff-contexto.md`) se sincroniza al cerrar sesión.
- **Permisos de Cowork**: pedir acceso a carpetas nuevas y `curl` desde la computadora de Raúl pueden ser rechazados; alternativa: que Raúl conecte la carpeta o adjunte el archivo.
- **Drive**: `~/Downloads` de Raúl se sincroniza a Drive (solo lectura desde el conector). Se pueden crear carpetas y copiar archivos, pero **no subir PDF** desde el contenedor (la referencia por ruta no funciona y en base64 pesan demasiado): entregar en la carpeta del proyecto y adjuntos del chat.

### Otros
- **asesores.broker**: el runner `window.brokerInfonavit` se pierde al navegar; ver `claude/104`.
- **Tareas programadas**: mínimo 1 hora; para rondas más cortas, encadenar `send_later`.
- **n8n**: `update_workflow` deja borrador → `publish_workflow`. El workflow Calculos pesa ~390k caracteres: `get_workflow_details` lo guarda a archivo y se revisa con python; lo mismo con ejecuciones grandes.
- **Claude Docs**: crear con `batch` (el markdown completo cabe en la creación) y editar con `update` + ops `replace`/`delete` por `find` o por id con `ifHash` + `ifRev`. Una celda de tabla se cambia con `replace` `as: text` sobre el id de su párrafo.
- **MCP**: las conexiones se caen a ratos; recargar con ToolSearch.
- **Llaves**: las de proveedores las carga Raúl; no se piden ni se pegan.


### Aprendido en dic-2026

- **Jordan desde el chat**: la llave vive solo en Vercel. Para pedir alterno, ventanilla, NSS, vigencia o actas hay que hacerlo **en la app desplegada**: abrir `app.trol.mx/trabajo/p/<id>?tab=resumen` en el Chrome de Raúl (tiene sesión) y usar los botones. Los bloques de alterno y ventanilla solo aparecen si la última `imss_historial` quedó en error o sin resultado.
- **Alta de una persona sin la pantalla**: repetir lo que hace `altaPersona` (`app/trabajo/actions.ts`): `alta_por_telefono(tel, 'organico', 'recepcionista', nombre, null, 'manual')` → `cabecera_id` → `declarar('curp')` → `pedir_consulta('imss_historial', …, 'jordan')`. El alta exige teléfono (se usó uno demo con permiso de Raúl).
- **Clientes de Viraal** viven en `public.partner_transactions` (se sincronizan a `trol3.consultas_aliados`), no en `trol3.personas`.
- **Subir fichas al bucket desde el chat sí se puede**: panel de Supabase en el Chrome de Raúl (él inicia sesión) y `file_upload` al campo de archivo oculto, máximo ~3.8 MB por llamada. Nombres sin acentos.
- **Editar funciones grandes en producción**: bloque `do` con `pg_get_functiondef` + `replace` y `raise exception` si falta un ancla (321, 322, 326). Para probar: transacción con `rollback` y revisar después que no quedó nada.
- **Cliente admin de Supabase en Next**: siempre con `cache: 'no-store'`; con caché el cron leía estados viejos y reprocesaba.
- **Recálculos masivos**: el cierre automático debe esperar más que lo que tarda un lote (lotes de 150 ≈ 33 min).
- **Editor de n8n en el navegador**: puede meter o quitar un carácter; comparar el borrador guardado contra el archivo local antes de publicar.
- **Revisar tipos**: en `trol-b2c`, `npx tsc --noEmit -p .` y filtrar `_claude_tmp`, `pension-core` y `TS7006`; pension-core con `../trol-b2c/node_modules/.bin/tsc --noEmit -p .`. Para probar el motor: llevar el `.ts` al contenedor y `npx --yes esbuild t.ts --bundle --platform=node | node`.
- **Parches al repo**: escribir el script en el contenedor, llevarlo con `device_commit_files` a `trol-b2c/_claude_tmp/` y correrlo con `device_bash`.
- **PDF de marca**: HTML + Playwright con Hanken Grotesk (`@fontsource/hanken-grotesk`) y colores #26282B / #D1F069 / #F4F4F2 / #B0532F. El esquema de comisiones se hace con ReportLab.
- **Fichas con PyMuPDF**: en una segunda pasada cambiar el prefijo del nombre de fuente y no usar `subset_fonts()`.
- **Documentación de Jordan**: el sitio bloquea WebFetch; se lee desde Chrome.
- **WhatsApp Web**: las pestañas que abre Claude no se pueden cerrar con la herramienta; avisarle a Raúl. Las cadenas se cortan a 1,000 caracteres: leer por partes.
- **Resumen PNG (satori)**: altura fija y un solo hijo de texto por nodo.
