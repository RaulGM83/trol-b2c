# 134 — Captura por asesores de un aliado (Fund Your Dreams)

**Fecha:** 15 dic 2026 · **Migración:** 322 (aplicada; archivo en `trol3_backend/migrations/20261215_322_captura_asesores_aliado.sql`) · **Código:** sin commit (lo hace Raúl)

## Qué es

Julio Lozoya (Fund Your Dreams) tiene **un** acceso al portal de aliados y unos **100 asesores** de venta consultiva. Los asesores no entran al portal: registran a sus prospectos en un formulario público durante la primera sesión de levantamiento de necesidades. Trol prepara la propuesta en 24 horas, Julio la ve en su portal y la reparte; **el asesor la presenta** (Trol acompaña las primeras).

## El aliado

| | |
|---|---|
| Aliado | Julio Lozoya · Fund Your Dreams · `ac0504d9-cf92-4a6e-8097-2898b257d1fa` |
| Acceso | `app.trol.mx/aliado/entrar` con juliolozoya@gmail.com |
| Código | `fyd-ac05` → formulario `app.trol.mx/a/fyd-ac05` (`/i/fyd-ac05` redirige ahí) |
| Productos | Pensión + Infonavit · 200 créditos iniciales (partner `fund_your_dreams`) |
| Cliente | Del aliado: `trol_contacta = false` |
| Comisión | 20% pensiones · Infonavit $25,000 fijos con ajuste manual por operación (referencia: esquema de distribuidores enviado a Networth; los rangos por valor NO están en el sistema) |
| Cabecera | Raúl |

## Decisiones

1. **Una liga para todos los asesores, con campo "asesor".** No hay usuario ni liga por asesor: sólo Julio ve resultados. Si algún día los asesores deben ver lo suyo, es otro modelo (roles en el portal).
2. **Lo que el asesor declara no es dato del expediente.** Teléfono, si cotiza, saldo Infonavit, si ya usó su crédito y necesidad viven en `referidos.captura` (jsonb). No alimentan el motor; lo verificado llega con las consultas.
3. **El teléfono no entra a `contactos`** (Trol no contacta). Se guarda en la captura para que Julio lo tenga.
4. **El primer asesor manda.** Si otro asesor registra a la misma persona, el asesor no cambia; lo capturado se suma.
5. **`trol_contacta = false` ya no implica "sin comisiones".** El portal enseña "Por pagarte / Ya pagado" si `trol_contacta` **o** `captura_asesores`.

## Formulario (`/a/<codigo>`)

- **Obligatorios:** asesor (se recuerda en el navegador), nombre, celular, CURP, autorización del prospecto.
- **Opcionales:** NSS, cotiza hoy (sí/no/no sé), saldo Infonavit que conoce, ya usó su crédito (sí/no/no sé), necesidad.
- Sólo existe para aliados con `aliados.captura_asesores`; otro código da 404.
- Nunca pide contraseñas de Mi Cuenta Infonavit.

## Piezas

| Pieza | Dónde |
|---|---|
| `aliados.captura_asesores`, `referidos.asesor_aliado`, `referidos.captura` | 322 |
| `_alta_por_aliado_v2(p_aliado, …)` — cuerpo de la v2 con el aliado por parámetro; `alta_por_aliado_v2` es envoltura | 322 (con candado: la migración compara el cuerpo contra producción antes de reemplazar) |
| `alta_por_asesor(p_codigo, p_asesor, …, p_captura)` — sólo `service_role`; tope de 120 altas por hora por aliado | 322 |
| `v_captura_aliado` — filtro por `current_aliado_id()`; `v_aliado_yo` + `captura_asesores` | 322 |
| Formulario público | `app/a/[codigo]/{page,form,actions}.tsx` |
| Consultas IMSS/Infonavit compartidas | `lib/aliado/consultas.ts` (salió de `app/aliado/actions.ts`) |
| Portal: chip y filtro por asesor, bloque "Registrado por", liga con QR | `components/trol3/ClientesAliado.tsx`, `LigaAsesores.tsx`, `app/aliado/(dentro)/page.tsx` |
| `/i/<codigo>` redirige a `/a/<codigo>` si el aliado tiene captura | `app/i/[codigo]/route.ts` |

## Riesgos y pendientes

- **La liga es la llave.** Quien la tenga puede registrar y consumir créditos de Julio (1 por persona al primer resultado). Mitigación: tope por hora y trampa para robots. Si se filtra: desactivar el código y generar otro.
- **Probado:** la función en base (alta, segundo asesor, código ajeno, asesor vacío) dentro de una transacción revertida; tipos de TypeScript limpios en los archivos tocados. **No probado en navegador**: el formulario y el portal de Julio hay que verlos tras el deploy.
- `/trabajo` (equipo Trol) todavía no enseña el asesor ni la captura; hoy se consulta en `referidos`.
- Rangos de comisión Infonavit por valor de escrituración (esquema Networth): pendientes de construir.
- Sin exportación a CSV para repartir; Julio filtra por asesor en pantalla.
