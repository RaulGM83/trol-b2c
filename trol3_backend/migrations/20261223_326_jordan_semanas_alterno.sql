-- 326 · Jordan "Semanas Alterno" (CURP → semanas + reporte PDF) · 23-dic-2026.
-- Decisión de Raúl: va ANTES de ventanilla. Sólo CURP, 4 créditos ($52) y sólo se cobra si entrega;
-- si falla, la cadena sigue sola a ventanilla (buscando antes el NSS si hace falta).
--
-- · proveedores: `jordan_alterno` a $52 (4 créditos).
-- · pedir_consulta: tipo `imss_alterno` → proveedor `jordan_alterno`; una en curso por persona (`alterno_en_curso`).
-- · cerrar_consultas_colgadas: `imss_alterno` queda fuera del cierre a los 10 min (lo cierra Jordan/cron).
-- · reclamar_cadena_ventanilla: también reclama desde una `imss_alterno` fallida.
-- Las funciones se editan con replace() sobre la definición vigente, verificando cada ancla.

insert into trol3.proveedores (codigo, nombre, costo_unitario, compromiso_mensual, activo, config)
values ('jordan_alterno', 'Jordan · semanas alterno (por CURP)', 52, 0, true, '{"tipo":"imss_alterno","creditos":4}'::jsonb)
on conflict (codigo) do nothing;

do $mig$
declare d text; n text;
begin
  -- pedir_consulta
  d := pg_get_functiondef('trol3.pedir_consulta(uuid,text,trol3.actor_tipo,uuid,text,boolean,text,boolean,text)'::regprocedure);
  n := d;
  if position($a$if p_tipo in ('imss_ventanilla','vigencia_imss') and exists$a$ in n) = 0 then raise exception 'ancla 1'; end if;
  n := replace(n, $a$if p_tipo in ('imss_ventanilla','vigencia_imss') and exists$a$, $a$if p_tipo in ('imss_ventanilla','vigencia_imss','imss_alterno') and exists$a$);
  if position($a$case p_tipo when 'imss_ventanilla' then 'ventanilla_en_curso' else 'vigencia_en_curso' end$a$ in n) = 0 then raise exception 'ancla 2'; end if;
  n := replace(n, $a$case p_tipo when 'imss_ventanilla' then 'ventanilla_en_curso' else 'vigencia_en_curso' end$a$, $a$case p_tipo when 'imss_ventanilla' then 'ventanilla_en_curso' when 'imss_alterno' then 'alterno_en_curso' else 'vigencia_en_curso' end$a$);
  if position($a$    when 'nss_imss'        then 'jordan_nss'$a$ in n) = 0 then raise exception 'ancla 3'; end if;
  n := replace(n, $a$    when 'nss_imss'        then 'jordan_nss'$a$, $a$    when 'nss_imss'        then 'jordan_nss'
    when 'imss_alterno'    then 'jordan_alterno'$a$);
  execute n;

  -- cerrar_consultas_colgadas
  d := pg_get_functiondef('trol3.cerrar_consultas_colgadas(integer)'::regprocedure);
  if position($a$not in ('imss_ventanilla','acta','nss_imss')$a$ in d) = 0 then raise exception 'ancla 4'; end if;
  execute replace(d, $a$not in ('imss_ventanilla','acta','nss_imss')$a$, $a$not in ('imss_ventanilla','acta','nss_imss','imss_alterno')$a$);

  -- reclamar_cadena_ventanilla
  d := pg_get_functiondef('trol3.reclamar_cadena_ventanilla(uuid)'::regprocedure);
  if position($a$tipo = 'nss_imss' and$a$ in d) = 0 then raise exception 'ancla 5'; end if;
  execute replace(d, $a$tipo = 'nss_imss' and$a$, $a$tipo in ('nss_imss','imss_alterno') and$a$);
end $mig$;
