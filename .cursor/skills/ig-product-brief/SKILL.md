---
name: ig-product-brief
description: >-
  Extrae hechos reales del CRM/código y arma un brief listo para pegar en
  Claude con /ig-reel (o /ig-caption, /ig-carousel). Use when the user asks
  for Instagram, Reels, redes sociales, contenido, captions, hooks, o un brief
  para el Instagram agent skill a partir del producto o del repo.
---

# ig-product-brief

Convierte cambios o capacidades **reales** de este producto (RDC CRM / portal)
en un brief de una sola idea, listo para Claude +
[instagram-agent-skill](https://github.com/Jakeschincariol/instagram-agent-skill).

**No escribas el Reel aquí.** No inventes métricas, clientes ni resultados.
Tu salida es el bloque `IG BRIEF` de abajo.

## Cuándo

- “Hazme un Reel / contenido de Instagram de esto”
- “Brief para /ig-reel”
- “Qué publicar de Cobranza / portal / CFDI…”
- Tras un feature o fix que valga la pena contar

## Pasos

1. **Acota la idea.** Si el usuario no apunta a un área, pregunta una sola
   vez: ¿feature reciente, dolor del contador, o beneficio del portal cliente?
2. **Lee el código / git**, no inventes. Prioriza:
   - `git log -15 --oneline` y el diff del cambio si hablan de “esto”
   - Rutas admin: `cobranza`, `recordatorios` (cobro manual), `cfdi`,
     `cumplimiento`, `banco`, `clientes`, `presupuestos`
   - Portal cliente y flujos de pago / comprobantes / facturas
3. **Una sola idea.** Si hay dos, elige la más concreta y di “esto es 2 Reels”.
4. **Números.** Solo si están en código, commits, o los dio el usuario.
   Si faltan, deja `{{tu número}}` y márcalo en Gaps.
5. **Off-limits.** Nunca nombres clientes reales, RFCs, montos de cuentas
   ajenas, ni datos de producción. Habla del producto/flujo, no de un caso
   confidencial.
6. **Entrega solo el brief** (más 1–3 bullets de Gaps si aplica). Luego:
   “Pégalo en Claude y corre `/ig-reel`.”

## Formato de salida (obligatorio)

```text
IG BRIEF — listo para /ig-reel
==============================
Producto:     RDC CRM (cobranza / portal contadores)
Audiencia:   <quién mira el Reel; específico>
Dolor:       <qué les duele hoy, en una frase>
Idea cruda:  <una oración con el hecho verdadero>
Qué pasó:    <cambio o capacidad concreta, sin humo>
A quién:     <admin RDC / cliente del portal / ambos>
Costo o ganancia: <tiempo, errores evitados, claridad — o {{tu número}}>
Prueba usable:
  - <hecho verificable en el repo o dicho por el usuario>
  - …
Ángulo sugerido: <Time Collapse | Cost Confession | Nobody Tells You | Steal | …>
Off-limits:  <lo que no se puede decir en cámara>
CTA keyword: <una palabra o "definir en voice.md">

Pegar en Claude:
/ig-reel <Idea cruda en una línea, con el número si existe>
```

## Ángulos que suelen encajar con este CRM

| Ángulo | Cuándo usarlo |
| --- | --- |
| Time Collapse | Un flujo que antes era manual/lento (cobranza, recordatorios, CFDI) |
| Nobody Tells You | Un detalle de UX que solo ve quien cobra todos los meses |
| Cost Confession | Tiempo quemado en seguimiento de pagos / comprobantes |
| The Steal | Un atajo concreto (filtro, periodo, export, panel) |
| Before/After | Admin vs portal, o “antes Excel / ahora pantalla” |

## Ejemplo

Usuario: “brief del selector de periodo nuevo”

```text
IG BRIEF — listo para /ig-reel
==============================
Producto:     RDC CRM (barra admin)
Audiencia:   Contadores y dueños de despacho que viven en el CRM todo el día
Dolor:       Cambiar de mes es fricción; pierdes el hilo de la cobranza
Idea cruda:  El periodo ahora se cambia con flechas o un click al mes, con el día de hoy en el icono
Qué pasó:    Rediseño del selector de periodo en la top bar (flechas + rejilla al click)
A quién:     Admin RDC
Costo o ganancia: {{segundos ahorrados por cambio de mes}} o menos clics por consulta
Prueba usable:
  - Flechas ‹ › para mes adyacente
  - Click en el nombre del mes abre Ene–Dic
  - Icono de calendario muestra el día de hoy
Ángulo sugerido: The Steal / Time Collapse
Off-limits:  Datos de clientes, montos reales de cartera
CTA keyword: definir en voice.md

Pegar en Claude:
/ig-reel el periodo del CRM ahora se cambia con flechas o un click al mes, sin pelear con dos dropdowns
```

## Qué no hacer

- No redactar guion, hooks ni captions (eso es `/ig-reel` + `/ig-human` + `/ig-caption` en Claude).
- No fabricar “ahorramos 10 horas” sin fuente.
- No mezclar tres features en un brief.
- No pedir publicar ni automatizar Instagram.
