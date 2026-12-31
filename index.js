const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField,
  AttachmentBuilder,
} = require("discord.js");

const { createClient } = require("@supabase/supabase-js");
const { renderClasesImage, PALETA_HOMBRE, PALETA_MUJER } = require("./clases-render");

// ===================== CLIENTE =====================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
});

// ===================== CONFIGURACIÓN =====================

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
const token = process.env.TOKEN;

const WEB_URL =
  process.env.WEB_URL ||
  "https://lavagancia.squareweb.app/#rankings";

const INTER_APOS_ROLE_ID = "1476541425263968391";
const RULETA_ROLE_ID = "1558984699609612318";

// Rol que puede dar/quitar clases y usar .clasefinal y .clasefinalw
const CLASIFICACION_FINAL_ROLE_ID = "1211760228673257524";

// ===================== CLASES VAGANCIA (HOMBRES) =====================

const CLASES_VG = {
  S: {
    nombre: "PROFESSIONAL",
    color: 0xB88B28,
    rol: "1587729264642629743",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/claseS.png",
  },
  A: {
    nombre: "ADVANCED",
    color: 0xAEB7C2,
    rol: "1587729606192922847",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/ClaseA.png",
  },
  B: {
    nombre: "COMPETITIVE",
    color: 0xA96535,
    rol: "1587730624469278844",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/ClaseB.png",
  },
  C: {
    nombre: "OPEN",
    color: 0x285B91,
    rol: "1587730618655969311",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/ClaseC.png",
  },
  D: {
    nombre: "NOVATO",
    color: 0x2E8B57,
    rol: "1588132850392104990",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/novato.png",
  },
};

// ===================== CLASES VAGANCIA (MUJERES) =====================

const CLASES_VG_W = {
  S: {
    nombre: "PROFESSIONAL DIAMANTE",
    color: 0xD4A060,
    rol: "1587753716226990191",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/clase_professional_mujer.png",
  },
  A: {
    nombre: "ADVANCED AMATISTA",
    color: 0x9662CE,
    rol: "1587753594407362612",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/clase_advanced_mujer.png",
  },
  B: {
    nombre: "COMPETITIVE RUBÍ",
    color: 0xD67874,
    rol: "1587753328467509309",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/clase_competitive_mujer.png",
  },
  C: {
    nombre: "OPEN CUARZO",
    color: 0xD62A8C,
    rol: "1587753196426764441",
    imagen:
      "https://wqkppyuxtlouhzrjizwk.supabase.co/storage/v1/object/public/CLASES/clase_open_mujer.png",
  },
};

// ===================== VALIDACIÓN =====================

if (!supabaseUrl || !supabaseKey || !token) {
  console.error(
    "❌ Faltan variables de entorno (TOKEN, SUPABASE_URL o SUPABASE_KEY)"
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// ===================== RESILIENCIA SUPABASE =====================

function dormir(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function esErrorTemporalSupabase(err) {
  if (!err) return false;

  const msg =
    `${err.code || ""} ${err.message || ""} ${err.details || ""}`.toLowerCase();

  return (
    msg.includes("pgrst002") ||
    msg.includes("schema cache") ||
    msg.includes("timeout") ||
    msg.includes("fetch failed") ||
    msg.includes("econnreset") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504")
  );
}

async function ejecutarSupabase(operacionFn, reintentos = 2) {
  let ultimoError = null;

  for (let intento = 0; intento <= reintentos; intento++) {
    const res = await operacionFn();

    if (!res?.error) return res;

    ultimoError = res.error;

    if (
      !esErrorTemporalSupabase(res.error) ||
      intento === reintentos
    ) {
      throw res.error;
    }

    await dormir(1000 * (intento + 1));
  }

  throw ultimoError;
}

// ===================== CLASIFICACIÓN FINAL (IMAGEN) =====================

async function enviarClasesFinal(message, { tabla, clases, paleta, titulo, subtitulo }) {
  const { data: jugadores } = await ejecutarSupabase(() =>
    supabase
      .from(tabla)
      .select("discord_id, nombre, clase")
      .order("nombre", { ascending: true })
  );

  const imagen = await renderClasesImage({
    titulo,
    subtitulo,
    pie: "VAGANCIA ESPORTS",
    clases,
    jugadores: jugadores || [],
    paleta,
  });

  const archivo = new AttachmentBuilder(imagen, { name: "clasificacion.png" });

  const embed = new EmbedBuilder()
    .setColor(paleta.color)
    .setImage("attachment://clasificacion.png")
    .setTimestamp();

  await message.delete().catch(() => null);

  return message.channel.send({
    embeds: [embed],
    files: [archivo],
  });
}

// ===================== MANEJO DE ERRORES =====================

process.on("unhandledRejection", (reason) => {
  console.error("❌ Unhandled Rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught Exception:", err);
});

// ===================== PERFIL DE USUARIO =====================

async function obtenerDatosUsuario(guild, user) {
  const member = guild
    ? guild.members.cache.get(user.id) ||
      (await guild.members.fetch(user.id).catch(() => null))
    : null;

  const displayName = member
    ? member.displayName
    : user.username;

  const avatarURL = user.displayAvatarURL({
    extension: "png",
    size: 256,
  });

  return { displayName, avatarURL };
}

// ===================== WINRATE =====================

function calcWinrate(wins, derrotas) {
  const total = (wins || 0) + (derrotas || 0);

  return total > 0
    ? Math.round(((wins || 0) / total) * 1000) / 10
    : 0;
}

// ===================== SINCRONIZAR PERFILES =====================

async function sincronizarPerfilesDB() {
  try {
    const guild = client.guilds.cache.first();

    const { data: regUsers } = await ejecutarSupabase(() =>
      supabase
        .from("registros-usuarios")
        .select("discord_id")
    );

    const { data: vitUsers } = await ejecutarSupabase(() =>
      supabase
        .from("vitorias")
        .select("discord_id")
    );

    const idsUnicos = new Set([
      ...(regUsers || []).map((u) => u.discord_id),
      ...(vitUsers || []).map((u) => u.discord_id),
    ]);

    let actualizados = 0;

    for (const discordId of idsUnicos) {
      if (!discordId) continue;

      const user = await client.users
        .fetch(discordId)
        .catch(() => null);

      if (!user) continue;

      const { displayName, avatarURL } =
        await obtenerDatosUsuario(guild, user);

      await ejecutarSupabase(() =>
        supabase
          .from("registros-usuarios")
          .update({
            nombre: displayName,
            avatar_url: avatarURL,
          })
          .eq("discord_id", discordId)
      );

      await ejecutarSupabase(() =>
        supabase
          .from("vitorias")
          .update({
            nome: displayName,
            avatar_url: avatarURL,
          })
          .eq("discord_id", discordId)
      );

      actualizados++;
      await dormir(150);
    }

    console.log(
      `🔄 Sincronización completada: ${actualizados} perfiles actualizados.`
    );

    return actualizados;
  } catch (err) {
    console.error("❌ Error sincronizando perfiles:", err);
    return 0;
  }
}

// ===================== READY =====================

client.once("ready", async () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
  console.log("🔌 Supabase conectado");
  console.log("🏆 Sistema de clases VG cargado");
});

// ===================== COMANDOS =====================

client.on("messageCreate", async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;

  const args = message.content.trim().split(/\s+/);
  const command = args[0].toLowerCase();

  // ===================== PERMISOS =====================

  const hasPermission =
    message.member.permissions.has(
      PermissionsBitField.Flags.Administrator
    ) ||
    message.member.roles.cache.has(INTER_APOS_ROLE_ID) ||
    message.member.roles.cache.has(RULETA_ROLE_ID);

  // ===================== PERMISOS CLASES =====================

  const hasClassPermission = message.member.roles.cache.has(
    CLASIFICACION_FINAL_ROLE_ID
  );

  // ===================== SINCRONIZAR PERFILES =====================

  if (command === "!syncperfiles") {
    if (!hasPermission) {
      return message.reply(
        "⛔ No tenés permisos para usar este comando."
      );
    }

    const msg = await message.reply(
      "⏳ Sincronizando perfiles de Supabase..."
    );

    const total = await sincronizarPerfilesDB();

    return msg.edit(
      `✅ Listo. Se actualizaron **${total}** perfiles.`
    );
  }

  // =========================================================
  //                    SISTEMA DE CLASES VG
  // =========================================================

  // ===================== MOSTRAR CLASES HOMBRES =====================

  if (command === ".clases") {
    try {
      const { data: jugadores } = await ejecutarSupabase(() =>
        supabase
          .from("clases_jugadores")
          .select("discord_id, nombre, clase")
          .order("nombre", { ascending: true })
      );

      const embeds = [];
      const entries = Object.entries(CLASES_VG);

      entries.forEach(([letra, info], index) => {
        const integrantes = (jugadores || []).filter(
          (j) => j.clase === letra
        );

        const lista = integrantes.length
          ? integrantes
              .slice(0, 25)
              .map((j) => `<@${j.discord_id}>`)
              .join(" • ") +
            (integrantes.length > 25
              ? ` ... (+${integrantes.length - 25})`
              : "")
          : "*Sin jugadores registrados.*";

        const embed = new EmbedBuilder()
          .setColor(info.color)
          .setAuthor({
            name: `CLASE ${letra} | ${info.nombre} (${integrantes.length})`,
            iconURL: info.imagen,
          })
          .setDescription(lista);

        if (index === entries.length - 1) {
          embed.setFooter({
            text: "VAGANCIA ESPORTS • PLAYER DATABASE",
          });
        }

        embeds.push(embed);
      });

      return message.channel.send({
        embeds,
      });

    } catch (error) {
      console.error("❌ Error mostrando clases:", error);

      return message.reply(
        "❌ Error al consultar las clases. Revisá la tabla de Supabase."
      );
    }
  }

  // ===================== ASIGNAR CLASE HOMBRE =====================

  if (command === ".clase") {
    if (!hasClassPermission) {
      return message.reply(
        "⛔ No tenés permisos para clasificar jugadores."
      );
    }

    const member = message.mentions.members.first();
    const categoria = args[2]?.toUpperCase();

    if (!member || !CLASES_VG[categoria]) {
      return message.reply(
        "❌ Uso correcto: `.clase @usuario S/A/B/C/D`"
      );
    }

    if (member.user.bot) {
      return message.reply(
        "❌ No podés clasificar bots."
      );
    }

    const info = CLASES_VG[categoria];
    const rolesHombre = Object.values(CLASES_VG).map((c) => c.rol);

    // Verificar que los roles existan en el servidor.
    for (const rolId of rolesHombre) {
      if (!message.guild.roles.cache.has(rolId)) {
        return message.reply(
          `❌ No encuentro el rol ${rolId} en el servidor.`
        );
      }
    }

    // Verificar jerarquía: el rol del bot tiene que estar por encima de cada rol de clase.
    const botMember =
      message.guild.members.me ??
      (await message.guild.members.fetchMe());

    const posBot = botMember.roles.highest.position;

    const rolesBloqueados = rolesHombre
      .map((id) => message.guild.roles.cache.get(id))
      .filter((r) => r.position >= posBot);

    if (rolesBloqueados.length > 0) {
      return message.reply(
        `❌ El bot no puede administrar estos roles porque están igual o por encima de su rol más alto: ` +
        rolesBloqueados.map((r) => `**${r.name}**`).join(", ") +
        `. Subí el rol del bot por encima de ellos en Ajustes del servidor > Roles.`
      );
    }

    // Verificar que el bot pueda modificar a ese usuario.
    if (!member.manageable) {
      return message.reply(
        `❌ No puedo modificar a **${member.displayName}** porque tiene un rol igual o superior al del bot.`
      );
    }

    // 1) Roles primero
    try {
      await member.roles.remove(rolesHombre);
      await member.roles.add(info.rol);
    } catch (error) {
      console.error("❌ Error cambiando roles en .clase:", error);

      return message.reply(
        `❌ No pude cambiar los roles de **${member.displayName}**: ${error.message || error}`
      );
    }

    // 2) Registro masculino en Supabase
    try {
      await ejecutarSupabase(() =>
        supabase
          .from("clases_jugadores")
          .upsert(
            {
              discord_id: member.id,
              nombre: member.displayName,
              clase: categoria,
              actualizado_por: message.author.id,
              actualizado_en: new Date().toISOString(),
            },
            {
              onConflict: "discord_id",
            }
          )
      );
    } catch (error) {
      console.error("❌ Error guardando clase en Supabase:", error);

      return message.reply(
        `⚠️ Le cambié el rol a **${member.displayName}**, pero no pude guardar en Supabase: ${error.message || error}`
      );
    }

    const embed = new EmbedBuilder()
      .setColor(info.color)
      .setTitle("🏆 CLASIFICACIÓN ACTUALIZADA")
      .setThumbnail(info.imagen)
      .setDescription(
        `**Jugador:** ${member}\n` +
        `**Categoría:** ${categoria} — ${info.nombre}\n\n` +
        `✅ Rol asignado correctamente.\n` +
        `✅ Registro guardado en Supabase.`
      )
      .setFooter({
        text: "VAGANCIA ESPORTS • COMPETITIVE DIVISION",
      })
      .setTimestamp();

    return message.channel.send({
      embeds: [embed],
    });
  }

  // ===================== QUITAR CLASE HOMBRE =====================

  if (command === ".quitarclase") {
    if (!hasClassPermission) {
      return message.reply(
        "⛔ No tenés permisos para quitar clases."
      );
    }

    const member = message.mentions.members.first();

    if (!member) {
      return message.reply(
        "❌ Uso correcto: `.quitarclase @usuario`"
      );
    }

    try {
      const roles = Object.values(CLASES_VG).map((c) => c.rol);

      await member.roles.remove(roles);

      await ejecutarSupabase(() =>
        supabase
          .from("clases_jugadores")
          .delete()
          .eq("discord_id", member.id)
      );

      return message.channel.send(
        `✅ Se eliminó la clasificación de **${member.displayName}**.`
      );

    } catch (error) {
      console.error("❌ Error quitando clase:", error);

      return message.reply(
        "❌ Error al eliminar la clasificación."
      );
    }
  }

  // ===================== RESET CLASES HOMBRES =====================

  if (command === ".resetclases") {
    if (!hasClassPermission) {
      return message.reply(
        "⛔ No tenés permisos para resetear las clases."
      );
    }

    const msg = await message.reply(
      "⏳ Quitando clases a todos los miembros..."
    );

    try {
      const rolesHombre = Object.values(CLASES_VG).map((c) => c.rol);

      await message.guild.members.fetch();

      let quitados = 0;
      let fallidos = 0;

      for (const member of message.guild.members.cache.values()) {
        if (member.user.bot) continue;

        const tieneClase = member.roles.cache.some((r) =>
          rolesHombre.includes(r.id)
        );

        if (!tieneClase) continue;

        try {
          await member.roles.remove(rolesHombre);
          quitados++;
        } catch (err) {
          fallidos++;
          console.error(`❌ No pude quitar clases a ${member.id}:`, err);
        }

        await dormir(300);
      }

      // Si algún rol no se pudo quitar, no se borra la tabla para no desincronizar.
      if (fallidos > 0) {
        return msg.edit(
          `⚠️ Se quitaron clases a **${quitados}** miembros, pero fallaron **${fallidos}**. ` +
          `No se vació \`clases_jugadores\`. Revisá la consola y volvé a ejecutar \`.resetclases\`.`
        );
      }

      await ejecutarSupabase(() =>
        supabase
          .from("clases_jugadores")
          .delete()
          .neq("discord_id", "0")
      );

      return msg.edit(
        `♻️ Se quitaron las clases a **${quitados}** miembros y se vació \`clases_jugadores\`.`
      );

    } catch (error) {
      console.error("❌ Error reseteando clases:", error);

      return msg.edit(
        "❌ Error al resetear las clases. Revisá la consola."
      );
    }
  }

  // ===================== ASIGNAR CLASE MUJER =====================

  if (command === ".clasew") {
    if (!hasClassPermission) {
      return message.reply(
        "⛔ No tenés permisos para clasificar jugadores."
      );
    }

    const member = message.mentions.members.first();
    const categoria = args[2]?.toUpperCase();

    if (!member || !CLASES_VG_W[categoria]) {
      return message.reply(
        "❌ Uso correcto: `.clasew @usuario S/A/B/C`"
      );
    }

    if (member.user.bot) {
      return message.reply(
        "❌ No podés clasificar bots."
      );
    }

    try {
      const info = CLASES_VG_W[categoria];

      const rolesMujer = Object.values(CLASES_VG_W).map((c) => c.rol);

      // Verificar que los roles existan.
      for (const rolId of rolesMujer) {
        if (!message.guild.roles.cache.has(rolId)) {
          return message.reply(
            `❌ No encuentro el rol ${rolId} en el servidor.`
          );
        }
      }

      // 1) Roles primero
      await member.roles.remove(rolesMujer);
      await member.roles.add(info.rol);

      // 2) Registro femenino en Supabase
      await ejecutarSupabase(() =>
        supabase
          .from("clases_jugadores_mujeres")
          .upsert(
            {
              discord_id: member.id,
              nombre: member.displayName,
              clase: categoria,
              actualizado_por: message.author.id,
              actualizado_en: new Date().toISOString(),
            },
            {
              onConflict: "discord_id",
            }
          )
      );

      const embed = new EmbedBuilder()
        .setColor(info.color)
        .setTitle("🏆 CLASIFICACIÓN ACTUALIZADA")
        .setThumbnail(info.imagen)
        .setDescription(
          `**Jugadora:** ${member}\n` +
          `**Categoría:** ${categoria} — ${info.nombre}\n\n` +
          `✅ Rol asignado correctamente.\n` +
          `✅ Registro guardado en Supabase.`
        )
        .setFooter({
          text: "VAGANCIA ESPORTS • FEMENINO DIVISION",
        })
        .setTimestamp();

      return message.channel.send({
        embeds: [embed],
      });

    } catch (error) {
      console.error("❌ Error asignando clase mujer:", error);

      return message.reply(
        "❌ No se pudo asignar la clase. Revisá los permisos del bot y Supabase."
      );
    }
  }

  // ===================== QUITAR CLASE MUJER =====================

  if (command === ".quitarclasew") {
    if (!hasClassPermission) {
      return message.reply(
        "⛔ No tenés permisos para quitar clases."
      );
    }

    const member = message.mentions.members.first();

    if (!member) {
      return message.reply(
        "❌ Uso correcto: `.quitarclasew @usuario`"
      );
    }

    try {
      const roles = Object.values(CLASES_VG_W).map((c) => c.rol);

      await member.roles.remove(roles);

      await ejecutarSupabase(() =>
        supabase
          .from("clases_jugadores_mujeres")
          .delete()
          .eq("discord_id", member.id)
      );

      return message.channel.send(
        `✅ Se eliminó la clasificación femenina de **${member.displayName}**.`
      );

    } catch (error) {
      console.error("❌ Error quitando clase mujer:", error);

      return message.reply(
        "❌ Error al eliminar la clasificación."
      );
    }
  }

  // ===================== MOSTRAR CLASES MUJER =====================

  if (command === ".clasesw") {
    try {
      const { data: jugadores } = await ejecutarSupabase(() =>
        supabase
          .from("clases_jugadores_mujeres")
          .select("discord_id, nombre, clase")
          .order("nombre", { ascending: true })
      );

      const embeds = [];
      const entries = Object.entries(CLASES_VG_W);

      entries.forEach(([letra, info], index) => {
        const integrantes = (jugadores || []).filter(
          (j) => j.clase === letra
        );

        const lista = integrantes.length
          ? integrantes
              .slice(0, 25)
              .map((j) => `<@${j.discord_id}>`)
              .join(" • ") +
            (integrantes.length > 25
              ? ` ... (+${integrantes.length - 25})`
              : "")
          : "*Sin jugadoras registradas.*";

        const embed = new EmbedBuilder()
          .setColor(info.color)
          .setAuthor({
            name: `CLASE ${letra} | ${info.nombre} (${integrantes.length})`,
            iconURL: info.imagen,
          })
          .setDescription(lista);

        if (index === entries.length - 1) {
          embed.setFooter({
            text: "VAGANCIA ESPORTS • PLAYER DATABASE • FEMENINO",
          });
        }

        embeds.push(embed);
      });

      return message.channel.send({
        embeds,
      });

    } catch (error) {
      console.error("❌ Error mostrando clases mujer:", error);

      return message.reply(
        "❌ Error al consultar las clases femeninas. Revisá la tabla clases_jugadores_mujeres en Supabase."
      );
    }
  }

  // ===================== CLASIFICACIÓN FINAL HOMBRES (SOLO ROL) =====================

  if (command === ".clasefinal") {
    if (!message.member.roles.cache.has(CLASIFICACION_FINAL_ROLE_ID)) return;

    try {
      return await enviarClasesFinal(message, {
        tabla: "clases_jugadores",
        clases: CLASES_VG,
        paleta: PALETA_HOMBRE,
        titulo: "CLASIFICACIÓN OFICIAL",
        subtitulo: "DIVISIÓN MASCULINA  ·  CLASIFICACIÓN FINAL",
      });
    } catch (error) {
      console.error("❌ Error en .clasefinal:", error);

      return message.reply("❌ Error al armar la clasificación final.");
    }
  }

  // ===================== CLASIFICACIÓN FINAL MUJERES (SOLO ROL) =====================

  if (command === ".clasefinalw") {
    if (!message.member.roles.cache.has(CLASIFICACION_FINAL_ROLE_ID)) return;

    try {
      return await enviarClasesFinal(message, {
        tabla: "clases_jugadores_mujeres",
        clases: CLASES_VG_W,
        paleta: PALETA_MUJER,
        titulo: "CLASIFICACIÓN OFICIAL",
        subtitulo: "DIVISIÓN FEMENINA  ·  CLASIFICACIÓN FINAL",
      });
    } catch (error) {
      console.error("❌ Error en .clasefinalw:", error);

      return message.reply("❌ Error al armar la clasificación final femenina.");
    }
  }

  // ===================== SUMAR WIN =====================

  if (command === "!win") {
    if (!hasPermission) {
      return message.reply("⛔ No tenés permisos.");
    }

    const user = message.mentions.users.first();

    if (!user) {
      return message.reply(
        "❌ Usá: !win @usuario [cantidad]"
      );
    }

    const amount = parseInt(args[2]) || 1;

    if (amount < 1 || amount > 10) {
      return message.reply(
        "❌ La cantidad debe estar entre 1 y 10."
      );
    }

    try {
      const { displayName, avatarURL } =
        await obtenerDatosUsuario(message.guild, user);

      await ejecutarSupabase(() =>
        supabase
          .from("registros-usuarios")
          .upsert(
            {
              discord_id: user.id,
              nombre: displayName,
              avatar_url: avatarURL,
            },
            {
              onConflict: "discord_id",
            }
          )
      );

      await ejecutarSupabase(() =>
        supabase.rpc("increment_wins", {
          row_id: user.id,
          num: amount,
        })
      );

      await ejecutarSupabase(() =>
        supabase.rpc("registrar_win_racha", {
          row_id: user.id,
          num: amount,
        })
      );

      const { data: dailyWins } = await ejecutarSupabase(() =>
        supabase.rpc("registrar_vitorias", {
          p_discord_id: user.id,
          p_nome: displayName,
          p_num: amount,
          p_partida_id: null,
        })
      );

      await ejecutarSupabase(() =>
        supabase
          .from("vitorias")
          .update({
            nome: displayName,
            avatar_url: avatarURL,
          })
          .eq("discord_id", user.id)
          .is("avatar_url", null)
      );

      const { data: userData } = await ejecutarSupabase(() =>
        supabase
          .from("registros-usuarios")
          .select("wins")
          .eq("discord_id", user.id)
          .single()
      );

      return message.channel.send(
        `🏆 **${displayName}** recibió **+${amount} wins**. ` +
        `Total global: **${userData?.wins || 0}** | ` +
        `Hoy: **${dailyWins}**`
      );

    } catch (error) {
      console.error(error);

      return message.reply(
        "❌ Error al guardar en la base de datos."
      );
    }
  }

  // ===================== SUMAR DERROTA =====================

  if (command === "!lose") {
    if (!hasPermission) {
      return message.reply("⛔ No tenés permisos.");
    }

    const user = message.mentions.users.first();

    if (!user) {
      return message.reply(
        "❌ Usá: !lose @usuario [cantidad]"
      );
    }

    const amount = parseInt(args[2]) || 1;

    if (amount < 1 || amount > 10) {
      return message.reply(
        "❌ La cantidad debe estar entre 1 y 10."
      );
    }

    try {
      const { displayName, avatarURL } =
        await obtenerDatosUsuario(message.guild, user);

      await ejecutarSupabase(() =>
        supabase
          .from("registros-usuarios")
          .upsert(
            {
              discord_id: user.id,
              nombre: displayName,
              avatar_url: avatarURL,
            },
            {
              onConflict: "discord_id",
            }
          )
      );

      await ejecutarSupabase(() =>
        supabase.rpc("increment_derrotas", {
          row_id: user.id,
          num: amount,
        })
      );

      const { data: d } = await ejecutarSupabase(() =>
        supabase
          .from("registros-usuarios")
          .select("wins, derrotas, racha")
          .eq("discord_id", user.id)
          .single()
      );

      return message.channel.send(
        `💀 **${displayName}** sumó **+${amount} derrota(s)**. ` +
        `W/L: **${d?.wins || 0}/${d?.derrotas || 0}** | ` +
        `Winrate: **${calcWinrate(d?.wins, d?.derrotas)}%** | ` +
        `Racha: **${d?.racha || 0}**`
      );

    } catch (error) {
      console.error(error);

      return message.reply(
        "❌ Error al guardar la derrota."
      );
    }
  }

  // ===================== RESTAR WIN =====================

  if (command === "!rwin") {
    if (!hasPermission) {
      return message.reply("⛔ No tenés permisos.");
    }

    const user = message.mentions.users.first();

    if (!user) {
      return message.reply(
        "❌ Usá: !rwin @usuario [cantidad]"
      );
    }

    const amount = parseInt(args[2]) || 1;

    if (amount < 1 || amount > 10) {
      return message.reply(
        "❌ La cantidad debe estar entre 1 y 10."
      );
    }

    try {
      const { data: userData } = await ejecutarSupabase(() =>
        supabase
          .from("registros-usuarios")
          .select("wins")
          .eq("discord_id", user.id)
          .single()
      );

      if (!userData) {
        return message.reply(
          "❌ El usuario no tiene registro en el ranking."
        );
      }

      const finalAmount = Math.min(amount, userData.wins);

      if (finalAmount === 0) {
        return message.reply(
          `⚠️ **${user.username}** ya tiene 0 wins.`
        );
      }

      const { displayName, avatarURL } =
        await obtenerDatosUsuario(message.guild, user);

      await ejecutarSupabase(() =>
        supabase
          .from("registros-usuarios")
          .update({
            nombre: displayName,
            avatar_url: avatarURL,
          })
          .eq("discord_id", user.id)
      );

      await ejecutarSupabase(() =>
        supabase.rpc("increment_wins", {
          row_id: user.id,
          num: -finalAmount,
        })
      );

      await ejecutarSupabase(() =>
        supabase.rpc("registrar_vitorias", {
          p_discord_id: user.id,
          p_nome: displayName,
          p_num: -finalAmount,
          p_partida_id: null,
        })
      );

      return message.channel.send(
        `📉 **${displayName}** perdió **-${finalAmount} wins**. ` +
        `Total actual: **${userData.wins - finalAmount} wins**`
      );

    } catch (error) {
      console.error(error);

      return message.reply(
        "❌ Error al procesar la solicitud."
      );
    }
  }

  // ===================== RESET RANKING =====================

  if (command === "!reset") {
    if (!hasPermission) {
      return message.reply("⛔ No tenés permisos.");
    }

    try {
      await ejecutarSupabase(() =>
        supabase
          .from("registros-usuarios")
          .update({
            wins: 0,
            derrotas: 0,
            racha: 0,
            mejor_racha: 0,
          })
          .neq("wins", -1)
      );

      return message.channel.send(
        "♻️ Ranking general reseteado correctamente."
      );

    } catch (error) {
      console.error(error);

      return message.reply(
        "❌ Error al resetear el ranking."
      );
    }
  }

  // ===================== RANKING GENERAL =====================

  if (command === "!rank") {
    const embed = new EmbedBuilder()
      .setColor(0xffd700)
      .setTitle("🏆・RANKING VAGANCIA")
      .setDescription(
        `📊 **Acá estará todo el rank!**\n` +
        `Wins, derrotas, winrate, rachas y más.\n\n` +
        `🔗 **[Entrá a la web y mirá el ranking](${WEB_URL})**`
      )
      .setThumbnail("attachment://vs.gif")
      .setFooter({
        text: "⚔️ Vagancia Nube System",
      })
      .setTimestamp();

    const file = new AttachmentBuilder("./vs.gif");

    return message.channel.send({
      embeds: [embed],
      files: [file],
    });
  }

  // ===================== RANKING DIARIO =====================

  if (command === "!rankdiario") {
    const hoyArg = new Date().toLocaleDateString("en-CA", {
      timeZone: "America/Argentina/Buenos_Aires",
    });

    const inicioDiaArg = `${hoyArg}T00:00:00-03:00`;

    try {
      const { data: rows } = await ejecutarSupabase(() =>
        supabase
          .from("vitorias")
          .select("discord_id")
          .gte("ganho_em", inicioDiaArg)
      );

      if (!rows || rows.length === 0) {
        return message.channel.send(
          "📅 Aún no hay victorias registradas hoy."
        );
      }

      const counts = {};

      for (const r of rows) {
        counts[r.discord_id] =
          (counts[r.discord_id] || 0) + 1;
      }

      const allToday = Object.entries(counts)
        .map(([discord_id, wins]) => ({
          discord_id,
          wins,
        }))
        .sort((a, b) => b.wins - a.wins);

      const top10 = allToday.slice(0, 10);
      const medals = ["🥇", "🥈", "🥉"];

      const rankingText = top10
        .map((u, i) => {
          const medal = medals[i] || "🏅";

          return `${medal} #${i + 1} <@${u.discord_id}> • **${u.wins} wins**`;
        })
        .join("\n");

      const topUser = top10[0];

      const position =
        allToday.findIndex(
          (u) => u.discord_id === message.author.id
        ) + 1;

      const userData = allToday.find(
        (u) => u.discord_id === message.author.id
      );

      const embed = new EmbedBuilder()
        .setColor(0x9b59b6)
        .setTitle(
          `📅・RANKING DIARIO VAGANCIA (${hoyArg
            .split("-")
            .reverse()
            .join("/")})`
        )
        .setDescription(
          `👑 **LÍDER DEL DÍA** ・ <@${topUser.discord_id}> (**${topUser.wins} wins**)\n` +
          `━━━━━━━━━━━━━━━━━━\n\n` +
          `📊 **TOP 10 DE HOY**\n` +
          `${rankingText}\n\n` +
          `━━━━━━━━━━━━━━━━━━\n` +
          `🎯 **TU ESTADO HOY**\n` +
          `${
            userData && userData.wins > 0
              ? `📍 Posición: **#${position}**\n💰 Wins hoy: **${userData.wins}**`
              : "Aún no sumaste wins hoy."
          }`
        )
        .setThumbnail(
          "https://cdn-icons-png.flaticon.com/512/2583/2583344.png"
        )
        .setFooter({
          text: "⚔️ Vagancia Nube System • Se reinicia a las 00:00 AR",
        })
        .setTimestamp();

      return message.channel.send({
        embeds: [embed],
      });

    } catch (error) {
      console.error(error);

      return message.reply(
        "❌ Error al consultar el ranking diario."
      );
    }
  }

  // ===================== MI PERFIL =====================

  if (command === "!mywins") {
    const embed = new EmbedBuilder()
      .setColor(0xffd700)
      .setTitle("🏆・MI PERFIL VAGANCIA")
      .setDescription(
        `👤 **¡Consultá tu perfil personal!**\n\n` +
        `📊 Para ver tus estadísticas completas, ingresá a nuestra página web.\n\n` +
        `🏆 Wins, derrotas, posición global, winrate, rachas y mucho más.\n\n` +
        `🔗 **[INGRESÁ A LA WEB Y MIRÁ TU PERFIL](${WEB_URL})**`
      )
      .setThumbnail("attachment://vs.gif")
      .setFooter({
        text: "⚔️ Vagancia Nube System",
      })
      .setTimestamp();

    const file = new AttachmentBuilder("./vs.gif");

    return message.channel.send({
      embeds: [embed],
      files: [file],
    });
  }
});

// ===================== INICIAR BOT =====================

client.login(token);