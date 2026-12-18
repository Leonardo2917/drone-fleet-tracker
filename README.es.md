# Drone Fleet Tracker

Mapa en vivo, reproducción y métricas diarias de una flota simulada de drones de domicilios. Hecho con Next.js, React, Leaflet y Recharts, y publicado como sitio estático.

[English version](README.md) · **Demo en vivo:** `https://leonardo2917.github.io/drone-fleet-tracker/`

## Qué hace

- **Mapa en vivo:** 9 drones vuelan desde 3 hubs hasta los clientes y regresan. Cada dron tiene el color de su estado (volando, entregando, regresando) y una línea punteada hacia su destino. Los pedidos abiertos salen en rojo mientras esperan dron y en azul cuando ya hay uno en camino. Las entregas recientes son puntos verdes.
- **Control del tiempo:** reproducir, pausar, velocidades de 1× a 600×, una barra para saltar a cualquier hora del día y un botón **Live** que se sincroniza con el reloj real.
- **KPIs de operación:** pedidos recibidos, entregados, % a tiempo (promesa de 30 minutos), tiempo promedio de entrega, pedidos esperando dron y drones en el aire.
- **Lista de drones:** estado, pedido actual, tiempo estimado de llegada y batería de cada dron. Al hacer clic en uno se resalta y se mantiene en pantalla.
- **Gráficas:** entregas por hora (a tiempo vs. tarde) y tiempo promedio de entrega frente a la meta de 30 minutos.
- **Eventos:** pedidos recibidos, despegues, entregas (las tardías en rojo) y regresos.
- Se adapta a computador y celular, en modo claro y oscuro.

## Cómo funciona la simulación

Todo el día se calcula al inicio a partir de una semilla (`lib/sim.ts`), así la interfaz solo pregunta *"¿dónde está todo en el instante t?"*. Por eso reproducir, pausar, cambiar la velocidad o saltar en el tiempo es instantáneo y siempre coherente.

1. **Demanda:** los pedidos llegan como un proceso de Poisson que sigue una curva diaria con picos al almuerzo y a la cena. Los destinos quedan entre 0,8 y 5 km de un hub.
2. **Despacho:** cada pedido se asigna al dron de su hub que pueda despegar primero. Un dron solo despega si tiene batería para ida y vuelta más 20 % de reserva; si no, carga primero.
3. **Modelo de vuelo:** crucero a 15 m/s, 60 s suspendido para soltar el paquete, 35 min de vuelo por batería y 45 min para carga completa.
4. **Resultado:** cada dron tiene una línea de tiempo de segmentos (cargando, listo, volando, entregando, regresando). La posición y la batería se interpolan dentro de cada segmento.

Los picos generan colas y entregas tardías, que es justo lo que un dashboard de operación debe mostrar. Cada día del calendario es un escenario distinto; agrega `?seed=123` a la URL para repetir uno específico.

## Cómo correrlo

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # pruebas de la simulación
npm run build      # sitio estático en ./out
```

## Publicarlo gratis

**GitHub Pages:** sube el código a `main` y en el repo entra a *Settings > Pages > Source* y elige **GitHub Actions**. El workflow incluido corre las pruebas, compila y publica el sitio.

**Vercel o Netlify:** importa el repo; no necesita configuración.

## Estructura

```
lib/sim.ts               Motor de simulación y consultas por tiempo (TypeScript puro, sin interfaz)
lib/ui.ts                Colores y etiquetas
components/FleetApp.tsx  Reloj, estado y diseño de la página
components/FleetMap.tsx  Mapa Leaflet (solo se carga en el navegador)
components/*.tsx         Controles, lista de drones, gráfica, eventos
test/sim.test.ts         Pruebas de determinismo, batería e integridad de las líneas de tiempo
```

## Tecnologías

Next.js (export estático) · React · TypeScript · Leaflet / react-leaflet · OpenStreetMap · Recharts · Node test runner · GitHub Actions / Pages

Todos los datos son simulados: no hay empresa, drones ni clientes reales. Datos del mapa © colaboradores de OpenStreetMap.

## Licencia

MIT
