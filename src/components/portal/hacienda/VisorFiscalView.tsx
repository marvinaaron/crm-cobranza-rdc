"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useAlcanceCfdi } from "@/context/AlcanceCfdiContext";
import { useClientes } from "@/context/ClientesContext";
import { MESES_NOM } from "@/lib/clientes";
import { categoriaAplicaCliente } from "@/lib/config-cumplimiento-cliente";
import { alcanceASearchParams, alcanceLabel } from "@/lib/cfdi/alcance-periodo";
import { fmtMxn, portalCard, portalCardTitle } from "@/components/portal/portal-ui";
import GraficoIngresosEgresos from "@/components/portal/hacienda/GraficoIngresosEgresos";
import AlcancePeriodoCfdiSelector from "@/components/portal/hacienda/AlcancePeriodoCfdiSelector";
import PillPaginas from "@/components/portal/PillPaginas";
import type { GrupoCategoriaVisor } from "@/lib/cfdi/categorias-visor";
import type { CategoriaDeduccion, ResumenDeduccionesAsalariado } from "@/lib/cfdi/deducciones-personales";
import {
  type PuntoTendenciaMes,
  type ResumenMesCfdi,
} from "@/lib/cfdi/resumen-mes";
import {
  acumuladoContribucionesAnio,
  cierreDesdeRegistro,
  periodosEnRango,
  sumarCierres,
  tendenciaCierreAnio,
} from "@/lib/cumplimiento-cierre";

type VisorData = {
  periodo: {
    label: string;
    mes: number;
    anio: number;
    mesHasta?: number;
    anioHasta?: number;
    unMes?: boolean;
  };
  perfil: "asalariado" | "actividad";
  regimen: { clave: string; nombre: string };
  grupos?: GrupoCategoriaVisor[];
  categorias?: GrupoCategoriaVisor["lineas"];
  deducciones: ResumenDeduccionesAsalariado | null;
  resumenMes: ResumenMesCfdi | null;
  tendenciaAnual: PuntoTendenciaMes[];
  mesesActivos?: number[];
  catalogoDeducciones: CategoriaDeduccion[] | null;
  cliente?: { id: number; razonSocial: string; rfc: string };
};

type Props = {
  /** Portal (default) o consola admin con selector de cliente. */
  modo?: "portal" | "admin";
  clienteId?: number | null;
  /** Incrementar tras ingesta para refrescar el visor. */
  recargarSeñal?: number;
  clienteLabel?: string;
};

export default function VisorFiscalView({
  modo = "portal",
  clienteId = null,
  recargarSeñal = 0,
  clienteLabel,
}: Props) {
  const { alcance, setRango } = useAlcanceCfdi();
  const {
    getCumplimientoPeriodo,
    getHistorialImpuestosCliente,
    listaClientes,
  } = useClientes();
  const labelAlcance = alcanceLabel(alcance);
  const [data, setData] = useState<VisorData | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fuente, setFuente] = useState<"contabilidad" | "cfdi">("contabilidad");
  const idCliente =
    modo === "admin" ? clienteId : clienteId ?? data?.cliente?.id ?? null;

  const cierresRango = useMemo(() => {
    if (idCliente == null) return [];
    return periodosEnRango(alcance.desde, alcance.hasta).map((p) =>
      cierreDesdeRegistro(
        p.mes,
        p.anio,
        getCumplimientoPeriodo(idCliente, p)
      )
    );
  }, [
    idCliente,
    alcance.desde.mes,
    alcance.desde.anio,
    alcance.hasta.mes,
    alcance.hasta.anio,
    getCumplimientoPeriodo,
  ]);

  const resumenCierre = useMemo(() => sumarCierres(cierresRango), [cierresRango]);
  const hayCierre = resumenCierre.mesesConCierre > 0;
  const anioGrafica = alcance.hasta.anio;
  const tendenciaCierre = useMemo(() => {
    if (idCliente == null) return [];
    return tendenciaCierreAnio(
      (p) => getCumplimientoPeriodo(idCliente, p),
      anioGrafica
    );
  }, [idCliente, anioGrafica, getCumplimientoPeriodo]);

  const historicoAnio = useMemo(() => {
    if (idCliente == null) return [];
    return Array.from({ length: 12 }, (_, mes) =>
      cierreDesdeRegistro(
        mes,
        anioGrafica,
        getCumplimientoPeriodo(idCliente, { mes, anio: anioGrafica })
      )
    ).filter((m) => m.capturado);
  }, [idCliente, anioGrafica, getCumplimientoPeriodo]);
  const resumenAnio = useMemo(
    () => sumarCierres(historicoAnio),
    [historicoAnio]
  );
  const clienteVisor = listaClientes.find((c) => c.id === idCliente);
  const mostrarSueldos = useMemo(() => {
    if (clienteVisor && categoriaAplicaCliente(clienteVisor, "imss")) {
      return true;
    }
    if (idCliente == null) return false;
    for (let mes = 0; mes < 12; mes++) {
      const reg = getCumplimientoPeriodo(idCliente, {
        mes,
        anio: anioGrafica,
      });
      if (reg?.imss?.activo || reg?.aplicaImss) return true;
    }
    return false;
  }, [
    clienteVisor,
    idCliente,
    anioGrafica,
    getCumplimientoPeriodo,
  ]);
  const contribAnio = useMemo(() => {
    if (idCliente == null) {
      return acumuladoContribucionesAnio(
        () => undefined,
        [],
        anioGrafica,
        mostrarSueldos
      );
    }
    return acumuladoContribucionesAnio(
      (p) => getCumplimientoPeriodo(idCliente, p),
      getHistorialImpuestosCliente(idCliente),
      anioGrafica,
      mostrarSueldos
    );
  }, [
    idCliente,
    anioGrafica,
    mostrarSueldos,
    getCumplimientoPeriodo,
    getHistorialImpuestosCliente,
  ]);

  const cargar = useCallback(async () => {
    if (modo === "admin" && clienteId == null) {
      setData(null);
      setCargando(false);
      setError(null);
      return;
    }

    setCargando(true);
    setError(null);
    try {
      const params = alcanceASearchParams(alcance);
      const url =
        modo === "admin" && clienteId != null
          ? `/api/admin/cfdi/visor?clienteId=${clienteId}&${params}`
          : `/api/portal/hacienda/visor?${params}`;
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Error.");
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error.");
      setData(null);
    } finally {
      setCargando(false);
    }
  }, [
    modo,
    clienteId,
    alcance.desde.mes,
    alcance.desde.anio,
    alcance.hasta.mes,
    alcance.hasta.anio,
    alcance.preset,
    recargarSeñal,
  ]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const grupos: GrupoCategoriaVisor[] =
    data?.grupos ??
    (data?.categorias?.length
      ? [{ id: "ingresos", label: "Comprobantes", lineas: data.categorias }]
      : []);
  const maxCat = Math.max(
    ...grupos.flatMap((g) => g.lineas.map((c) => c.total)),
    1
  );
  const hayCfdi = grupos.some((g) => g.lineas.some((l) => l.total > 0));
  const unMes =
    data?.periodo.unMes ??
    (alcance.desde.mes === alcance.hasta.mes &&
      alcance.desde.anio === alcance.hasta.anio);

  const gruposPrincipales = grupos.filter((g) => g.id === "ingresos" || g.id === "gastos");

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <header className="min-w-0">
          <p className="text-[13px] font-semibold text-slate-500 mb-1">
            CFDI
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-slate-900 leading-tight">Visor fiscal</h1>
          <p className="text-[15px] text-slate-500 mt-1.5">
            {modo === "admin" && (clienteLabel || data?.cliente?.razonSocial) ? (
              <>
                <span className="font-bold text-violet-700">
                  {clienteLabel ?? data?.cliente?.razonSocial}
                </span>
                {" · "}
              </>
            ) : null}
            {data?.periodo.label ?? labelAlcance}
            {data?.regimen ? ` · ${data.regimen.nombre}` : ""}
          </p>
          {modo === "admin" && (
            <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase tracking-wider">
              Vista previa — igual que el portal del cliente
            </p>
          )}
        </header>
        <AlcancePeriodoCfdiSelector className="shrink-0 self-start" />
      </div>

      {modo === "admin" && clienteId == null && (
        <p className="text-sm font-bold text-slate-500 text-center py-12 rounded-2xl border border-dashed border-slate-200 bg-slate-50">
          Selecciona un cliente para ver su visor fiscal.
        </p>
      )}

      {error && fuente === "cfdi" && (
        <p className="text-sm font-bold text-red-600">{error}</p>
      )}

      {(modo === "portal" || clienteId != null) && (
        <div className="space-y-5">
          <PillPaginas
            acento="claro"
            size="sm"
            pillClassName="max-w-md"
            value={fuente}
            onChange={setFuente}
            opciones={[
              { value: "contabilidad", label: "Contabilidad" },
              { value: "cfdi", label: "CFDI" },
            ]}
            paneles={{
              contabilidad: (
            <section className="space-y-3">
              <p className="text-[15px] text-slate-500 leading-snug px-0.5">
                Revisado por tu despacho. Es la base de tu declaración.
              </p>
              {hayCierre ? (
                <div className="grid gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)] md:items-start md:gap-[18px]">
                  <div className="min-w-0 space-y-3">
                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                      <TarjetaCifra
                        label="Ingresos"
                        valor={fmtMxn(resumenCierre.ingresos)}
                      />
                      <TarjetaCifra
                        label="Gastos"
                        valor={fmtMxn(resumenCierre.gastos)}
                      />
                      <TarjetaCifra
                        label="Utilidad"
                        valor={fmtMxn(resumenCierre.utilidad)}
                        tono={
                          resumenCierre.utilidad < 0 ? "perdida" : "utilidad"
                        }
                      />
                    </div>
                    <GraficoIngresosEgresos
                      puntos={tendenciaCierre}
                      mesesActivos={historicoAnio.map((m) => m.mes)}
                      lineaSoloActivos
                      anio={anioGrafica}
                    />
                  </div>
                  <div className="flex flex-col gap-[18px]">
                  <PanelCierreLateral
                    tituloPeriodo={
                      unMes
                        ? MESES_NOM[alcance.desde.mes]
                        : (data?.periodo.label ?? labelAlcance)
                    }
                    resumen={resumenCierre}
                    ventasExentas={cierresRango.reduce(
                      (s, m) => s + (m.capturado ? m.ventasExentas : 0),
                      0
                    )}
                  />
                  <PanelAcumuladoAnio
                    anio={anioGrafica}
                    resumen={resumenAnio}
                    pagadoHacienda={contribAnio.pagado}
                    saldoFavor={contribAnio.saldoFavor}
                    pagadoPorConcepto={contribAnio.pagadoPorConcepto}
                    favorPorConcepto={contribAnio.favorPorConcepto}
                    meses={historicoAnio}
                    mesActivo={unMes ? alcance.desde.mes : null}
                    onElegir={(mes) =>
                      setRango(
                        { mes, anio: anioGrafica },
                        { mes, anio: anioGrafica }
                      )
                    }
                  />
                  </div>
                </div>
              ) : (
                <section
                  className={`${portalCard} !rounded-[1.25rem] !p-6 text-center`}
                >
                  <p className="text-[15px] font-semibold text-slate-800">
                    Aún no hay cierre de este periodo
                  </p>
                  <p className="text-[13px] text-slate-500 mt-1.5 leading-relaxed">
                    Cuando tu despacho revise los comprobantes y registre
                    ingresos y gastos, aquí verás el número definitivo.
                  </p>
                </section>
              )}
            </section>
              ),
              cfdi: cargando ? (
            <p className="text-sm font-bold text-slate-400 text-center py-12">
              Cargando visor…
            </p>
          ) : data ? (
            <>
              {hayCfdi && data.resumenMes ? (
                <div className="grid gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)] md:items-start md:gap-[18px]">
                  <div>
                  <ResumenMes
                    resumen={data.resumenMes}
                    perfil={data.perfil}
                    unMes={unMes}
                    modo={modo}
                    clienteId={clienteId}
                  />
                  </div>
                  <div>
                  <GraficoIngresosEgresos
                    puntos={data.tendenciaAnual ?? []}
                    mesesActivos={
                      data.mesesActivos ??
                      (unMes ? [alcance.desde.mes] : undefined)
                    }
                    anio={data.periodo.anioHasta ?? data.periodo.anio}
                  />
                  </div>
                </div>
              ) : (
                <section
                  className={`${portalCard} !rounded-[1.25rem] !p-6 text-center`}
                >
                  <p className="text-[15px] font-semibold text-slate-800">
                    Aún no hay XML de este periodo
                  </p>
                  <p className="text-[13px] text-slate-500 mt-1.5 leading-relaxed">
                    Cuando tu despacho cargue los CFDI, aquí verás ingresos de
                    clientes y gastos de proveedores. Tu declaración sigue en
                    Contabilidad.
                  </p>
                </section>
              )}

              {hayCfdi ? (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                    <p className={portalCardTitle}>Ingresos y gastos</p>
                    <div className="flex items-center gap-3 text-[9px] font-bold">
                      <span className="flex items-center gap-1.5 text-emerald-700">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                        Vigentes
                      </span>
                      <span className="flex items-center gap-1.5 text-red-600">
                        <span className="w-2.5 h-2.5 rounded-sm bg-red-400" />
                        Cancelados
                      </span>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {gruposPrincipales.map((grupo) => (
                      <div
                        key={grupo.id}
                        className={`${portalCard} !rounded-[1.25rem] !p-4 sm:!p-5`}
                      >
                        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 mb-3">
                          {grupo.label}
                        </p>
                        <ul className="space-y-2">
                          {grupo.lineas.map((cat) => (
                            <li
                              key={cat.id}
                              className="grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)_2.25rem] gap-2 items-center"
                            >
                              <p className="text-[11px] font-semibold text-slate-700 leading-snug pl-1.5 border-l-2 border-slate-200">
                                {cat.label}
                              </p>
                              <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                                {cat.vigentes > 0 && (
                                  <div
                                    className="h-full bg-emerald-500 transition-all"
                                    style={{
                                      width: `${(cat.vigentes / maxCat) * 100}%`,
                                    }}
                                  />
                                )}
                                {cat.cancelados > 0 && (
                                  <div
                                    className="h-full bg-red-400 transition-all"
                                    style={{
                                      width: `${(cat.cancelados / maxCat) * 100}%`,
                                    }}
                                  />
                                )}
                              </div>
                              <p className="text-xs font-black text-slate-800 text-right tabular-nums">
                                {cat.total}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {data.perfil === "asalariado" &&
                data.deducciones &&
                data.catalogoDeducciones && (
                  <DeduccionesDashboard
                    deducciones={data.deducciones}
                    catalogo={data.catalogoDeducciones}
                  />
                )}
            </>
          ) : null,
            }}
          />
        </div>
      )}
    </div>
  );
}

function DeduccionesDashboard({
  deducciones,
  catalogo,
}: {
  deducciones: ResumenDeduccionesAsalariado;
  catalogo: CategoriaDeduccion[];
}) {
  const pctUsado =
    deducciones.limiteDeduccion > 0
      ? Math.min(100, (deducciones.acumuladoEnTope / deducciones.limiteDeduccion) * 100)
      : 0;

  const montos = new Map(deducciones.porCategoria.map((p) => [p.id, p.monto]));

  return (
    <div className="space-y-6">
      <section className={portalCard}>
        <p className="text-[13px] font-semibold text-slate-500">
          Deducción general acumulada
        </p>
        <p className="text-[28px] font-bold tracking-tight text-slate-900 mt-1">{fmtMxn(deducciones.acumuladoEnTope, 2)}</p>
        <p className="text-[15px] text-slate-500 mt-1">
          Disponible para deducir:{" "}
          <strong className="text-slate-800">{fmtMxn(deducciones.disponibleDeducir, 2)}</strong>
        </p>
        <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-[var(--portal-navy)] rounded-full transition-all"
            style={{ width: `${pctUsado}%` }}
          />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-slate-500">15% ingresos anuales</p>
            <p className="font-semibold text-slate-900 mt-0.5">{fmtMxn(deducciones.topePorcentajeIngreso, 2)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-slate-500">5 UMA anuales</p>
            <p className="font-semibold text-slate-900 mt-0.5">{fmtMxn(deducciones.topeUmas, 2)}</p>
          </div>
        </div>
        <p className="text-[13px] text-slate-400 mt-3 leading-relaxed">
          Límite aplicable: el menor entre 15% de tus ingresos por nómina ({fmtMxn(deducciones.ingresoAnualNomina, 2)} acumulados en {new Date().getFullYear()}) y 5 UMA.
        </p>
      </section>

      <section className="space-y-3">
        <p className={portalCardTitle}>Deducciones que entran al tope</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {catalogo
            .filter((c) => c.entraAlTope)
            .map((c) => (
              <CardDeduccion key={c.id} cat={c} monto={montos.get(c.id) ?? 0} />
            ))}
        </div>
      </section>

      <section className="space-y-3">
        <p className={portalCardTitle}>Deducciones que no entran al tope</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {catalogo
            .filter((c) => !c.entraAlTope)
            .map((c) => (
              <CardDeduccion key={c.id} cat={c} monto={montos.get(c.id) ?? 0} />
            ))}
        </div>
      </section>
    </div>
  );
}

function CardDeduccion({
  cat,
  monto,
}: {
  cat: CategoriaDeduccion;
  monto: number;
}) {
  return (
    <div className={`${portalCard} py-5`}>
      <p className="text-sm font-bold text-slate-900">{cat.titulo}</p>
      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{cat.descripcion}</p>
      <p className="text-lg font-black text-[var(--portal-navy)] mt-3">{fmtMxn(monto, 2)}</p>
      <p className="text-[10px] text-slate-400 mt-2">{cat.fundamento}</p>
      <span
        className={`inline-block mt-3 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full ${
          cat.entraAlTope
            ? "bg-emerald-50 text-emerald-700"
            : "bg-amber-50 text-amber-800"
        }`}
      >
        {cat.entraAlTope ? "Entra al tope" : cat.limitePropio ?? "Límite independiente"}
      </span>
    </div>
  );
}

function TarjetaCifra({
  label,
  valor,
  tono = "neutro",
}: {
  label: string;
  valor: string;
  tono?: "neutro" | "utilidad" | "perdida";
}) {
  return (
    <div className={`${portalCard} !rounded-2xl !p-3.5 sm:!p-5`}>
      <p className={portalCardTitle}>{label}</p>
      <p
        className={`text-[17px] sm:text-[22px] font-semibold tabular-nums tracking-tight mt-1 leading-tight ${
          tono === "perdida"
            ? "text-red-600"
            : tono === "utilidad"
              ? "text-emerald-700"
              : "text-slate-900"
        }`}
      >
        {valor}
      </p>
    </div>
  );
}

function PanelCierreLateral({
  tituloPeriodo,
  resumen,
  ventasExentas,
}: {
  tituloPeriodo: string;
  resumen: {
    ingresos: number;
    gastos: number;
    utilidad: number;
  };
  ventasExentas: number;
}) {
  const total = resumen.ingresos + resumen.gastos;
  const pctIng = total > 0 ? (resumen.ingresos / total) * 100 : 0;
  const pctGas = total > 0 ? (resumen.gastos / total) * 100 : 0;
  const margen =
    resumen.ingresos > 0
      ? Math.round((resumen.utilidad / resumen.ingresos) * 1000) / 10
      : null;
  const ancho = anchoCifras([
    resumen.ingresos,
    resumen.gastos,
    resumen.utilidad,
  ]);

  return (
    <section
      className={`${portalCard} !rounded-[1.25rem] !p-4 sm:!p-5 flex flex-col gap-4`}
    >
      <div>
        <p className={portalCardTitle}>Resumen del periodo</p>
        <p className="text-[18px] font-semibold text-slate-900 tracking-tight mt-0.5">
          {tituloPeriodo}
        </p>
      </div>

      <ul className="space-y-2">
        <FilaCifra
          label="Ingresos"
          monto={resumen.ingresos}
          anchoDigitos={ancho}
          punto="bg-cyan-500"
        />
        <FilaCifra
          label="Gastos"
          monto={resumen.gastos}
          anchoDigitos={ancho}
          punto="bg-blue-900"
        />
        <FilaCifra
          label="Utilidad"
          monto={resumen.utilidad}
          anchoDigitos={ancho}
          tono={resumen.utilidad < 0 ? "perdida" : "utilidad"}
          punto={resumen.utilidad < 0 ? "bg-red-500" : "bg-emerald-600"}
        />
      </ul>

      <div>
        <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
          {pctIng > 0 ? (
            <div
              className="h-full bg-cyan-500"
              style={{ width: `${pctIng}%` }}
              title={`Ingresos ${Math.round(pctIng)}%`}
            />
          ) : null}
          {pctGas > 0 ? (
            <div
              className="h-full bg-blue-900"
              style={{ width: `${pctGas}%` }}
              title={`Gastos ${Math.round(pctGas)}%`}
            />
          ) : null}
        </div>
        <div className="mt-2 flex justify-between gap-2 text-[12px] font-semibold tabular-nums">
          <span className="text-cyan-700">Ingresos {Math.round(pctIng)}%</span>
          <span className="text-blue-900">Gastos {Math.round(pctGas)}%</span>
        </div>
      </div>

      {margen != null ? (
        <p className="text-[13px] text-slate-500">
          Margen{" "}
          <span
            className={`font-semibold tabular-nums ${
              margen < 0 ? "text-red-600" : "text-slate-800"
            }`}
          >
            {margen > 0 ? "+" : ""}
            {margen}%
          </span>
        </p>
      ) : null}

      {ventasExentas > 0 ? (
        <p className="text-[13px] text-slate-500">
          Ventas exentas {fmtMxn(ventasExentas)}
        </p>
      ) : null}

      <p className="text-[12px] text-slate-400 leading-relaxed mt-auto">
        Base de tu declaración de este periodo.
      </p>
    </section>
  );
}

function PanelAcumuladoAnio({
  anio,
  resumen,
  pagadoHacienda,
  saldoFavor,
  pagadoPorConcepto,
  favorPorConcepto,
  meses,
  mesActivo,
  onElegir,
}: {
  anio: number;
  resumen: {
    ingresos: number;
    gastos: number;
    utilidad: number;
    mesesConCierre: number;
  };
  pagadoHacienda: number;
  saldoFavor: number;
  pagadoPorConcepto: Array<{ etiqueta: string; monto: number }>;
  favorPorConcepto: Array<{ etiqueta: string; monto: number }>;
  meses: Array<{
    mes: number;
    utilidad: number;
  }>;
  mesActivo: number | null;
  onElegir: (mes: number) => void;
}) {
  const anchoResultado = anchoCifras([resumen.ingresos, resumen.gastos]);
  const anchoContrib = anchoCifras([
    pagadoHacienda,
    saldoFavor,
    ...pagadoPorConcepto.map((c) => c.monto),
    ...favorPorConcepto.map((c) => c.monto),
  ]);
  const anchoMeses = anchoCifras(meses.map((m) => m.utilidad));

  return (
    <section
      className={`${portalCard} !rounded-[1.25rem] !p-4 sm:!p-5 flex flex-col gap-4`}
    >
      <div>
        <p className={portalCardTitle}>Acumulado {anio}</p>
        <p
          className={`text-[22px] font-semibold tabular-nums tracking-tight mt-1 leading-none ${
            resumen.utilidad < 0 ? "text-red-600" : "text-emerald-700"
          }`}
        >
          {fmtMxn(resumen.utilidad)}
        </p>
        <p className="text-[12px] font-semibold text-slate-500 mt-1">
          Utilidad del ejercicio
        </p>
      </div>

      <ul className="space-y-2">
        <FilaCifra
          label="Ingresos"
          monto={resumen.ingresos}
          anchoDigitos={anchoResultado}
        />
        <FilaCifra
          label="Gastos"
          monto={resumen.gastos}
          anchoDigitos={anchoResultado}
        />
      </ul>

      <div className="border-t border-slate-100 pt-3">
        <p className={portalCardTitle}>Contribuciones</p>
        <ul className="mt-3 space-y-1.5">
          <FilaCifra
            label="Pagado a Hacienda"
            monto={pagadoHacienda}
            anchoDigitos={anchoContrib}
          />
          {pagadoPorConcepto.map((c) => (
            <FilaCifra
              key={`pag-${c.etiqueta}`}
              label={c.etiqueta}
              monto={c.monto}
              anchoDigitos={anchoContrib}
              sangria
            />
          ))}
        </ul>
        <div className="border-t border-slate-100 mt-3 pt-3">
          <ul className="space-y-1.5">
            <FilaCifra
              label="Saldo a favor"
              monto={saldoFavor}
              anchoDigitos={anchoContrib}
              tono={saldoFavor > 0 ? "utilidad" : "neutro"}
            />
            {favorPorConcepto.map((c) => (
              <FilaCifra
                key={`fav-${c.etiqueta}`}
                label={c.etiqueta}
                monto={c.monto}
                anchoDigitos={anchoContrib}
                tono={c.monto > 0 ? "utilidad" : "neutro"}
                sangria
              />
            ))}
          </ul>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed mt-3">
          Cada cifra va por su lado; no se compensan.
        </p>
      </div>

      {meses.length > 1 ? (
        <ul className="space-y-0.5">
          {meses.slice(-4).map((m) => {
              const activo = m.mes === mesActivo;
              return (
                <li key={m.mes}>
                  <button
                    type="button"
                    onClick={() => onElegir(m.mes)}
                    className={`w-full flex items-baseline justify-between gap-2 rounded-lg px-1.5 py-1.5 text-left ${
                      activo ? "bg-slate-50" : "hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`text-[12px] font-semibold ${
                        activo ? "text-slate-900" : "text-slate-500"
                      }`}
                    >
                      {MESES_NOM[m.mes].slice(0, 3)}
                    </span>
                    <span
                      className={`shrink-0 inline-flex items-baseline text-[12px] font-semibold tabular-nums ${
                        m.utilidad < 0 ? "text-red-600" : "text-emerald-700"
                      }`}
                    >
                      <span>$</span>
                      <span
                        className="text-right"
                        style={{ width: `${anchoMeses}ch` }}
                      >
                        {fmtCifraEntero(m.utilidad)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
        </ul>
      ) : null}

      <p className="text-[12px] text-slate-400 mt-auto">
        {resumen.mesesConCierre === 1
          ? `1 mes cerrado en ${anio}`
          : `${resumen.mesesConCierre} meses cerrados en ${anio}`}
      </p>
    </section>
  );
}

function fmtCifraEntero(n: number) {
  const cuerpo = Math.round(Math.abs(n)).toLocaleString("es-MX");
  return n < 0 ? `-${cuerpo}` : cuerpo;
}

function anchoCifras(valores: number[]) {
  if (valores.length === 0) return 1;
  return Math.max(1, ...valores.map((v) => fmtCifraEntero(v).length));
}

function FilaCifra({
  label,
  monto,
  anchoDigitos,
  tono = "neutro",
  punto,
  sangria = false,
}: {
  label: string;
  monto: number;
  anchoDigitos: number;
  tono?: "neutro" | "utilidad" | "perdida";
  punto?: string;
  sangria?: boolean;
}) {
  return (
    <li
      className={`flex items-baseline justify-between gap-3 ${
        sangria ? "pl-3" : ""
      }`}
    >
      <span
        className={`flex items-center gap-2 font-semibold ${
          sangria
            ? "text-[12px] text-slate-400"
            : "text-[13px] text-slate-500"
        }`}
      >
        {punto ? (
          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${punto}`} />
        ) : null}
        {label}
      </span>
      <span
        className={`shrink-0 inline-flex items-baseline font-semibold tabular-nums tracking-tight ${
          sangria ? "text-[13px]" : "text-[15px]"
        } ${
          tono === "perdida"
            ? "text-red-600"
            : tono === "utilidad"
              ? "text-emerald-700"
              : sangria
                ? "text-slate-600"
                : "text-slate-900"
        }`}
      >
        <span>$</span>
        <span className="text-right" style={{ width: `${anchoDigitos}ch` }}>
          {fmtCifraEntero(monto)}
        </span>
      </span>
    </li>
  );
}

function ResumenMes({
  resumen,
  perfil,
  unMes,
  modo,
  clienteId,
}: {
  resumen: ResumenMesCfdi;
  perfil: "asalariado" | "actividad";
  unMes: boolean;
  modo: "portal" | "admin";
  clienteId: number | null;
}) {
  const { setRango } = useAlcanceCfdi();
  const labelIngresos =
    perfil === "asalariado" ? "Ingresos por nómina" : "Ingresos facturados";
  const labelGastos =
    perfil === "asalariado" ? "Gastos con factura" : "Gastos comprobados";
  const esUtilidad = resumen.diferenciaMes >= 0;
  const etiquetaPeriodo = unMes ? "mes" : "periodo";

  const margenPct =
    resumen.ingresosMes > 0
      ? Math.round((resumen.diferenciaMes / resumen.ingresosMes) * 1000) / 10
      : null;

  const vs = resumen.vsMesAnterior;

  const fmtDelta = (pct: number | null): ReactNode =>
    pct == null ? (
      "—"
    ) : (
      <span className="inline-flex items-center gap-0.5">
        <FlechaDelta subida={pct >= 0} />
        {Math.abs(pct)}%
      </span>
    );

  const hrefClientes =
    modo === "admin" && clienteId != null
      ? `/cfdi?cliente=${clienteId}&tab=clientes`
      : modo === "portal"
        ? "/portal/hacienda/clientes"
        : null;
  const hrefProveedores =
    modo === "admin" && clienteId != null
      ? `/cfdi?cliente=${clienteId}&tab=proveedores`
      : modo === "portal"
        ? "/portal/hacienda/proveedores"
        : null;

  const irMesAnterior = () => {
    if (!vs) return;
    setRango(
      { mes: vs.mes, anio: vs.anio },
      { mes: vs.mes, anio: vs.anio }
    );
  };

  return (
    <section className={`${portalCard} !rounded-[1.25rem] !p-4 sm:!p-5 space-y-2.5 h-full flex flex-col`}>
      <p className={portalCardTitle}>
        {unMes ? "Resumen del mes" : "Resumen del periodo"}
      </p>
      <div className="grid gap-2 flex-1 auto-rows-fr">
        <Metrica
          label={labelIngresos}
          valor={fmtMxn(resumen.ingresosMes, 2)}
          cfdi={resumen.cfdiIngresos}
          href={hrefClientes}
          hrefLabel="Ver clientes"
        />
        <Metrica
          label={labelGastos}
          valor={fmtMxn(resumen.gastosMes, 2)}
          cfdi={resumen.cfdiGastos}
          href={hrefProveedores}
          hrefLabel="Ver proveedores"
        />
        <Metrica
          label={`Resultado del ${etiquetaPeriodo}`}
          valor={
            resumen.diferenciaMes < 0
              ? `-${fmtMxn(Math.abs(resumen.diferenciaMes), 2)}`
              : fmtMxn(resumen.diferenciaMes, 2)
          }
          cfdi={resumen.cfdiIngresos + resumen.cfdiGastos}
          destacar
          utilidad={esUtilidad}
          info={`Utilidad o pérdida del ${etiquetaPeriodo} según tus CFDI vigentes: ingresos menos egresos. Positivo = utilidad; negativo = pérdida.`}
        />
      </div>

      {/* Chips grises en una sola fila */}
      <div className="mt-auto pt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
        <ChipDato
          etiqueta="Margen"
          valor={margenPct == null ? "—" : `${margenPct >= 0 ? "+" : ""}${margenPct}%`}
          titulo="Resultado ÷ ingresos del periodo"
        />
        <ChipDato
          etiqueta="Cancel."
          valor={String(resumen.cfdiCancelados ?? 0)}
          titulo="CFDI cancelados en este periodo"
        />
        <ChipDato
          etiqueta={vs ? `Ingr. vs ${vs.label}` : "Ingr. vs ant."}
          valor={fmtDelta(vs?.deltaIngresosPct ?? null)}
          titulo={
            vs
              ? `Ingresos vs ${vs.label}. Clic para abrir ese mes.`
              : "Solo disponible al ver un mes"
          }
          onClick={vs ? irMesAnterior : undefined}
        />
        <ChipDato
          etiqueta={vs ? `Gastos vs ${vs.label}` : "Gastos vs ant."}
          valor={fmtDelta(vs?.deltaGastosPct ?? null)}
          titulo={
            vs
              ? `Gastos vs ${vs.label}. Clic para abrir ese mes.`
              : "Solo disponible al ver un mes"
          }
          onClick={vs ? irMesAnterior : undefined}
        />
      </div>
    </section>
  );
}

function FlechaDelta({ subida }: { subida: boolean }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={subida ? "text-emerald-600" : "text-red-600"}
      aria-hidden
    >
      <polyline points={subida ? "5 15 12 8 19 15" : "5 9 12 16 19 9"} />
    </svg>
  );
}

function ChipDato({
  etiqueta,
  valor,
  titulo,
  onClick,
}: {
  etiqueta: string;
  valor: ReactNode;
  titulo?: string;
  onClick?: () => void;
}) {
  const clase = `rounded-lg border border-slate-200 bg-slate-50 text-slate-700 px-2 py-3 text-center min-w-0 ${
    onClick
      ? "cursor-pointer hover:bg-slate-100 hover:ring-2 hover:ring-slate-300/80 active:scale-[0.98] transition"
      : ""
  }`;

  const contenido = (
    <>
      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400 truncate leading-none">
        {etiqueta}
      </p>
      <div className="text-sm sm:text-base font-black tabular-nums text-slate-800 mt-1.5 leading-none truncate flex items-center justify-center">
        {valor}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={titulo} className={clase}>
        {contenido}
      </button>
    );
  }

  return (
    <div title={titulo} className={clase}>
      {contenido}
    </div>
  );
}

function IconoInfo({ texto }: { texto: string }) {
  return (
    <span className="relative inline-flex group">
      <button
        type="button"
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-200/80 text-slate-500 hover:bg-slate-300/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-navy)]"
        aria-label="Más información"
      >
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 bottom-full z-50 mb-2 w-52 -translate-x-1/2 rounded-xl bg-slate-900 px-3 py-2 text-[10px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {texto}
      </span>
    </span>
  );
}

function Metrica({
  label,
  valor,
  cfdi,
  destacar,
  utilidad,
  info,
  href,
  hrefLabel,
}: {
  label: string;
  valor: string;
  cfdi: number;
  destacar?: boolean;
  utilidad?: boolean;
  info?: string;
  href?: string | null;
  hrefLabel?: string;
}) {
  const cuerpo = (
    <>
      <div className="min-w-0 flex-1 rounded-l-lg bg-slate-50 px-3 py-2.5 flex flex-col justify-center">
        <div className="flex items-center gap-1">
          <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 leading-tight">
            {label}
          </p>
          {info && <IconoInfo texto={info} />}
          {href && (
            <span className="ml-auto text-[8px] font-black uppercase tracking-wider text-violet-500 opacity-0 group-hover:opacity-100 transition-opacity">
              {hrefLabel ?? "Ver"} →
            </span>
          )}
        </div>
        <p
          className={`text-base sm:text-lg font-black mt-0.5 truncate tabular-nums ${
            destacar
              ? utilidad
                ? "text-emerald-600"
                : "text-red-600"
              : "text-slate-900"
          }`}
        >
          {valor}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-center justify-center rounded-r-lg border-l border-slate-100 bg-white px-2.5 py-2 min-w-[3rem]">
        <p className="text-base font-black text-slate-800 leading-none tabular-nums">{cfdi}</p>
        <p className="text-[7px] font-black uppercase tracking-wider text-slate-400 mt-0.5">
          CFDI
        </p>
      </div>
    </>
  );

  const baseCls =
    "flex h-full rounded-lg border border-slate-100 bg-white";

  if (href) {
    return (
      <Link
        href={href}
        className={`${baseCls} portal-hover-lift group hover:border-[var(--portal-navy-border)] hover:ring-2 hover:ring-[var(--portal-navy-soft)]`}
        title={hrefLabel}
      >
        {cuerpo}
      </Link>
    );
  }

  return <div className={baseCls}>{cuerpo}</div>;
}
