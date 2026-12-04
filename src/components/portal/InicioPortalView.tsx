"use client";

import { useEffect, useMemo, useState } from "react";
import PortalInicioHeroPendientes, {
  type SlideHeroPendiente,
} from "@/components/portal/PortalInicioHeroPendientes";
import {
  type Cliente,
  type Periodo,
  MESES_NOM,
  getPeriodoHoy,
  getPeriodoFiscalVigente,
  estaPagado,
  getDeudaNetaHonorarios,
} from "@/lib/clientes";
import { isHolidaySeason } from "@/lib/portal/holiday-season";
import Snowfall from "@/components/portal/Snowfall";
import {
  getCumplimientoPeriodo,
  getFlujoCumplimiento,
  esSinPagoImpuestos,
  previewPublicado,
  clienteConfirmoPreview,
  documentosFiscalesCompletos,
  todosPagosValidados,
  todosComprobantesPagoCargados,
  algunDocumentoFiscalSubido,
} from "@/lib/cumplimiento";
import { getFechaLimiteDate } from "@/lib/correo";
import { useClientes } from "@/context/ClientesContext";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { useMarcarPrevioVistoAlVerBanner } from "@/hooks/useMarcarPrevioVistoAlVerBanner";
import PortalPlazosAnillos, {
  diasHastaFecha,
  tonoEfirma,
  type AnilloPlazo,
} from "@/components/portal/PortalPlazosAnillos";
import PortalInicioPagosCards from "@/components/portal/PortalInicioPagosCards";
import PortalInicioCertificados from "@/components/portal/PortalInicioCertificados";
import PortalInicioContadorCard from "@/components/portal/PortalInicioContadorCard";
import PortalCarpetaInicio from "@/components/portal/PortalCarpetaInicio";
import PortalInicioCalendario from "@/components/portal/PortalInicioCalendario";
import PortalPendientesSheet, {
  construirTarjetasPendientes,
  ordenarPorUrgencia,
} from "@/components/portal/PortalPendientesSheet";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import { waLinkPortal } from "@/lib/portal/whatsapp";
import {
  firmaAvisoInicio,
  leerAvisosInicioOcultos,
  ordenarPendientesInicio,
  type AccionPortal,
} from "@/lib/portal/siguiente-paso";
import {
  avisoMesesAnterioresPendientesInicio,
  bannerImpuestosPendientesInicio,
  impuestosListosPorPagar,
} from "@/lib/portal/pendientes-impuestos-inicio";
import { hrefDeclaraciones } from "@/lib/portal/href-declaraciones";
import { categoriasHabilitadasCliente } from "@/lib/config-cumplimiento-cliente";
import {
  eventosFiscalesParaCliente,
  fechaLimiteSATConOverride,
  fechaPresentacionDeclaracion,
} from "@/lib/portal/fechas-fiscales";
import { parseFechaLimite } from "@/lib/cumplimiento-fechas";
import {
  portalMuestraHonorarios,
  portalMuestraSituacionFiscal,
} from "@/lib/config-portal-cliente";
import { portalInicioPage } from "@/components/portal/portal-ui";

type Props = { cliente: Cliente };

const DIAS_SEM = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export default function InicioPortalView({ cliente }: Props) {
  const { cumplimiento: listaCumplimiento } = useClientes();
  const { perfil } = usePortalPerfil();
  const { contador } = usePortalContadorAsignado();
  const hoy = useMemo(() => new Date(), []);
  const [anilloEfirma, setAnilloEfirma] = useState<AnilloPlazo | null>(null);
  const [heroReady, setHeroReady] = useState(false);
  const [sheetPendientes, setSheetPendientes] = useState(false);
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const periodoHoy: Periodo = useMemo(() => getPeriodoHoy(), []);
  const periodoFiscal: Periodo = useMemo(
    () => getPeriodoFiscalVigente(hoy),
    [hoy]
  );
  const cats = useMemo(
    () => categoriasHabilitadasCliente(cliente),
    [cliente]
  );

  const registroFiscal = useMemo(
    () => getCumplimientoPeriodo(listaCumplimiento, cliente.id, periodoFiscal),
    [listaCumplimiento, cliente.id, periodoFiscal]
  );
  const flujo = useMemo(
    () => getFlujoCumplimiento(registroFiscal),
    [registroFiscal]
  );
  const sinPagoImpuestos = esSinPagoImpuestos(registroFiscal);

  useMarcarPrevioVistoAlVerBanner(
    cliente.id,
    periodoFiscal,
    registroFiscal,
    flujo === "preliminar" ||
      (previewPublicado(registroFiscal) &&
        !clienteConfirmoPreview(registroFiscal) &&
        !sinPagoImpuestos)
  );

  const pagadoMes = estaPagado(cliente, periodoHoy);
  const deudaNeta = getDeudaNetaHonorarios(cliente, periodoHoy);
  const fechaLimiteDate = getFechaLimiteDate(cliente, periodoHoy);
  const impuestosListos = useMemo(
    () =>
      impuestosListosPorPagar({
        lista: listaCumplimiento,
        clienteId: cliente.id,
        periodoFiscal,
      }),
    [listaCumplimiento, cliente.id, periodoFiscal]
  );

  const accionesAviso = useMemo<AccionPortal[]>(() => {
    const out: AccionPortal[] = [];
    if (portalMuestraHonorarios(cliente) && deudaNeta > 0) {
      const vencido =
        !pagadoMes &&
        new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) >
          new Date(
            fechaLimiteDate.getFullYear(),
            fechaLimiteDate.getMonth(),
            fechaLimiteDate.getDate()
          );
      out.push({
        clave: "honorarios",
        etiqueta: "Honorarios",
        titulo: vencido
          ? "Tu pago a RDC está atrasado"
          : "Honorarios del despacho",
        monto: deudaNeta,
        detalle: vencido
          ? "El plazo de este mes ya pasó. Puedes pagarlo aquí en segundos."
          : "Págalo con transferencia o tarjeta desde Honorarios.",
        cta: "Pagar ahora",
        href: "/portal/honorarios#pago",
        ctaSecundario: "Ya pagué · Subir foto",
        hrefSecundario: "/portal/honorarios#comprobante",
        urgente: vencido,
        vence: fechaLimiteDate,
      });
    }
    if (flujo === "preliminar" && !sinPagoImpuestos) {
      out.push({
        clave: "preliminar",
        etiqueta: "Impuestos SAT",
        titulo: "Resumen de tu mes",
        detalle:
          "Ya puedes ver ingresos, gastos y cuánto sale a pagar. Te avisamos cuando la declaración y la línea de captura estén listas.",
        cta: "Ver resumen",
        href: hrefDeclaraciones(periodoFiscal, "previo-validacion"),
        urgente: false,
      });
    }

    const impuestosSinCerrar = bannerImpuestosPendientesInicio({
      registro: registroFiscal,
      flujo,
      periodoFiscal,
      rfc: cliente.rfc,
      hoy,
    });
    if (impuestosSinCerrar) {
      out.push({
        ...impuestosSinCerrar,
        href: hrefDeclaraciones(periodoFiscal),
        hrefSecundario: hrefDeclaraciones(periodoFiscal),
      });
    }

    const mesesAnteriores = avisoMesesAnterioresPendientesInicio({
      lista: listaCumplimiento,
      clienteId: cliente.id,
      periodoFiscal,
      categorias: cats,
    });
    if (mesesAnteriores) out.push(mesesAnteriores);

    return out;
  }, [
    flujo,
    sinPagoImpuestos,
    registroFiscal,
    cliente.rfc,
    cliente.id,
    cliente,
    listaCumplimiento,
    periodoFiscal,
    hoy,
    cats,
    deudaNeta,
    pagadoMes,
    fechaLimiteDate,
  ]);

  const avisosOrdenados = useMemo(
    () => ordenarPendientesInicio(accionesAviso),
    [accionesAviso]
  );
  const [firmasOcultas, setFirmasOcultas] = useState<string[]>([]);

  useEffect(() => {
    setFirmasOcultas(leerAvisosInicioOcultos(cliente.id));
  }, [cliente.id]);

  useEffect(() => {
    const id = requestAnimationFrame(() => setHeroReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const avisosVisibles = useMemo(
    () =>
      avisosOrdenados.filter(
        (a) => !firmasOcultas.includes(firmaAvisoInicio(a))
      ),
    [avisosOrdenados, firmasOcultas]
  );

  const vencimientoSat = useMemo(
    () =>
      fechaLimiteSATConOverride(
        cliente.rfc,
        periodoFiscal,
        registroFiscal?.fechaLimiteDeclaracion
      ),
    [cliente.rfc, periodoFiscal, registroFiscal?.fechaLimiteDeclaracion]
  );
  const fechaPresentacion = useMemo(
    () => fechaPresentacionDeclaracion(cliente.rfc, periodoFiscal),
    [cliente.rfc, periodoFiscal]
  );

  const declaracionHecha =
    algunDocumentoFiscalSubido(registroFiscal, cats) ||
    documentosFiscalesCompletos(registroFiscal, cats) ||
    flujo === "declaraciones" ||
    flujo === "pago" ||
    flujo === "completado";
  const pagoSatHecho =
    sinPagoImpuestos ||
    todosPagosValidados(registroFiscal, cats) ||
    todosComprobantesPagoCargados(registroFiscal, cats) ||
    flujo === "pago" ||
    flujo === "completado";

  const anillos = useMemo<AnilloPlazo[]>(() => {
    const plazos: AnilloPlazo[] = [];
    if (portalMuestraHonorarios(cliente)) {
      plazos.push({
        id: "honorarios",
        label: "Honorarios",
        fecha: fechaLimiteDate,
        hecho: pagadoMes,
        href: "/portal/honorarios",
      });
    }
    plazos.push({
      id: "declaracion",
      label: "Declaración",
      fecha: fechaPresentacion,
      hecho: declaracionHecha || pagoSatHecho,
      href: hrefDeclaraciones(periodoFiscal),
    });
    plazos.push({
      id: "pago-sat",
      label: "Pago SAT",
      fecha: vencimientoSat,
      hecho: pagoSatHecho,
      href: hrefDeclaraciones(
        impuestosListos?.periodo ?? periodoFiscal,
        "documentos-periodo"
      ),
    });
    return plazos;
  }, [
    cliente,
    fechaLimiteDate,
    pagadoMes,
    fechaPresentacion,
    pagoSatHecho,
    declaracionHecha,
    vencimientoSat,
    periodoFiscal,
    impuestosListos,
  ]);

  useEffect(() => {
    let vivo = true;
    void fetch("/api/portal/efirma-estado")
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            tieneEfirma?: boolean;
            diasRestantes?: number;
            vigenciaFin?: string;
          } | null
        ) => {
          if (!vivo || !data?.tieneEfirma) return;
          const dias = Number(data.diasRestantes);
          if (!Number.isFinite(dias) || dias > 30 || dias < -7) return;
          const fin = data.vigenciaFin ? new Date(data.vigenciaFin) : null;
          if (!fin || Number.isNaN(fin.getTime())) return;
          setAnilloEfirma({
            id: "efirma",
            label: "e.firma",
            fecha: fin,
            hecho: false,
            href: waLinkPortal(
              contador?.telefono,
              "Mi e.firma vence pronto, me ayudas a renovarla?"
            ),
            externo: true,
            ventana: 30,
            tonoFijo: tonoEfirma(dias),
            pie:
              dias < 0
                ? "Vencida"
                : dias === 0
                  ? "Hoy"
                  : `${dias} día${dias === 1 ? "" : "s"}`,
          });
        }
      )
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [contador?.telefono]);

  const anillosVisibles = useMemo(
    () => (anilloEfirma ? [...anillos, anilloEfirma] : anillos),
    [anillos, anilloEfirma]
  );

  const eventosCalendario = useMemo(() => {
    const ev = eventosFiscalesParaCliente(cliente, periodoFiscal, 6);
    if (portalMuestraHonorarios(cliente) && fechaLimiteDate) {
      ev.push({
        tipo: "honorarios",
        etiqueta: `Honorarios — ${MESES_NOM[periodoHoy.mes].toLowerCase()}`,
        fecha: fechaLimiteDate,
        periodo: periodoHoy,
      });
    }
    return ev;
  }, [cliente, periodoFiscal, periodoHoy, fechaLimiteDate]);

  const nombrePersonal = perfil?.perfil.nombre?.trim();
  const nombreEnRazonSocial = cliente.razonSocial?.trim()
    ? cliente.razonSocial.split(/[ ,]/)[0] || cliente.razonSocial
    : "";
  const nombreDesdeCorreo = cliente.email?.includes("@")
    ? cliente.email.split("@")[0]
    : "";
  const nombreSaludo =
    (nombrePersonal && nombrePersonal.split(/[ ,]/)[0]) ||
    nombrePersonal ||
    nombreEnRazonSocial ||
    nombreDesdeCorreo ||
    "bienvenido";

  const saludoHora = useMemo(() => {
    const h = hoy.getHours();
    if (h >= 5 && h < 12) return { texto: "Buenos días" };
    if (h >= 12 && h < 19) return { texto: "Buenas tardes" };
    return { texto: "Buenas noches" };
  }, [hoy]);

  const satMonto = impuestosListos?.monto ?? 0;
  const fechaSat =
    (impuestosListos?.fechaLimite
      ? parseFechaLimite(impuestosListos.fechaLimite)
      : null) ?? vencimientoSat;

  const tarjetasPendientes = useMemo(() => {
    const raw = construirTarjetasPendientes(avisosVisibles, impuestosListos, {
      honorarios: fechaLimiteDate,
    });
    return ordenarPorUrgencia(raw, hoy);
  }, [avisosVisibles, impuestosListos, fechaLimiteDate, hoy]);

  const slidesHero = useMemo<SlideHeroPendiente[]>(() => {
    const ordenados = [...tarjetasPendientes].sort((a, b) => {
      const da = a.vence ? diasHastaFecha(a.vence, hoy) : Number.POSITIVE_INFINITY;
      const db = b.vence ? diasHastaFecha(b.vence, hoy) : Number.POSITIVE_INFINITY;
      const va = a.urgente || da < 0;
      const vb = b.urgente || db < 0;
      if (va !== vb) return va ? -1 : 1;
      return da - db;
    });
    return ordenados.map((top) => {
      const dias = top.vence ? diasHastaFecha(top.vence, hoy) : null;
      const estado =
        dias != null && dias < 0
          ? `Venció hace ${Math.abs(dias)} día${Math.abs(dias) === 1 ? "" : "s"}`
          : dias != null
            ? `Vence en ${dias} día${dias === 1 ? "" : "s"}`
            : top.urgente
              ? "Vencido"
              : "Pendiente";
      return {
        id: top.id,
        titulo: top.titulo,
        estado,
        monto: top.monto ?? null,
        cta: top.monto != null && top.monto > 0 ? "Pagar" : "Ver",
      };
    });
  }, [tarjetasPendientes, hoy]);

  const nPendientes = tarjetasPendientes.length;

  const contextoHero = useMemo(() => {
    const decl = anillos.find((a) => a.id === "declaracion" && !a.hecho);
    if (decl) {
      const d = diasHastaFecha(decl.fecha, hoy);
      if (d >= 0) {
        return `Faltan ${d} día${d === 1 ? "" : "s"} para tu declaración`;
      }
      return "Tu declaración ya venció";
    }
    const prox = anillos
      .filter((a) => a.id !== "efirma" && !a.hecho)
      .map((a) => ({ a, dias: diasHastaFecha(a.fecha, hoy) }))
      .sort((x, y) => x.dias - y.dias)[0];
    if (prox && prox.dias >= 0) {
      return `Próximo vencimiento en ${prox.dias} día${
        prox.dias === 1 ? "" : "s"
      }`;
    }
    return nPendientes > 0
      ? `Tienes ${nPendientes} pendiente${nPendientes === 1 ? "" : "s"}`
      : "Estás al corriente";
  }, [anillos, hoy, nPendientes]);

  const abrirLista = () => {
    setDetalleId(null);
    setSheetPendientes(true);
  };
  const abrirDetalle = (id: string) => {
    setDetalleId(id);
    setSheetPendientes(true);
  };
  const cerrarSheet = () => {
    setSheetPendientes(false);
    setDetalleId(null);
  };

  const mesCorto = MESES_NOM[hoy.getMonth()].slice(0, 3).toUpperCase();
  const navidad = isHolidaySeason(hoy);

  return (
    <div className={`${portalInicioPage} portal-reveal !pt-0 !px-0 !pb-0`}>
      <section
        className="rdc-hero-tope rdc-hero-tarjeta relative overflow-hidden text-white -mx-3 min-[431px]:-mx-4 sm:-mx-6 md:mx-0"
        style={{
          backgroundColor: "#1a164d",
          backgroundImage:
            "linear-gradient(180deg, #1a164d 0%, #1a164d 55%, #2a1f6e 85%, #3b2a8a 100%)",
        }}
      >
        {/* back/mid z-0 · ilustración z-1 · frente z-2 · texto/card z-3 */}
        {navidad ? <Snowfall /> : null}

        {navidad ? (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-7"
            aria-hidden
          >
            <svg
              className="absolute inset-x-0 bottom-0 h-7 w-full"
              viewBox="0 0 400 28"
              preserveAspectRatio="none"
            >
              <path
                d="M0 18 C40 10 70 22 100 16 C130 10 160 22 200 14 C240 6 270 20 300 15 C330 10 360 20 400 12 L400 28 L0 28 Z"
                fill="rgba(255,255,255,0.10)"
              />
              <path
                d="M0 20 C45 12 75 24 110 18 C145 12 175 24 210 16 C250 8 280 22 315 17 C345 13 370 22 400 14 L400 28 L0 28 Z"
                fill="rgba(255,255,255,0.18)"
              />
            </svg>
          </div>
        ) : null}

        <div
          className={`rdc-hero-aire relative px-3 min-[431px]:px-4 sm:px-6 pt-[calc(env(safe-area-inset-top)+3.5rem+4px)] transition-opacity duration-500 ease-out ${
            navidad ? "pb-4" : "pb-5"
          }`}
          style={{ opacity: heroReady ? 1 : 0 }}
        >
          <div className="relative md:flex md:items-center md:gap-4">
            <div className="flex items-center gap-2 md:shrink-0 md:gap-4">
              <div className="@container min-w-0 flex-1 md:w-max md:flex-none md:shrink-0 md:min-w-max md:self-center md:[container-type:normal]">
                <h1
                  className="rdc-saludo-hero text-[30px] font-extrabold text-white md:font-black md:whitespace-nowrap"
                  style={{
                    fontFamily: "var(--font-rdc-display, inherit)",
                    fontSize: "clamp(30px, 12cqi, 38px)",
                    lineHeight: 1.1,
                    letterSpacing: "-0.02em",
                    color: "#ffffff",
                  }}
                >
                  <span className="block text-white md:inline">
                    {saludoHora.texto},{" "}
                  </span>
                  <span className="block break-words text-white md:inline md:break-normal">{nombreSaludo}</span>
                </h1>

                <div className="mt-[14px] flex items-center gap-3 min-w-0 md:min-w-max md:shrink-0">
              <FichaFecha mes={mesCorto} dia={hoy.getDate()} navidad={navidad} />
              <div className="min-w-0 md:min-w-max md:shrink-0">
                <p className="text-[14px] font-semibold text-white leading-tight md:whitespace-nowrap">
                  {navidad ? "¡Felices fiestas!" : DIAS_SEM[hoy.getDay()]}
                </p>
                <p className="mt-0.5 text-[14px] font-medium text-white/75 leading-snug md:whitespace-nowrap">
                  {contextoHero}
                </p>
              </div>
                </div>
              </div>

              {navidad ? (
                <div className="hidden h-[88px] w-[98px] shrink-0 items-center justify-center self-center md:flex" aria-hidden>
                  <img
                    src="/navidad/santa.png"
                    alt=""
                    width={175}
                    height={158}
                    className="block h-[88px] w-auto object-contain"
                  />
                </div>
              ) : null}
              {navidad ? (
                <div className="relative shrink-0 self-center md:hidden" aria-hidden>
                  <span
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{
                      width: 175,
                      height: 175,
                      background:
                        "radial-gradient(circle, rgba(255,200,100,0.15) 0%, transparent 70%)",
                      filter: "blur(24px)",
                    }}
                  />
                  <img
                    src="/navidad/santa.png"
                    alt=""
                    width={175}
                    height={158}
                    className="relative block h-auto w-[150px] max-w-[175px] object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.25)] min-[360px]:w-[175px]"
                  />
                </div>
              ) : null}
            </div>

            <div className="md:flex md:min-w-0 md:flex-1 md:flex-col md:justify-center">
            <PortalInicioHeroPendientes
              slides={slidesHero}
              onOpen={abrirDetalle}
            />
            {nPendientes > 0 ? (
              <button
                type="button"
                onClick={abrirLista}
                className="relative z-[3] mt-2.5 text-[var(--portal-fs-sm)] font-medium text-white/70 md:block md:text-right"
              >
                Ver los {nPendientes} pendiente
                {nPendientes === 1 ? "" : "s"} ›
              </button>
            ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-5 bg-[#f5f5f9] -mx-3 px-3 pb-2 pt-5 min-[431px]:-mx-4 min-[431px]:px-4 sm:-mx-6 sm:px-6 md:mx-0 md:flex-row md:items-start md:gap-[18px] md:bg-transparent md:px-0">
        <div className="contents md:flex md:w-[58%] md:flex-col md:gap-[18px]">
        <div className="max-md:order-1">
        <PortalPlazosAnillos
          anillos={anillosVisibles}
          hoy={hoy}
          onAbrir={(a) => {
            const match = tarjetasPendientes.find((t) =>
              a.id === "honorarios"
                ? t.tipo === "honorarios"
                : t.tipo === "sat"
            );
            if (match) abrirDetalle(match.id);
            else abrirLista();
          }}
        />
        </div>

        {portalMuestraSituacionFiscal(cliente) ? (
          <div className="max-md:order-3">
            <PortalCarpetaInicio cliente={cliente} />
          </div>
        ) : null}

        <div className="max-md:order-5">
        <PortalInicioCalendario
          cliente={cliente}
          eventos={eventosCalendario}
          hoy={hoy}
          esListo={(e) => {
            if (e.tipo === "honorarios") return pagadoMes;
            if (e.tipo !== "sat") return false;
            if (
              e.periodo.mes !== periodoFiscal.mes ||
              e.periodo.anio !== periodoFiscal.anio
            ) {
              return false;
            }
            const esPago = e.etiqueta.toLowerCase().includes("pago");
            return esPago ? pagoSatHecho : declaracionHecha;
          }}
          onAbrir={(e) => {
            const mismoDia = (vence: Date | null | undefined) =>
              !!vence &&
              vence.getFullYear() === e.fecha.getFullYear() &&
              vence.getMonth() === e.fecha.getMonth() &&
              vence.getDate() === e.fecha.getDate();
            const delTipo = (t: { tipo: string; vence?: Date | null }) =>
              e.tipo === "honorarios"
                ? t.tipo === "honorarios"
                : t.tipo === "sat";
            const match =
              tarjetasPendientes.find(
                (t) => delTipo(t) && mismoDia(t.vence)
              ) ?? tarjetasPendientes.find((t) => delTipo(t));
            if (match) abrirDetalle(match.id);
            else abrirLista();
          }}
        />
        </div>
        </div>

        <div className="contents md:flex md:w-[42%] md:flex-col md:gap-[18px]">
        <div className="max-md:order-2">
        <PortalInicioPagosCards
          deudaHonorarios={deudaNeta}
          fechaHonorarios={fechaLimiteDate}
          pagadoMes={pagadoMes}
          impuestosSat={satMonto}
          fechaSat={fechaSat}
          periodoFiscal={impuestosListos?.periodo ?? periodoFiscal}
          mostrarHonorarios={portalMuestraHonorarios(cliente)}
          hoy={hoy}
          onAbrirSat={() => {
            const sat = tarjetasPendientes.find((t) => t.tipo === "sat");
            if (sat) abrirDetalle(sat.id);
            else abrirLista();
          }}
          onAbrirHonorarios={() => {
            const hon = tarjetasPendientes.find((t) => t.tipo === "honorarios");
            if (hon) abrirDetalle(hon.id);
            else abrirLista();
          }}
        />
        </div>
        <div className="max-md:order-4">
          <PortalInicioCertificados />
        </div>
        <div className="max-md:order-6">
          <PortalInicioContadorCard />
        </div>
        </div>
      </div>

      <PortalPendientesSheet
        open={sheetPendientes}
        onClose={cerrarSheet}
        acciones={avisosVisibles}
        impuestosListos={impuestosListos}
        telefonoContador={contador?.telefono}
        montoSat={satMonto}
        montoHonorarios={Math.max(0, deudaNeta)}
        hoy={hoy}
        fechaHonorarios={fechaLimiteDate}
        detalleIdInicial={detalleId}
      />
    </div>
  );
}

function FichaFecha({
  mes,
  dia,
  navidad,
}: {
  mes: string;
  dia: number;
  navidad: boolean;
}) {
  return (
    <div className="relative h-12 w-11 shrink-0">
      {navidad ? (
        <svg
          className="pointer-events-none absolute left-1/2 z-10 h-[14px] w-[30px] -translate-x-1/2 -top-2"
          viewBox="0 0 52 26"
          aria-hidden
          style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.2))" }}
        >
          <path d="M8 20 C10 10 16 4 26 3 C34 4 40 9 44 20 Z" fill="#e23d3d" />
          <ellipse cx="26" cy="20.5" rx="20" ry="4.4" fill="#fff" />
          <circle cx="40" cy="7.5" r="4.6" fill="#fff" />
        </svg>
      ) : null}
      <div
        className={`flex h-full w-full flex-col items-center justify-center rounded-[12px] ${
          navidad ? "pt-1" : ""
        }`}
        style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
      >
        <span className="text-[10px] font-semibold uppercase leading-none tracking-wider text-white/70">
          {mes}
        </span>
        <span className="mt-0.5 text-[20px] font-bold leading-none text-white tabular-nums">
          {dia}
        </span>
      </div>
    </div>
  );
}
