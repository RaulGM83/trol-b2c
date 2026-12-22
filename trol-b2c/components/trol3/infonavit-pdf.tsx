// Propuesta Infonavit en dos formatos: `resumen` (1 página, la historia en 5 actos) y
// `extendido` (portada narrativa + detalle financiero). Spec: narrativa v2 del 28-ago-2026.
//
// GUARDARRAILES (Producto_Infonavit_Contexto.md §7) — este documento se le entrega al cliente:
//  · Nunca el costo del aliado, su comisión ni el PnL interno. (La nota "cómo cobramos" dice
//    que nos paga el desarrollador, sin montos: transparencia sin abrir el PnL.)
//  · Nunca opinión institucional sobre Infonavit.
//  · Nunca comparativos de inmuebles más baratos.
//  · Los supuestos van marcados como supuestos, y el contrafactual honesto va completo.
//  · Se habla sólo de lo que aplica: si no hay crédito, no se explica el crédito.
//  · La plusvalía NUNCA lleva cifra en la narrativa: la tasa va como nota al pie y los montos
//    solo en el detalle. No se promete renta inmediata: "se pone en renta".
import { Document, Font, Image, Link, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { derivar } from '@/lib/infonavit/derivar';
import type { Any } from '@/lib/trol3/server';
import { LOGO_TROL_BLANCO, LOGO_TROL_RATIO } from '@/lib/marca/logo';

// Dos cosas distintas, las dos meten guiones donde no van:
//
// 1. La partición de palabras al final del renglón ("crédi-to"). Se apaga aquí.
// 2. La COSTURA entre dos pedazos contiguos de texto dentro de un mismo <Text>.
//    react-pdf tokeniza por pedazo, así que si la costura no tiene espacio
//    —"$343,374" pegado a ")" o a ","— la trata como un punto de partición
//    válido y puede imprimir el guion ahí. Sobre una cifra eso se lee como un
//    signo de menos, en el documento de un cliente. El callback NO lo evita:
//    el corte no lo decide el hyphenador, lo decide el límite entre pedazos.
//    Por eso, donde una cifra queda pegada a un paréntesis o a una coma, la
//    frase se arma completa en JS y se pasa como UN solo hijo.
Font.registerHyphenationCallback((palabra) => [palabra]);

const DARK = '#26282B', LIME = '#D1F069', GRAY = '#8A8D91', CREAM = '#F4F4F2', RED = '#B0532F', NEG = '#D9A08C';
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

const mx = (n: Any, signed = false) => {
  const v = Number(n);
  if (n == null || Number.isNaN(v)) return '—';
  const t = '$' + Math.abs(Math.round(v)).toLocaleString('es-MX');
  return v < 0 ? `(${t})` : (signed && v > 0 ? '+' : '') + t;
};
// Narrativa: redondeado a miles ("los números exactos van en el detalle").
const mxMiles = (n: Any) => {
  const v = Number(n);
  if (n == null || Number.isNaN(v)) return '—';
  return '$' + (Math.round(Math.abs(v) / 1000) * 1000).toLocaleString('es-MX');
};
const pc = (n: Any, d = 1) => (n == null || Number.isNaN(Number(n)) ? '—' : (Number(n) * 100).toFixed(d) + '%');
const anios = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', '.'));
// Si el esquema genera menos que esto contra no hacer nada, la narrativa del resumen cambia a
// liquidez (el detalle del extendido siempre trae la comparación completa). Decisión 28-ago.
const UMBRAL_VENTAJA = 70000;

const s = StyleSheet.create({
  page: { paddingTop: 0, paddingBottom: 46, paddingHorizontal: 0, fontSize: 9, color: DARK, fontFamily: 'Helvetica' },
  band: { backgroundColor: DARK, paddingHorizontal: 46, paddingVertical: 14 },
  bandChica: { backgroundColor: DARK, paddingHorizontal: 46, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  // Brandbook: nunca recolorear, rotar ni deformar. El ratio mantiene la proporción.
  logoBanda: { height: 34, width: 34 * LOGO_TROL_RATIO },
  logoChico: { height: 18, width: 18 * LOGO_TROL_RATIO },
  logoPie: { height: 13, width: 13 * LOGO_TROL_RATIO },
  bandTitle: { fontSize: 13, fontWeight: 700, color: '#fff', marginTop: 10 },
  bandSub: { fontSize: 8.8, color: '#C9CCD0', marginTop: 3 },
  bandLime: { fontSize: 9.5, fontWeight: 700, color: LIME, marginTop: 5 },
  body: { paddingHorizontal: 46, paddingTop: 13 },
  secTitle: { fontSize: 10, fontWeight: 700, textTransform: 'uppercase', marginBottom: 3 },
  secRule: { width: 30, height: 2, backgroundColor: LIME, marginBottom: 7 },
  two: { flexDirection: 'row', gap: 26 },
  col: { flex: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2.2 },
  lbl: { color: GRAY, fontSize: 8.8, flex: 1, paddingRight: 8 },
  val: { fontWeight: 700, fontSize: 8.8 },
  thead: { flexDirection: 'row', backgroundColor: DARK, paddingVertical: 4, paddingHorizontal: 6 },
  th: { color: '#fff', fontSize: 8.4, fontWeight: 700 },
  tr: { flexDirection: 'row', paddingVertical: 4, paddingHorizontal: 6 },
  td: { fontSize: 8.8 },
  barTrack: { flexDirection: 'row', alignItems: 'center', height: 8, width: 120 },
  cajaOscura: { backgroundColor: DARK, paddingVertical: 7, paddingHorizontal: 10, marginTop: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cajaLime: { color: LIME, fontSize: 11, fontWeight: 700 },
  cajaNota: { color: '#fff', fontSize: 8.2 },
  sup: { color: GRAY, fontSize: 7.5, marginBottom: 2.5, lineHeight: 1.3 },
  foot: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 40, backgroundColor: DARK, paddingHorizontal: 46, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  // ---- narrativa ----
  actoTxt: { fontSize: 10, lineHeight: 1.45 },
  numGrande: { fontSize: 24, fontWeight: 700, marginTop: 2, marginBottom: 2 },
  tarjetas: { flexDirection: 'row', gap: 8, marginTop: 2 },
  tarjeta: { backgroundColor: CREAM, padding: 10, flex: 1 },
  tarjetaOscura: { backgroundColor: DARK, padding: 10, flex: 1, justifyContent: 'center' },
  tarLbl: { fontSize: 7.6, fontWeight: 700, color: GRAY, letterSpacing: 0.6, marginBottom: 4 },
  tarNum: { fontSize: 16, fontWeight: 700 },
  tarSub: { fontSize: 8.2, color: GRAY, marginTop: 2, lineHeight: 1.3 },
  lado: { flexDirection: 'row', marginTop: 4, alignItems: 'flex-start' },
  ladoPunto: { width: 5, height: 5, backgroundColor: LIME, marginTop: 3, marginRight: 6 },
  ladoTxt: { fontSize: 8.6, lineHeight: 1.35, flex: 1 },
  tarTxt: { fontSize: 8.6, lineHeight: 1.35 },
  suma: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 1.6 },
  sumaLbl: { fontSize: 8.6, color: GRAY, flex: 1, paddingRight: 8 },
  sumaVal: { fontSize: 8.6, fontWeight: 700 },
  sumaTotal: { borderTopWidth: 0.7, borderTopColor: '#C9CCD0', marginTop: 2, paddingTop: 2.5 },
  cajaComparar: { backgroundColor: CREAM, padding: 12, marginTop: 2, flexDirection: 'row', alignItems: 'center', gap: 14 },
  pasos: { flexDirection: 'row', gap: 14, marginTop: 3, marginBottom: 6 },
  pasoNum: { fontSize: 13, fontWeight: 700, color: GRAY },
  pasoTxt: { fontSize: 8.6, lineHeight: 1.3 },
  mapa: { borderTopWidth: 0.8, borderTopColor: '#C9CCD0', marginTop: 10, paddingTop: 7 },
});

function Sec({ t }: { t: string }) {
  return <View><Text style={s.secTitle}>{t}</Text><View style={s.secRule} /></View>;
}
function Row({ l, v, fuerte }: { l: string; v: string; fuerte?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={[s.lbl, fuerte ? { color: DARK, fontWeight: 700 } : {}]}>{l}</Text>
      <Text style={s.val}>{v}</Text>
    </View>
  );
}

function Banda({ a, d }: { a: Any; d: ReturnType<typeof derivar> }) {
  return (
    <View style={s.band}>
      <Image src={LOGO_TROL_BLANCO} style={s.logoBanda} />
      <Text style={s.bandTitle}>Tu ahorro de vivienda, puesto a trabajar</Text>
      <Text style={s.bandSub}>{a.clienteNombre ?? ''}{a.cotitularNombre ? ` y ${a.cotitularNombre}` : ''}</Text>
      <Text style={s.bandSub}>
        {d.conyugal ? 'Crédito conyugal Infonavit' : 'Propuesta Infonavit'}   |   {MESES[d.hoy.getMonth()]} {d.hoy.getFullYear()}
      </Text>
      <Text style={s.bandLime}>{d.desarrollo}{d.zona ? ` · ${d.zona}` : ''}</Text>
    </View>
  );
}

function BandaChica({ a, t }: { a: Any; t: string }) {
  return (
    <View style={s.bandChica}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Image src={LOGO_TROL_BLANCO} style={s.logoChico} />
        <Text style={{ fontSize: 10, fontWeight: 700, color: '#fff' }}>{t}</Text>
      </View>
      <Text style={{ fontSize: 8.2, color: '#C9CCD0' }}>{a.clienteNombre ?? ''}</Text>
    </View>
  );
}

function Pie({ a }: { a: Any }) {
  return (
    <View style={s.foot} fixed>
      <Image src={LOGO_TROL_BLANCO} style={s.logoPie} />
      <Text style={{ fontSize: 7.5, color: '#C9CCD0' }}>
        Propuesta personalizada{a.miembro ? `  |  Preparada por ${a.miembro}` : ''}  |  Vigencia 30 días
      </Text>
    </View>
  );
}

/* ------------------------------- La historia (5 actos) ------------------------------- */

function PaginaNarrativa({ a, d, extendido }: { a: Any; d: ReturnType<typeof derivar>; extendido: boolean }) {
  const aprox = a.saldoSinConfirmar ? 'alrededor de ' : '';
  return (
    <Page size="LETTER" style={s.page}>
      <Banda a={a} d={d} />
      <View style={s.body}>
        <Sec t="Tu ahorro, hoy" />
        <Text style={s.numGrande}>{mxMiles(d.ssvTotal)}</Text>
        <Text style={s.actoTxt}>
          Eso tienes {aprox}ahorrado en tu Subcuenta de Vivienda del Infonavit. Es dinero tuyo, pero hoy está
          detenido: gana poco{d.rescate ? ' y, si te pensionas por la Ley del 73, una parte se usaría para financiar tu pensión en lugar de llegar a tu bolsillo' : ''}.
        </Text>

        <View style={{ height: 11 }} />
        <Sec t="La propuesta" />
        <Text style={s.actoTxt}>
          Comprar un inmueble de <Text style={{ fontWeight: 700 }}>{mxMiles(d.op.esc)}</Text>
          {` en ${d.desarrollo}${d.zona ? ` (${d.zona})` : ''}, usando tu ahorro como enganche.`} Se pone en renta; tú no lo habitas: es una inversión, y tú decides cuándo venderla y cobrar.
        </Text>

        <View style={{ height: 11 }} />
        <Sec t="Así se vería" />
        <View style={s.tarjetas}>
          <View style={[s.tarjeta, { alignItems: 'center', justifyContent: 'center' }]}>
            <Text style={s.tarLbl}>PONES HOY</Text>
            <Text style={s.tarNum}>{d.notCliente > 0 ? mxMiles(d.notCliente) : '$0'}</Text>
            <Text style={[s.tarSub, { textAlign: 'center' }]}>{d.notCliente > 0 ? 'gastos notariales, una sola vez' : 'de tu bolsillo'}</Text>
            {d.sobreprecio > 0 ? <Text style={[s.tarSub, { textAlign: 'center' }]}>y recibes {mxMiles(d.sobreprecio)} en efectivo el día de la firma</Text> : null}
            <View style={{ width: 26, height: 0.8, backgroundColor: '#C9CCD0', marginTop: 6, marginBottom: 5 }} />
            <Text style={[s.tarSub, { textAlign: 'center' }]}>La compra la pagan</Text>
            <Text style={[s.tarSub, { textAlign: 'center', color: DARK, fontWeight: 700 }]}>tu subcuenta · {mxMiles(d.op.saldo_apl)}</Text>
            {d.credito > 0 ? <Text style={[s.tarSub, { textAlign: 'center', color: DARK, fontWeight: 700 }]}>+ {d.nombreCredito} · {mxMiles(d.credito)}</Text> : null}
          </View>
          <View style={[s.tarjeta, { flex: 1.5, justifyContent: 'center' }]}>
            <Text style={[s.tarLbl, { textAlign: 'center' }]}>MIENTRAS ES TUYO</Text>
            {d.credito > 0 ? (
              <View>
                <View style={s.suma}><Text style={s.sumaLbl}>Renta{d.rentaEstimada ? ' estimada' : ''}, ya sin gastos</Text><Text style={s.sumaVal}>{mx(d.rentaNeta)}</Text></View>
                <View style={s.suma}><Text style={s.sumaLbl}>Pago del crédito</Text><Text style={s.sumaVal}>- {mx(d.pmt)}</Text></View>
                <View style={[s.suma, s.sumaTotal]}><Text style={[s.sumaLbl, { color: DARK, fontWeight: 700 }]}>{d.flujo >= 0 ? 'Te quedan, cada mes' : 'Completas, cada mes'}</Text><Text style={[s.sumaVal, d.flujo < 0 ? { color: RED } : {}]}>{mx(d.flujo, true)}</Text></View>
              </View>
            ) : (
              <Text style={[s.tarTxt, { marginTop: 2 }]}>Renta{d.rentaEstimada ? ' estimada' : ''}, ya sin gastos: <Text style={{ fontWeight: 700 }}>{mx(d.rentaNeta)} al mes</Text> a tu favor.</Text>
            )}
            <Text style={[s.tarLbl, { marginTop: 7, marginBottom: 0, textAlign: 'center' }]}>Y POR DETRÁS, SIN QUE HAGAS NADA</Text>
            {d.aportaciones > 0 && d.credito > 0 ? (
              <View style={s.lado}>
                <View style={s.ladoPunto} />
                <Text style={s.ladoTxt}>Tu empleador sigue aportando a capital del crédito</Text>
              </View>
            ) : null}
            {d.credito > 0 ? (
              <View style={s.lado}>
                <View style={s.ladoPunto} />
                <Text style={s.ladoTxt}>Tienes beneficios fiscales: los intereses son deducibles</Text>
              </View>
            ) : null}
            <View style={s.lado}>
              <View style={s.ladoPunto} />
              <Text style={s.ladoTxt}>El inmueble gana valor con el tiempo*</Text>
            </View>
          </View>
          <View style={[s.tarjetaOscura, { flex: 1.15, alignItems: 'center' }]}>
            <Text style={[s.tarLbl, { color: '#C9CCD0', textAlign: 'center' }]}>AL VENDER A {d.h} MESES</Text>
            <Text style={{ fontSize: 22, fontWeight: 700, color: LIME, textAlign: 'center', marginTop: 2 }}>{mxMiles(d.recibeDia)}</Text>
            <Text style={[s.tarSub, { color: '#C9CCD0', textAlign: 'center', marginTop: 4 }]}>recibes ese día: venta, menos crédito restante y comisión</Text>
          </View>
        </View>
        <Text style={[s.sup, { marginTop: 5 }]}>
          *La plusvalía se estimó en {pc(d.pal.plusvalia, 0)} anual: es un supuesto, no una promesa. Sus montos y qué
          pasa si resulta menor van en {extendido ? 'las siguientes páginas' : 'el documento extendido'}.
        </Text>

        <View style={{ height: 11 }} />
        {d.ventajaCorte >= UMBRAL_VENTAJA ? (
          <View>
            <Sec t="¿Y si no haces nada?" />
            <View style={s.cajaComparar}>
              <Text style={[s.actoTxt, { flex: 1, fontSize: 9.2 }]}>
                La comparación no termina el día que vendes: contamos también lo que ese dinero te genera reinvertido
                los siguientes {anios(d.aniosDespues)} años, contra dejar tu saldo en Infonavit todo ese tiempo.
              </Text>
              <View>
                <Text style={{ fontSize: 18, fontWeight: 700, color: DARK, textAlign: 'right' }}>{'+' + mxMiles(d.ventajaCorte)}</Text>
                <Text style={{ fontSize: 7.8, color: GRAY, textAlign: 'right' }}>a tu favor, a {anios(d.corte)} años</Text>
              </View>
            </View>
          </View>
        ) : (
          <View>
            <Sec t="Liquidez para lo que tú decidas" />
            <View style={s.cajaComparar}>
              <Text style={[s.actoTxt, { flex: 1, fontSize: 9.2 }]}>
                Al vender, <Text style={{ fontWeight: 700 }}>{mxMiles(d.recibeDia)}</Text> quedan líquidos en tus manos:
                puedes ocuparlos en lo que tú quieras, o mantenerlos invertidos generando más rendimiento que en el
                Infonavit. Podemos revisar juntos la estrategia más adecuada según tus objetivos.
              </Text>
            </View>
          </View>
        )}

        <View style={{ height: 11 }} />
        <Sec t="Qué sigue" />
        <View style={s.pasos}>
          <View style={{ flex: 1.2, flexDirection: 'row', gap: 6 }}><Text style={s.pasoNum}>1</Text><Text style={s.pasoTxt}>Confirmar tu saldo en la web de Infonavit y apartar el inmueble</Text></View>
          <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}><Text style={s.pasoNum}>2</Text><Text style={s.pasoTxt}>Reunir los documentos</Text></View>
          <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}><Text style={s.pasoNum}>3</Text><Text style={s.pasoTxt}>Firmar y poner en renta</Text></View>
        </View>
        <Text style={s.sup}>
          Los números de esta página están redondeados y usan renta{d.rentaEstimada ? ' estimada' : ''} y plusvalía
          estimadas: son escenarios, no promesas. El detalle exacto está en {extendido ? 'las siguientes páginas' : 'el documento extendido'}.
        </Text>

        {extendido ? (
          <View style={s.mapa}>
            <Text style={[s.sup, { color: DARK, fontWeight: 700 }]}>En las siguientes páginas</Text>
            <Text style={s.sup}>2 · La operación al detalle y qué recibirías según cuándo vendas   ·   3 · De dónde sale cada peso, los supuestos y cómo cobramos   ·   4 · Los documentos, paso a paso</Text>
          </View>
        ) : null}
      </View>
      <Pie a={a} />
    </Page>
  );
}

/* ---------------------------------- El detalle ---------------------------------- */

function SecOperacion({ d }: { d: ReturnType<typeof derivar> }) {
  const { op } = d;
  const hayCredito = d.credito > 0;
  return (
    <View>
      <Sec t="Cómo se arma la compra" />
      <Text style={{ fontSize: 8.8, marginBottom: 4, lineHeight: 1.4 }}>
        El inmueble se escritura en {mx(op.esc)}. Nadie te pide dinero para comprarlo: se paga con tu ahorro
        {hayCredito ? ` y un ${d.nombreCredito} que la renta va pagando` : ''}.{hayCredito && d.banco ? ' La tasa del crédito depende de la institución financiera.' : ''}
      </Text>
      {d.fichaUrl ? (
        <Text style={{ fontSize: 8.4, marginBottom: 6, color: GRAY }}>
          {'Ficha del inmueble (ubicación, rentas de la zona y potencial de crecimiento): '}
          <Link src={d.fichaUrl} style={{ color: DARK, textDecoration: 'underline' }}>ver la ficha</Link>
        </Text>
      ) : null}
      <View style={s.two}>
        <View style={s.col}>
          <View style={s.suma}><Text style={s.sumaLbl}>Tu Subcuenta de Vivienda, como enganche</Text><Text style={s.sumaVal}>{mx(op.saldo_apl)}</Text></View>
          {hayCredito
            ? <View style={s.suma}><Text style={s.sumaLbl}>{d.banco ? 'Crédito bancario' : 'Crédito Infonavit'} (trae {mx(op.not_credito)} de gastos del crédito incluidos)</Text><Text style={s.sumaVal}>+ {mx(op.credito)}</Text></View>
            : <View style={s.suma}><Text style={s.sumaLbl}>{d.banco ? 'Crédito bancario' : 'Crédito Infonavit'}</Text><Text style={s.sumaVal}>no hace falta</Text></View>}
          <View style={[s.suma, s.sumaTotal]}><Text style={[s.sumaLbl, { color: DARK, fontWeight: 700 }]}>Valor de escrituración</Text><Text style={s.sumaVal}>{mx(op.esc)}</Text></View>
          {d.sobreprecio > 0 ? (
            <Text style={[s.sup, { marginTop: 4 }]}>
              Se escritura por arriba del precio de venta ({mx(d.sobreprecioEsc)} más) y recibes {mx(d.sobreprecio)} en
              efectivo el día de la firma{d.sobreprecioConstructora > 0 ? `; ${mx(d.sobreprecioConstructora)} corresponden a la constructora` : ''}.
            </Text>
          ) : null}
          {Number(op.remanente ?? 0) > 0 ? (
            <Text style={[s.sup, { marginTop: 4 }]}>
              {`En tu subcuenta quedan ${mx(op.remanente)}, que siguen siendo tuyos.`}
            </Text>
          ) : null}
          <Text style={[s.sup, { marginTop: 4 }]}>
            Gastos de una sola vez: {hayCredito ? `los ${mx(op.not_credito)} del crédito van dentro del crédito, no salen de tu bolsa. ` : ''}
            {d.notCliente > 0 ? `Los notariales adicionales — ${mx(d.notCliente)} — sí son a tu cargo, de contado al inicio.` : 'Los notariales adicionales los cubre Trol.'}
          </Text>
        </View>
        <View style={s.col}>
          <View style={s.suma}><Text style={s.sumaLbl}>Renta{d.rentaEstimada ? ' estimada' : ''} del inmueble</Text><Text style={s.sumaVal}>{mx(d.rentaBruta)}</Text></View>
          {d.mantGestion > 0 ? <View style={s.suma}><Text style={s.sumaLbl}>Mantenimiento y gestión de la renta</Text><Text style={s.sumaVal}>- {mx(d.mantGestion)}</Text></View> : null}
          {hayCredito ? <View style={s.suma}><Text style={s.sumaLbl}>Pago del crédito (la retención normal de Infonavit)</Text><Text style={s.sumaVal}>- {mx(d.pmt)}</Text></View> : null}
          <View style={[s.suma, s.sumaTotal]}><Text style={[s.sumaLbl, { color: DARK, fontWeight: 700 }]}>{d.flujo >= 0 ? 'Te quedan, cada mes' : 'Completas de tu bolsa, cada mes'}</Text><Text style={[s.sumaVal, d.flujo < 0 ? { color: RED } : {}]}>{mx(d.flujo, true)}</Text></View>
          {hayCredito && d.aportaciones > 0 ? (
            <Text style={[s.sup, { marginTop: 4 }]}>
              Además, mientras sigas cotizando, la aportación de vivienda de tu empleador (5% de tu salario) abona
              directo a capital del crédito — por eso se liquida más rápido de lo que parece.
            </Text>
          ) : null}
          <Text style={[s.sup, { marginTop: 4 }]}>
            El inmueble es tuyo desde la firma: está escriturado a tu nombre y tú decides cuándo venderlo.
          </Text>
        </View>
      </View>
    </View>
  );
}

function SecPlazos({ d }: { d: ReturnType<typeof derivar> }) {
  return (
    <View>
      <Sec t="Qué recibiría al vender, según cuándo venda" />
      <View style={s.thead}>
        <Text style={[s.th, { width: 130 }]}> </Text>
        <Text style={[s.th, { width: 115 }]}>Recibes ese día</Text>
        <Text style={[s.th, { width: 130 }]}>vs. dejarlo donde está</Text>
        <Text style={s.th}>Plusvalía que lo empata</Text>
      </View>
      {d.tabla.map((f, i) => (
        <View key={f.horizonte} style={[s.tr, i % 2 === 0 ? { backgroundColor: CREAM } : {}]}>
          <Text style={[s.td, { width: 130, fontWeight: 700 }]}>A {f.horizonte} meses{Number(f.horizonte) === d.h ? '  — elegido' : ''}</Text>
          <Text style={[s.td, { width: 115 }]}>{mx(f.recibe_dia ?? f.efectivo)}</Text>
          <Text style={[s.td, { width: 130, color: Number(f.ventaja_venta) >= 0 ? DARK : RED }]}>{mx(f.ventaja_venta, true)}</Text>
          <Text style={[s.td, { color: GRAY }]}>{pc(f.plusvalia_equilibrio)} anual</Text>
        </View>
      ))}
      <Text style={[s.sup, { marginTop: 5 }]}>
        Supuesto base: plusvalía de {pc(d.pal.plusvalia, 0)} anual. La última columna es la plusvalía mínima que
        necesitaría cada plazo para quedar a mano.
      </Text>
    </View>
  );
}

function SecVentaDia({ d }: { d: ReturnType<typeof derivar> }) {
  return (
    <View>
      <Sec t={`El día de la venta (${d.h} meses)`} />
      <View style={{ width: 250 }}>
        <View style={s.suma}><Text style={s.sumaLbl}>Venta estimada del inmueble</Text><Text style={s.sumaVal}>{mx(d.ventaEstimada)}</Text></View>
        <View style={s.suma}><Text style={s.sumaLbl}>Comisión de venta</Text><Text style={s.sumaVal}>- {mx(d.comisionTotal)}</Text></View>
        {d.saldoCredito > 0 ? <View style={s.suma}><Text style={s.sumaLbl}>Saldo del crédito ese día</Text><Text style={s.sumaVal}>- {mx(d.saldoCredito)}</Text></View> : null}
      </View>
      <View style={s.cajaOscura}>
        <Text style={s.cajaLime}>RECIBES ESE DÍA:  {mx(d.recibeDia)}</Text>
        <Text style={s.cajaNota}>en tu mano, ya liquidado el crédito y pagada la comisión</Text>
      </View>
      <Text style={[s.sup, { marginTop: 5 }]}>
        {`Aparte, en el camino ya recibiste mes a mes: ${
          d.rentaAcumFlujo >= 0
            ? `~${mx(d.rentaAcumFlujo)} de rentas netas`
            : `(aportaste ~${mx(-d.rentaAcumFlujo)} a la retención)`
        }${
          d.isrAcum > 1 ? ` y ~${mx(d.isrAcum)} de devolución de ISR` : ''
        }. Se mencionan aparte a propósito: no inflan el número del día de la venta.`}
      </Text>
    </View>
  );
}

function SecFuentes({ d }: { d: ReturnType<typeof derivar> }) {
  const { det, inm, fila } = d;
  // Las fuentes suman EXACTAMENTE la ventaja a la venta: intereses e ISR van por separado.
  const fuentesTodas: [string, number][] = [
    [`Plusvalía sobre el inmueble completo (${mx(inm.escrituracion)}, no sólo su saldo)`, Number(det.plusvalia_100 ?? 0) + Number(det.descuento ?? 0)],
    ['Rentas netas acumuladas', Number(det.renta_acum ?? 0)],
    ['Devolución de ISR por los intereses reales del crédito', Number(det.isr_devuelto ?? 0)],
    ['Saldo que se consumiría financiando su pensión y aquí se rescata', Number(fila?.bloques?.IV_rescate ?? 0)],
    ['Intereses del crédito', Number(det.intereses ?? 0)],
    ['Comisión de venta y gastos notariales', Number(det.comision_venta ?? 0) + Number(det.notariales_credito ?? 0) + Number(det.notariales_cliente ?? 0)],
    ['Lo que su saldo habría ganado de todos modos donde está', Number(det.oportunidad_saldo ?? 0) + Number(det.aportaciones_netas ?? 0)],
  ];
  const fuentes = fuentesTodas.filter(([, v]) => Math.abs(v) > 1);
  const maxAbs = Math.max(...fuentes.map(([, v]) => Math.abs(v)), 1);
  return (
    <View>
      <Sec t="De dónde sale la ventaja frente a dejar el saldo donde está" />
      {fuentes.map(([k, v]) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 2 }}>
          <Text style={{ fontSize: 8.6, flex: 1, paddingRight: 8 }}>{k}</Text>
          <View style={s.barTrack}>
            <View style={{ width: 60, alignItems: 'flex-end', flexDirection: 'row', justifyContent: 'flex-end' }}>
              {v < 0 && <View style={{ width: (Math.abs(v) / maxAbs) * 60, height: 7, backgroundColor: NEG }} />}
            </View>
            <View style={{ width: 60 }}>
              {v >= 0 && <View style={{ width: (v / maxAbs) * 60, height: 7, backgroundColor: LIME }} />}
            </View>
          </View>
          <Text style={{ fontSize: 8.6, fontWeight: 700, width: 78, textAlign: 'right' }}>{mx(v, true)}</Text>
        </View>
      ))}
      <View style={{ marginTop: 6, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 9.5, fontWeight: 700 }}>VENTAJA AL VENDER, FRENTE A DEJAR EL SALDO DONDE ESTÁ</Text>
        <Text style={{ fontSize: 9.5, fontWeight: 700, color: d.ventajaVenta >= 0 ? DARK : RED }}>{mx(d.ventajaVenta, true)}</Text>
      </View>
    </View>
  );
}

function SecDespues({ d }: { d: ReturnType<typeof derivar> }) {
  const { sup, pal, r } = d;
  return (
    <View>
      <Sec t="Y después de vender: su dinero por fin trabaja para usted" />
      <Text style={{ fontSize: 8.8, marginBottom: 3 }}>
        {`Hoy su saldo crece a alrededor de ${pc(sup.r_ssv ?? 0.04, 0)} anual. Vendiendo, el efectivo puede invertirse a su alternativa realista (${pc(pal.alterno, 0)} anual) o bajar deudas caras.`}
      </Text>
      <Text style={{ fontSize: 8.8 }}>
        {`Medido a ${anios(d.corte)} años: vender a ${d.h} meses y reinvertir llega a ${mx(
          d.ventajaCorte + Number(r.contrafactual_corte ?? 0),
        )}, contra ${mx(r.contrafactual_corte)} si no hace nada.`}
      </Text>
      <View style={s.cajaOscura}>
        <Text style={s.cajaLime}>VENTAJA TOTAL A {anios(d.corte)} AÑOS:  {mx(d.ventajaCorte, true)}</Text>
        <Text style={s.cajaNota}>patrimonio del esquema contra no hacer nada, al mismo corte</Text>
      </View>
    </View>
  );
}

function SecSupuestos({ a, d, comoCobramos }: { a: Any; d: ReturnType<typeof derivar>; comoCobramos: boolean }) {
  const { sup, pal, inm } = d;
  return (
    <View>
      <Sec t="Supuestos base de esta propuesta" />
      <Text style={s.sup}>
        {`Plusvalía de ${pc(pal.plusvalia, 0)} anual y renta de ${mx(inm.renta)} mensuales (${mx(
          d.rentaNeta,
        )} netos)${
          d.rentaEstimada ? ', estimados por nosotros y no observados en el mercado' : ''
        }.`}
      </Text>
      <Text style={s.sup}>
        Rendimiento de la Subcuenta de Vivienda: alrededor de {pc(sup.r_ssv ?? 0.04, 0)} anual proyectado. Venta libre
        de ISR bajo la exención de casa habitación, a confirmar con su contador.
      </Text>
      <Text style={s.sup}>
        Del efectivo de la venta se asume que un {pc(pal.pct_deuda, 0)} baja deudas con tasa promedio de
        {' '}{pc(pal.tasa_deuda, 0)} anual y el resto se invierte a {pc(pal.alterno, 0)}.
      </Text>
      <Text style={s.sup}>
        La devolución de ISR depende de su ingreso declarado y del tope de deducciones personales. Cifras en pesos
        corrientes; no son garantía de rendimiento.
      </Text>
      {a.saldoSinConfirmar ? (
        <Text style={[s.sup, { color: DARK }]}>
          El saldo de vivienda usado en esta propuesta es una estimación nuestra a partir de su historial de
          salarios. Para formalizar necesitamos el saldo real de su cuenta.
        </Text>
      ) : null}
      {comoCobramos ? (
        <View style={{ marginTop: 8 }}>
          <Sec t="Cómo cobramos" />
          <Text style={[s.sup, { color: DARK, fontSize: 8.2 }]}>
            Este servicio no le cuesta: no cobramos honorarios ni tomamos nada de su saldo. Nuestra ganancia nos la
            paga el desarrollador del inmueble. Los gastos que sí son suyos — notariales y los del crédito — aparecen
            siempre desglosados en esta propuesta.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

// Requisitos del expediente Infonavit (lista de Raul, 29-ago-2026). "(internet)" = lo
// validamos nosotros en línea. Cuando exista el catálogo de checklists, esta lista vive ahí.
const DOCS_ARRANCAR: [string, string][] = [
  ['Identificación oficial', 'INE o pasaporte, a color y al 200%'],
  ['CURP', 'formato actual'],
  ['Constancia de Situación Fiscal', 'actual, del SAT'],
  ['Acta de nacimiento', 'copia actual'],
  ['Acta de matrimonio', 'si estás casado/a'],
  ['Comprobante de domicilio', 'no mayor a 3 meses'],
  ['Tu acceso a Mi Cuenta Infonavit', 'para confirmar saldo y precalificación'],
];
const DOCS_JUNTOS: [string, string][] = [
  ['Solicitud de crédito Infonavit (versión 25)', 'dirección, teléfono, correo y referencias idénticos a los validados'],
  ['Anexo C y Datos generales', 'los llenamos contigo'],
  ['Formato SIC y precalificación', 'desde Mi Cuenta Infonavit, con las capturas de inicio (CURP, RFC y NSS)'],
  ['Taller de orientación Infonavit', 'curso en línea, te guiamos para tomarlo'],
  ['Validaciones por internet', 'INE, CURP, constancia fiscal y actas: las hacemos nosotros'],
];

function SecDocumentos({ d }: { d: ReturnType<typeof derivar> }) {
  return (
    <View>
      <Sec t="Qué sigue" />
      <View style={s.pasos}>
        <View style={{ flex: 1.2, flexDirection: 'row', gap: 6 }}><Text style={s.pasoNum}>1</Text><Text style={s.pasoTxt}>Confirmar tu saldo en la web de Infonavit y apartar el inmueble</Text></View>
        <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}><Text style={s.pasoNum}>2</Text><Text style={s.pasoTxt}>Reunir los documentos</Text></View>
        <View style={{ flex: 1, flexDirection: 'row', gap: 6 }}><Text style={s.pasoNum}>3</Text><Text style={s.pasoTxt}>Firmar y poner en renta</Text></View>
      </View>
      <View style={{ height: 8 }} />
      <View style={s.two}>
        <View style={s.col}>
          <Sec t="Para arrancar, nos compartes" />
          {DOCS_ARRANCAR.map(([doc, nota]) => (
            <View key={doc} style={s.lado}>
              <View style={s.ladoPunto} />
              <Text style={s.ladoTxt}><Text style={{ fontWeight: 700 }}>{doc}</Text>{nota ? ` — ${nota}` : ''}</Text>
            </View>
          ))}
        </View>
        <View style={s.col}>
          <Sec t="Después, los llenamos juntos" />
          {DOCS_JUNTOS.map(([doc, nota]) => (
            <View key={doc} style={s.lado}>
              <View style={s.ladoPunto} />
              <Text style={s.ladoTxt}><Text style={{ fontWeight: 700 }}>{doc}</Text>{nota ? ` — ${nota}` : ''}</Text>
            </View>
          ))}
        </View>
      </View>
      <Text style={[s.sup, { marginTop: 8 }]}>
        Si estás casado/a por sociedad conyugal, o el crédito lleva corresidente{d.conyugal ? ' (como en esta propuesta conyugal)' : ''},
        aplica la misma lista para tu cónyuge o corresidente. Tú no tienes que pelearte con los trámites: los documentos
        marcados como validaciones los trabajamos nosotros en línea.
      </Text>
    </View>
  );
}

/* ----------------------------------- Documentos ----------------------------------- */

export function infonavitDoc(a: Any, modo: 'resumen' | 'extendido' = 'resumen') {
  const d = derivar(a);
  if (modo === 'resumen') {
    return (
      <Document title={`Propuesta Infonavit · ${a.clienteNombre ?? ''}`}>
        <PaginaNarrativa a={a} d={d} extendido={false} />
      </Document>
    );
  }
  return (
    <Document title={`Propuesta Infonavit (extendida) · ${a.clienteNombre ?? ''}`}>
      <PaginaNarrativa a={a} d={d} extendido />
      <Page size="LETTER" style={s.page}>
        <BandaChica a={a} t="2 · La operación al detalle" />
        <View style={s.body}>
          <SecOperacion d={d} />
          <View style={{ height: 12 }} />
          <SecPlazos d={d} />
        </View>
        <Pie a={a} />
      </Page>
      <Page size="LETTER" style={s.page}>
        <BandaChica a={a} t="3 · De dónde sale cada peso, y los supuestos" />
        <View style={s.body}>
          <SecVentaDia d={d} />
          <View style={{ height: 12 }} />
          <SecFuentes d={d} />
          <View style={{ height: 12 }} />
          <SecDespues d={d} />
          <View style={{ height: 12 }} />
          <SecSupuestos a={a} d={d} comoCobramos />
        </View>
        <Pie a={a} />
      </Page>
      <Page size="LETTER" style={s.page}>
        <BandaChica a={a} t="4 · Los documentos, paso a paso" />
        <View style={s.body}>
          <SecDocumentos d={d} />
        </View>
        <Pie a={a} />
      </Page>
    </Document>
  );
}
