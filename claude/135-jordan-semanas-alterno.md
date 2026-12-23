# 135 · Jordan "Semanas Alterno": antes de ventanilla

23-dic-2026 · migración 326 · commit 326

## Qué es
Servicio de Jordan que entrega el reporte oficial de semanas (PDF con detalle de movimientos) **sólo con la CURP**.
Docs: `api.jordan-digital.com/api/v1/docs/semanas-alterno`. Según Jordan trae cerca del 40% de los casos.

- `POST /semanas-alterno {curp, webhook_url, external_id}` → `{id, status: processing}`
- `GET /semanas-alterno/{id}` → `processing | completed | failed` (+ `semanas_cotizadas`, `error`)
- `GET /semanas-alterno/{id}/pdf`
- 4 créditos ($52), **sólo si entrega**. Una en proceso por CURP (409), tope de simultáneas (429), "ya consultada hoy".

## Decisión de Raúl
Va **antes de ventanilla**. Si falla, la cadena sigue sola: ventanilla si hay NSS; si no, búsqueda de NSS y luego ventanilla.

## Cómo quedó
- Base: proveedor `jordan_alterno` ($52), tipo de consulta `imss_alterno`, candado de una en curso por persona
  (`alterno_en_curso`), fuera del cierre a los 10 min, y `reclamar_cadena_ventanilla` acepta alternos.
- App: `crearAlterno / verAlterno / pdfAlterno` en `lib/jordan/client.ts`; cierre en `sincronizarConsultaJordan`
  (webhook `/api/jordan/alterno`, cron cada 10 min y botón Revisar); acción `pedirAlterno`; bloque `AlternoBloque`
  en el expediente, arriba de ventanilla, visible cuando la consulta automática quedó en error o sin resultado.
- Al entregar: el PDF se guarda como `constancia_semanas` y se manda al mismo lector que la constancia de ventanilla.
- Al fallar: sin cobro. No sigue a ventanilla cuando el motivo es que la CURP no está en el IMSS, no tiene semanas
  o está mal escrita. La casilla "si falla, mandar sola a ventanilla" viene marcada y el asesor puede quitarla.

## Pendiente
- Primera prueba real (Raúl Alba, AAGR631223HDFLNL03): confirmar que el lector entiende el PDF del alterno.
  Si no lo entiende, las semanas quedan en `resultado.semanas_cotizadas` de la consulta y el PDF en Documentos.
- Sólo lo dispara el asesor. No sale automático para bot, aliados ni campañas.
- La llave de Jordan vive sólo en Vercel: no se puede probar desde local.
