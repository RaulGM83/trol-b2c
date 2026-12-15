-- 322 · Captura por asesores de un aliado (Fund Your Dreams, Raúl 15-dic-2026).
--
-- Un aliado con muchos asesores de venta (≈100) y UN solo acceso al portal. Sus asesores no entran
-- al portal: registran a sus prospectos en un formulario público (app.trol.mx/a/<codigo>) durante la
-- primera sesión de levantamiento de necesidades. El dueño de la cuenta ve en su portal quién
-- registró a cada prospecto y lo que el asesor capturó, y reparte.
--
-- Piezas:
--   1. aliados.captura_asesores           → enciende el formulario público para ese aliado.
--   2. referidos.asesor_aliado / captura  → quién lo registró y lo que declaró (NO verificado).
--   3. _alta_por_aliado_v2(p_aliado, …)   → el cuerpo de alta_por_aliado_v2, con el aliado por parámetro.
--      alta_por_aliado_v2 queda como envoltura con current_aliado_id(): misma firma, mismo resultado.
--   4. alta_por_asesor(p_codigo, …)       → la llama SÓLO la llave de servicio desde el formulario.
--   5. v_captura_aliado                   → lo que el aliado ve de la captura de sus asesores.
--
-- Lo capturado por el asesor (teléfono, si cotiza, saldo Infonavit, si ya usó su crédito, necesidad)
-- vive en referidos.captura y NO alimenta el expediente ni el motor: es dicho del asesor. El teléfono
-- tampoco entra a contactos cuando trol_contacta = false (el cliente es del aliado; Trol no le escribe).

alter table trol3.aliados   add column if not exists captura_asesores boolean not null default false;
alter table trol3.referidos add column if not exists asesor_aliado text;
alter table trol3.referidos add column if not exists captura jsonb;
create index if not exists referidos_asesor_aliado_idx on trol3.referidos (aliado_id, asesor_aliado) where asesor_aliado is not null;

comment on column trol3.aliados.captura_asesores is '322 · true = sus asesores registran prospectos en el formulario público /a/<codigo>.';
comment on column trol3.referidos.asesor_aliado is '322 · Asesor del aliado que registró al prospecto (texto libre del formulario).';
comment on column trol3.referidos.captura is '322 · Lo que declaró el asesor en la primera sesión: telefono, necesidad, cotiza, saldo_infonavit, uso_infonavit. No verificado.';

-- 3 · El cuerpo de alta_por_aliado_v2 con el aliado por parámetro. Idéntico al de 305 salvo la primera línea.
create or replace function trol3._alta_por_aliado_v2(p_aliado uuid, p_nombre text, p_curp text default null, p_nss text default null, p_tel text default null, p_consentimiento text default null)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'trol3', 'public'
as $function$
declare v_aliado uuid; v_nombre text; v_curp text; v_nss text; t10 text; pid uuid; nueva boolean := false;
        v_otra uuid; v_suya text; cod text; v_ref uuid; v_disp int; v_prog boolean; v_precliente boolean; v_solo boolean; v_contacta boolean;
begin
  v_aliado := p_aliado;
  if v_aliado is null then raise exception 'no_autorizado'; end if;
  if coalesce(btrim(coalesce(p_consentimiento, '')), '') = '' then raise exception 'falta_consentimiento'; end if;

  v_nombre := nullif(btrim(coalesce(p_nombre, '')), '');
  if v_nombre is null or length(v_nombre) < 3 then raise exception 'falta_nombre'; end if;

  v_curp := nullif(upper(btrim(coalesce(p_curp, ''))), '');
  if v_curp is not null and v_curp !~ '^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[0-9A-Z]{2}$' then raise exception 'curp_invalida'; end if;
  v_nss := nullif(regexp_replace(coalesce(p_nss, ''), '\D', '', 'g'), '');
  if v_nss is not null and v_nss !~ '^\d{11}$' then raise exception 'nss_invalido'; end if;
  if v_curp is null and v_nss is null then raise exception 'falta_curp_o_nss'; end if;

  t10 := nullif(trol3.tel10(coalesce(p_tel, '')), '');
  if t10 is not null and length(t10) < 10 then raise exception 'telefono_invalido'; end if;
  v_precliente := t10 is null;

  select programa_infonavit, solo_pension, trol_contacta into v_prog, v_solo, v_contacta from trol3.aliados where id = v_aliado and activo;
  if v_prog is null then raise exception 'no_autorizado'; end if;
  -- 305 · solo pensión: sin CURP no hay consulta IMSS. Trol no contacta: el teléfono no se guarda y queda precliente.
  if v_solo and v_curp is null then raise exception 'curp_invalida'; end if;
  if not v_contacta then t10 := null; v_precliente := true; end if;

  v_disp := trol3.creditos_disponibles_aliado(v_aliado);
  if v_disp < 1 then raise exception 'sin_creditos'; end if;

  perform pg_advisory_xact_lock(hashtext('trol3:alta:' || coalesce(t10, v_curp, v_nss)));

  pid := case when t10 is not null then trol3.persona_por_telefono(t10) end;
  if v_curp is not null then
    select id into v_otra from trol3.personas where curp = v_curp and merged_into is null limit 1;
    if v_otra is not null and pid is not null and v_otra <> pid then raise exception 'curp_de_otra_persona'; end if;
    pid := coalesce(pid, v_otra);
  end if;
  if v_nss is not null then
    select id into v_otra from trol3.personas where nss = v_nss and merged_into is null limit 1;
    if v_otra is not null and pid is not null and v_otra <> pid then raise exception 'nss_de_otra_persona'; end if;
    pid := coalesce(pid, v_otra);
  end if;
  if pid is not null then
    select curp into v_suya from trol3.personas where id = pid;
    if v_curp is not null and v_suya is not null and v_suya <> v_curp then raise exception 'telefono_de_otra_persona'; end if;
    select nss into v_suya from trol3.personas where id = pid;
    if v_nss is not null and v_suya is not null and v_suya <> v_nss then raise exception 'nss_de_otra_persona'; end if;
  end if;

  if pid is null then
    select ci.codigo into cod from trol3.codigos_invitacion ci where ci.aliado_id = v_aliado order by ci.activo desc, ci.created_at limit 1;
    insert into trol3.personas (nombre, curp, nss, canal_origen, campania_origen, codigo_origen, etapa)
    values (v_nombre, v_curp, v_nss, 'aliado', cod, cod, case when v_precliente then 'precliente' else 'nuevo' end)
    returning id into pid;
    if t10 is not null then
      insert into trol3.contactos (persona_id, tipo, valor, normalizado, principal) values (pid, 'telefono', t10, t10, true);
    end if;
    nueva := true;
  else
    update trol3.personas set nombre = coalesce(nombre, v_nombre), curp = coalesce(curp, v_curp), nss = coalesce(nss, v_nss) where id = pid;
    if t10 is not null and not exists (select 1 from trol3.contactos c where c.persona_id = pid and c.tipo = 'telefono' and c.normalizado = t10) then
      insert into trol3.contactos (persona_id, tipo, valor, normalizado, principal)
      values (pid, 'telefono', t10, t10, not exists (select 1 from trol3.contactos c where c.persona_id = pid and c.tipo = 'telefono'));
    end if;
    v_precliente := (select etapa = 'precliente' from trol3.personas where id = pid);
  end if;

  v_ref := trol3.registrar_referido(v_aliado, pid, 'alta_manual');
  update trol3.referidos
     set consentimiento_texto = btrim(p_consentimiento),
         consentimiento_en = coalesce(consentimiento_en, now()),
         pide_infonavit_en = case when v_solo then pide_infonavit_en else coalesce(pide_infonavit_en, now()) end,
         cobra_consulta = case when nueva then true else cobra_consulta end
   where id = v_ref;

  if not nueva and v_precliente and t10 is not null then
    update trol3.personas set etapa = 'nuevo' where id = pid;
    perform trol3.asignar_cabecera_por_referido(v_ref);
    update trol3.tareas set estado = 'hecha', hecha_en = now(), nota_cierre = 'Llegó el teléfono en una nueva alta del aliado.'
     where origen = 'aliado_precliente' and persona_id = pid and estado = 'pendiente';
    v_precliente := false;
  end if;

  perform trol3.emitir_evento(pid, 'alta_por_aliado', 'aliado', null,
    jsonb_build_object('aliado_id', v_aliado, 'nueva', nueva, 'con_curp', v_curp is not null, 'con_nss', v_nss is not null,
                       'precliente', v_precliente, 'v2', true));

  return jsonb_build_object('persona_id', pid, 'nueva', nueva, 'referido_id', v_ref, 'curp', v_curp, 'nss', v_nss,
    'precliente', v_precliente, 'estado', (select estado from trol3.referidos where id = v_ref),
    'creditos_disponibles', trol3.creditos_disponibles_aliado(v_aliado));
end $function$;

-- Candado: el cuerpo nuevo tiene que ser el de producción, palabra por palabra, salvo de dónde sale el aliado.
-- Si alguien cambió alta_por_aliado_v2 después de 305, esta migración se detiene aquí en vez de pisarlo.
do $$
declare v_viejo text; v_nuevo text; norm text := '\s+';
begin
  select prosrc into v_viejo from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'trol3' and p.proname = 'alta_por_aliado_v2';
  select prosrc into v_nuevo from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'trol3' and p.proname = '_alta_por_aliado_v2';
  if v_viejo like '%_alta_por_aliado_v2%' then return; end if; -- ya migrado: nada que comparar
  if regexp_replace(replace(v_viejo, 'v_aliado := trol3.current_aliado_id();', 'v_aliado := p_aliado;'), norm, ' ', 'g')
     is distinct from regexp_replace(v_nuevo, norm, ' ', 'g') then
    raise exception '322: el cuerpo de _alta_por_aliado_v2 no coincide con alta_por_aliado_v2 en producción';
  end if;
end $$;

revoke all on function trol3._alta_por_aliado_v2(uuid, text, text, text, text, text) from public, anon, authenticated;

create or replace function trol3.alta_por_aliado_v2(p_nombre text, p_curp text default null, p_nss text default null, p_tel text default null, p_consentimiento text default null)
 returns jsonb
 language sql
 security definer
 set search_path to 'trol3', 'public'
as $function$
  select trol3._alta_por_aliado_v2(trol3.current_aliado_id(), p_nombre, p_curp, p_nss, p_tel, p_consentimiento);
$function$;

-- 4 · Alta desde el formulario público del aliado. El código hace de llave; el tope por hora evita
-- que alguien con la liga vacíe los créditos del aliado.
create or replace function trol3.alta_por_asesor(p_codigo text, p_asesor text, p_nombre text, p_curp text default null, p_nss text default null, p_tel text default null, p_consentimiento text default null, p_captura jsonb default '{}'::jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'trol3', 'public'
as $function$
declare v_aliado uuid; v_asesor text; v_r jsonb; v_n int; v_tel text; v_cap jsonb; v_saldo numeric;
begin
  select a.id into v_aliado
    from trol3.codigos_invitacion ci join trol3.aliados a on a.id = ci.aliado_id
   where ci.codigo = lower(btrim(coalesce(p_codigo, ''))) and ci.activo and a.activo and a.captura_asesores
   limit 1;
  if v_aliado is null then raise exception 'codigo_invalido'; end if;

  v_asesor := nullif(btrim(regexp_replace(coalesce(p_asesor, ''), '\s+', ' ', 'g')), '');
  if v_asesor is null or length(v_asesor) < 3 then raise exception 'falta_asesor'; end if;

  select count(*) into v_n from trol3.referidos
   where aliado_id = v_aliado and asesor_aliado is not null and creado_en > now() - interval '1 hour';
  if v_n >= 120 then raise exception 'demasiadas_altas'; end if;

  v_tel := nullif(trol3.tel10(coalesce(p_tel, '')), '');
  if v_tel is not null and length(v_tel) <> 10 then raise exception 'telefono_invalido'; end if;

  v_r := trol3._alta_por_aliado_v2(v_aliado, p_nombre, p_curp, p_nss, p_tel, p_consentimiento);

  -- Sólo lo que el formulario sabe capturar; lo demás se descarta.
  begin v_saldo := nullif(p_captura->>'saldo_infonavit', '')::numeric; exception when others then v_saldo := null; end;
  if v_saldo is not null and (v_saldo < 0 or v_saldo > 50000000) then v_saldo := null; end if;
  v_cap := jsonb_strip_nulls(jsonb_build_object(
    'telefono', v_tel,
    'necesidad', nullif(left(btrim(coalesce(p_captura->>'necesidad', '')), 600), ''),
    'cotiza', case when jsonb_typeof(p_captura->'cotiza') = 'boolean' then (p_captura->>'cotiza')::boolean end,
    'saldo_infonavit', v_saldo,
    'uso_infonavit', case when jsonb_typeof(p_captura->'uso_infonavit') = 'boolean' then (p_captura->>'uso_infonavit')::boolean end));

  -- El primer asesor manda (misma regla que entre aliados); lo capturado se suma.
  update trol3.referidos
     set asesor_aliado = coalesce(asesor_aliado, left(v_asesor, 80)),
         captura = coalesce(captura, '{}'::jsonb) || v_cap
   where id = (v_r->>'referido_id')::uuid;

  return v_r || jsonb_build_object('asesor', (select asesor_aliado from trol3.referidos where id = (v_r->>'referido_id')::uuid));
end $function$;

revoke all on function trol3.alta_por_asesor(text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function trol3.alta_por_asesor(text, text, text, text, text, text, text, jsonb) to service_role;

-- 5 · Lo que el aliado ve de la captura. Corre con permisos del dueño y trae su propio filtro
-- (misma frontera que v_referidos_aliado: el where es lo único que separa a un aliado de otro).
create or replace view trol3.v_captura_aliado as
select r.id as referido_id, r.persona_id, r.asesor_aliado, r.captura, r.creado_en
  from trol3.referidos r
 where r.aliado_id = trol3.current_aliado_id()
   and r.asesor_aliado is not null;
revoke all on trol3.v_captura_aliado from anon;
grant select on trol3.v_captura_aliado to authenticated, service_role;

-- v_aliado_yo: la columna nueva va al final (create or replace no permite reordenar).
create or replace view trol3.v_aliado_yo as
 select id, nombre, empresa, email, telefono, tipo, comision_pct, activo,
    ( select ci.codigo from trol3.codigos_invitacion ci where ci.aliado_id = a.id order by ci.activo desc, ci.created_at limit 1) as codigo,
    programa_infonavit, comision_infonavit,
    ( select p.balance_credits from public.partners p where p.id = a.partner_id) as creditos,
    partner_id is not null as tiene_wallet,
    solo_pension, trol_contacta,
    captura_asesores
   from trol3.aliados a
  where id = trol3.current_aliado_id();

-- Primer aliado con captura por asesores.
update trol3.aliados set captura_asesores = true where id = 'ac0504d9-cf92-4a6e-8097-2898b257d1fa';
