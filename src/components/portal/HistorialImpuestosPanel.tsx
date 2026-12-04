"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { type Cliente, type Periodo } from "@/lib/clientes";
import { hrefDeclaraciones } from "@/lib/portal/href-declaraciones";
import { useClientes } from "@/context/ClientesContext";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import {
  type CategoriaId,
  asegurarBloques,
  esSinPagoImpuestos,
  previewPublicado,
  categoriaConPagoEnRegistro,
  getSubtotalCategoria,
  getFechaLimiteCategoria,
  limiteVencido,
  pagoValidadoCategoria,
  pagoTardeCategoria,
  tieneComprobantePagoCategoria,
  categoriaTieneExtemporaneo,
} from "@/lib/cumplimiento";
import { categoriasHabilitadasCliente } from "@/lib/config-cumplimiento-cliente";
import BotonExportarCumplimientoAnual from "@/components/portal/BotonExportarCumplimientoAnual";
import PortalResumenAnioBarras, {
  type EstadoMesBarra,
} from "@/components/portal/PortalResumenAnioBarras";
import PortalInvitarAmigos from "@/components/portal/PortalInvitarAmigos";

const CALENDLY_ASESORIA = "https://calendly.com/rdcontadores/asesoria";

type Estado =
  | "pagado"
  | "extemporaneo"
  | "en_revision"
  | "cero"
  | "pendiente"
  | "vencido"
  | "sin_dato";

type CeldaMes = {
  mes: number; // 1..12
  estado: Estado;
  monto: number;
  pagadoEn?: string;
};

type FilaCategoria = {
  categoria: CategoriaId;
  meses: CeldaMes[];
  totalPagado: number;
};

type Props = { cliente: Cliente; bloque?: "ambos" | "historial" | "dudas" };

export default function HistorialImpuestosPanel({ cliente, bloque = "ambos" }: Props) {
  const router = useRouter();
  const {
    getHistorialImpuestosCliente,
    getCumplimientoPeriodo,
    periodoFiscalVigente,
  } = useClientes();

  const cats = categoriasHabilitadasCliente(cliente);
  const anioVista = periodoFiscalVigente.anio;
  const mesFiscal = periodoFiscalVigente.mes + 1;

  const filas = useMemo<FilaCategoria[]>(() => {
    return cats.map((cat) => {
      const historial = getHistorialImpuestosCliente(cliente.id, cat).filter(
        (h) => h.anio === anioVista
      );
      const porMes = new Map(historial.map((h) => [h.mes, h]));

      const meses: CeldaMes[] = Array.from({ length: 12 }, (_, i) => {
        const mes = i + 1;
        const periodo: Periodo = { mes: i, anio: anioVista };
        const regRaw = getCumplimientoPeriodo(cliente.id, periodo);
        const reg = regRaw ? asegurarBloques(regRaw) : undefined;
        const hist = porMes.get(i);

        const fl = reg ? getFechaLimiteCategoria(reg, cat) : "";
        const yaVencio = !!fl && limiteVencido(fl);
        const conComprobante = reg ? tieneComprobantePagoCategoria(reg, cat) : false;
        const validado = reg ? pagoValidadoCategoria(reg, cat) : false;
        const tarde = reg
          ? reg.pagoFechaCategorias?.[cat]
            ? pagoTardeCategoria(reg, cat)
            : categoriaTieneExtemporaneo(reg, cat)
          : false;

        // Comprobante de un mes vencido, todavía sin confirmar.
        if (conComprobante && yaVencio && !validado) {
          return {
            mes,
            estado: "en_revision",
            monto: hist?.monto || (reg ? getSubtotalCategoria(reg, cat) : 0),
          };
        }

        // 1) Pagado/validado/extemporáneo: hay entrada en historial
        if (hist && hist.monto > 0) {
          return {
            mes,
            estado: tarde ? "extemporaneo" : "pagado",
            monto: hist.monto,
            pagadoEn: hist.pagadoEn,
          };
        }

        // 2) Sin pago (declaración en ceros)
        if (esSinPagoImpuestos(reg)) {
          return { mes, estado: "cero", monto: 0 };
        }

        // 3) Sin previo o sin pago en preview → considerar como sin obligación
        const hayPrevio = previewPublicado(reg);
        const aplicaCat = reg ? categoriaConPagoEnRegistro(reg, cat) : false;
        const subtotal = reg ? getSubtotalCategoria(reg, cat) : 0;

        if (reg && hayPrevio && aplicaCat && subtotal > 0) {
          if (validado && conComprobante) {
            // Edge case: validado pero la entrada de historial no llegó (no
            // debería pasar). Lo tratamos como pagado.
            return {
              mes,
              estado: tarde ? "extemporaneo" : "pagado",
              monto: subtotal,
            };
          }
          if (yaVencio) {
            return { mes, estado: "vencido", monto: subtotal };
          }
          return { mes, estado: "pendiente", monto: subtotal };
        }

        // 4) Mes futuro (después del periodo fiscal vigente) o sin información
        if (mes > mesFiscal) return { mes, estado: "sin_dato", monto: 0 };
        // Mes pasado sin obligación detectable → sin datos
        return { mes, estado: "sin_dato", monto: 0 };
      });

      const totalPagado = meses
        .filter((m) => m.estado === "pagado" || m.estado === "extemporaneo")
        .reduce((s, m) => s + m.monto, 0);

      return { categoria: cat, meses, totalPagado };
    });
  }, [
    cats,
    cliente.id,
    anioVista,
    mesFiscal,
    getHistorialImpuestosCliente,
    getCumplimientoPeriodo,
  ]);

  const algunaActiva = filas.length > 0;
  const mesesVista = useMemo(
    () => mesesSat(filas),
    [filas]
  );
  const barras = useMemo(
    () =>
      mesesVista.map((m) => ({
        mes: m.mes,
        label: INICIALES[m.mes - 1] ?? "",
        estado: estadoBarra(m.estado, m.mes, mesFiscal),
      })),
    [mesesVista, mesFiscal]
  );
  const pendientesBarras = mesesVista.filter(
    (m) => m.estado === "vencido" || m.estado === "pendiente"
  ).length;
  const primerPendiente = mesesVista.find(
    (m) => m.estado === "vencido" || m.estado === "pendiente"
  );

  return (
    <>
      {(bloque === "ambos" || bloque === "historial") && algunaActiva && (
        <section>
          <PortalSectionTitle
            icon={<IconoCalendario />}
            action={<BotonExportarCumplimientoAnual cliente={cliente} />}
          >
            Historial {anioVista}
          </PortalSectionTitle>
          <div className="space-y-3 rounded-[20px] bg-white px-3 py-3.5 shadow-[var(--portal-shadow-card)]">
            <PortalResumenAnioBarras
              meses={barras}
              pendientes={pendientesBarras}
              pagarHref={
                primerPendiente
                  ? hrefDeclaraciones(
                      { mes: primerPendiente.mes - 1, anio: anioVista },
                      "comprobante"
                    )
                  : undefined
              }
              pagarLabel="Pagar ahora"
              alDia="Estás al día"
              onMes={(mes) => {
                router.push(hrefDeclaraciones({ mes: mes - 1, anio: anioVista }));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        </section>
      )}

      {(bloque === "ambos" || bloque === "dudas") && (
      <section>
        <PortalSectionTitle icon={<IconoPregunta />}>
          ¿Dudas con tus impuestos?
        </PortalSectionTitle>
        <div className="rounded-[20px] bg-white px-3.5 py-3.5 shadow-[var(--portal-shadow-card)]">
          <p className="mb-3 text-[13px] leading-relaxed text-[#8a8aa0]">
            Agenda una asesoría o escríbele a tu contador.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <a
              href={CALENDLY_ASESORIA}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-[12px] bg-[#1a164d] text-[14px] font-semibold text-white"
            >
              <IconoCalendario />
              Agendar
            </a>
            <a
              href="mailto:cp.aaronr@rdcontadores.com?subject=Duda%20sobre%20mis%20impuestos"
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-[12px] bg-[#e8e8f0] text-[14px] font-semibold text-[#1a164d]"
            >
              <IconoCorreo />
              Escribir
            </a>
          </div>
        </div>
      </section>
      )}

      {bloque !== "historial" ? (
      <div className="mt-8 text-center">
        <PortalInvitarAmigos />
      </div>
      ) : null}
    </>
  );
}

function estadoBarra(estado: Estado, mes: number, mesFiscal: number): EstadoMesBarra {
  if (estado === "pagado") return "a_tiempo";
  if (estado === "extemporaneo") return "tarde";
  if (estado === "en_revision") return "en_revision";
  if (estado === "vencido" || estado === "pendiente") return "pendiente";
  if (mes > mesFiscal) return "futuro";
  return "sin_cuota";
}

const INICIALES = ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

function mesesSat(filas: FilaCategoria[]): CeldaMes[] {
  const sat = filas.find((f) => f.categoria === "federales");
  if (sat) return sat.meses;
  return Array.from({ length: 12 }, (_, i) => {
    const celdas = filas.map((f) => f.meses[i]).filter(Boolean);
    const estado = peorEstado(celdas.map((c) => c.estado));
    const monto = celdas.reduce((s, c) => s + c.monto, 0);
    return { mes: i + 1, estado, monto };
  });
}

function peorEstado(estados: Estado[]): Estado {
  const orden: Estado[] = [
    "vencido",
    "en_revision",
    "extemporaneo",
    "pendiente",
    "pagado",
    "cero",
    "sin_dato",
  ];
  for (const e of orden) if (estados.includes(e)) return e;
  return "sin_dato";
}

function IconoCalendario() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function IconoCorreo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function IconoPregunta() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.5 1-1.5 2" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export { CALENDLY_ASESORIA };
