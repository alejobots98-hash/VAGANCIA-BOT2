const path = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");

const FUENTE_OK = !!GlobalFonts.registerFromPath(
  path.join(__dirname, "fonts", "Poppins-Bold.ttf"),
  "Poppins"
);

if (!FUENTE_OK) {
  console.error("❌ No se pudo cargar fonts/Poppins-Bold.ttf. Los textos no se van a ver.");
} else {
  console.log("🔤 Fuente Poppins cargada");
}

const W = 1400;
const PANEL_W = 610;
const PANEL_H = 540;
const GAP_X = 40;
const GAP_Y = 36;
const START_Y = 270;
const ROW_H = 33;
const MAX_FILAS = 10;
// Espacio reservado para el pie. Con 4 clases el alto da 1500, como antes.
const PIE_ESPACIO = 114;

const PALETA_HOMBRE = {
  fondoTop: "#14100a",
  fondoBot: "#060503",
  glow: "rgba(201, 162, 39, 0.35)",
  acento: "#C9A227",
  acentoClaro: "#F3D27A",
  panel: "rgba(20, 16, 8, 0.92)",
  divisor: "#5a4a20",
  filaDestacada: "rgba(90, 70, 20, 0.6)",
  muted: "#CDB98A",
  etiqueta: "JUGADORES",
  color: 0xc9a227,
};

const PALETA_MUJER = {
  fondoTop: "#22041a",
  fondoBot: "#060108",
  glow: "rgba(190, 20, 110, 0.55)",
  acento: "#D62A8C",
  acentoClaro: "#FF96CD",
  panel: "rgba(18, 4, 16, 0.92)",
  divisor: "#5a1441",
  filaDestacada: "rgba(78, 12, 52, 1)",
  muted: "#C8A0B9",
  etiqueta: "JUGADORAS",
  color: 0xd62a8c,
};

const cacheInsignias = new Map();

async function cargarInsignia(url) {
  if (cacheInsignias.has(url)) return cacheInsignias.get(url);

  const res = await fetch(url);
  if (!res.ok) throw new Error(`No pude bajar la insignia: ${url} (${res.status})`);

  const img = await loadImage(Buffer.from(await res.arrayBuffer()));
  cacheInsignias.set(url, img);
  return img;
}

function rectRedondeado(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function recortarTexto(ctx, texto, maxW) {
  if (ctx.measureText(texto).width <= maxW) return texto;

  let t = texto;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) {
    t = t.slice(0, -1);
  }
  return t + "…";
}

// Alto de la imagen según la cantidad de clases: 2 por fila.
function calcularAlto(cantidadClases) {
  const filas = Math.ceil(cantidadClases / 2);
  return START_Y + filas * PANEL_H + (filas - 1) * GAP_Y + PIE_ESPACIO;
}

async function renderClasesImage({ titulo, subtitulo, pie, clases, jugadores, paleta }) {
  if (!FUENTE_OK) {
    throw new Error("Fuente Poppins no cargada: revisá fonts/Poppins-Bold.ttf");
  }

  const entradas = Object.entries(clases);
  const H = calcularAlto(entradas.length);

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Fondo
  const fondo = ctx.createLinearGradient(0, 0, 0, H);
  fondo.addColorStop(0, paleta.fondoTop);
  fondo.addColorStop(1, paleta.fondoBot);
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, W, H);

  // Resplandor superior
  const glow = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, 800);
  glow.addColorStop(0, paleta.glow);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Título con sombra
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.shadowColor = paleta.acento;
  ctx.shadowBlur = 30;
  ctx.fillStyle = "#FFF5FA";
  ctx.font = "92px Poppins";
  ctx.fillText(titulo, W / 2, 58);
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = paleta.acentoClaro;
  ctx.font = "34px Poppins";
  ctx.fillText(subtitulo, W / 2, 170);

  // Línea separadora superior
  ctx.strokeStyle = paleta.acento;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(120, 232);
  ctx.lineTo(W - 120, 232);
  ctx.stroke();

  // Paneles por clase
  const START_X = (W - (PANEL_W * 2 + GAP_X)) / 2;

  for (let idx = 0; idx < entradas.length; idx++) {
    const [letra, info] = entradas[idx];
    const col = idx % 2;
    const fila = Math.floor(idx / 2);
    // Si la última clase queda sola en su fila, se centra
    const solaEnFila = entradas.length % 2 === 1 && idx === entradas.length - 1;
    const x = solaEnFila ? (W - PANEL_W) / 2 : START_X + col * (PANEL_W + GAP_X);
    const y = START_Y + fila * (PANEL_H + GAP_Y);

    const integrantes = (jugadores || []).filter((j) => j.clase === letra);

    // Panel
    rectRedondeado(ctx, x, y, PANEL_W, PANEL_H, 22);
    ctx.fillStyle = paleta.panel;
    ctx.fill();
    ctx.strokeStyle = paleta.acento;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Insignia
    const insignia = await cargarInsignia(info.imagen);
    ctx.drawImage(insignia, x + 22, y + 20, 104, 104);

    // Encabezado
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = paleta.acentoClaro;
    ctx.font = "20px Poppins";
    ctx.fillText(`CLASE ${letra}`, x + 146, y + 26);

    ctx.fillStyle = "#FFF5FA";
    ctx.font = "28px Poppins";
    ctx.fillText(recortarTexto(ctx, info.nombre, PANEL_W - 170), x + 146, y + 52);

    ctx.fillStyle = paleta.muted;
    ctx.font = "20px Poppins";
    ctx.fillText(`${integrantes.length} ${paleta.etiqueta}`, x + 146, y + 90);

    // Divisor
    ctx.strokeStyle = paleta.divisor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 138);
    ctx.lineTo(x + PANEL_W - 22, y + 138);
    ctx.stroke();

    // Filas
    if (integrantes.length === 0) {
      ctx.fillStyle = paleta.muted;
      ctx.font = "22px Poppins";
      ctx.fillText("Sin registros todavía", x + 30, y + 152);
      continue;
    }

    const mostrar = integrantes.slice(0, MAX_FILAS);

    mostrar.forEach((j, i) => {
      const ry = y + 150 + i * ROW_H;

      if (i < 3) {
        rectRedondeado(ctx, x + 16, ry - 2, PANEL_W - 32, ROW_H - 4, 8);
        ctx.fillStyle = paleta.filaDestacada;
        ctx.fill();
      }

      ctx.textAlign = "right";
      ctx.fillStyle = paleta.acentoClaro;
      ctx.font = "20px Poppins";
      ctx.fillText(`${i + 1}`, x + 62, ry + 5);

      ctx.textAlign = "left";
      ctx.fillStyle = "#FFF5FA";
      ctx.font = "22px Poppins";
      ctx.fillText(
        recortarTexto(ctx, j.nombre || "Sin nombre", PANEL_W - 130),
        x + 80,
        ry + 4
      );
    });

    if (integrantes.length > MAX_FILAS) {
      ctx.textAlign = "left";
      ctx.fillStyle = paleta.muted;
      ctx.font = "20px Poppins";
      ctx.fillText(
        `... (+${integrantes.length - MAX_FILAS})`,
        x + 30,
        y + 150 + MAX_FILAS * ROW_H + 4
      );
    }
  }

  // Pie
  ctx.strokeStyle = paleta.acento;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(120, H - 84);
  ctx.lineTo(W - 120, H - 84);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = paleta.acentoClaro;
  ctx.font = "20px Poppins";
  ctx.fillText(pie, W / 2, H - 66);

  return canvas.encode("png");
}

module.exports = { renderClasesImage, PALETA_HOMBRE, PALETA_MUJER };
