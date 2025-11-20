const express = require("express");
const cors = require("cors");
const SibApiV3Sdk = require("sib-api-v3-sdk");

const app = express();
app.use(cors());
app.use(express.json());

// ⭐ CONFIGURAR BREVO (ANTES Sendinblue)
let defaultClient = SibApiV3Sdk.ApiClient.instance;
let apiKey = defaultClient.authentications['api-key'];
apiKey.apiKey = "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";

const tranEmailApi = new SibApiV3Sdk.TransactionalEmailsApi();

// ⭐ ENDPOINT PARA COMPRA
app.post("/api/compra", async (req, res) => {
    // ⬅⬅⬅ AHORA LEEMOS TAMBIÉN shippingData Y rememberShipping
    const { clienteEmail, items, total, shippingData, rememberShipping } = req.body;

    try {
        // Armamos HTML de datos de envío (para el mail que te llega a vos)
        const shippingHtml = shippingData ? `
          <h3 style="color:#a86652; margin-top:15px;">Datos de envío</h3>
          <p style="color:#3a2e2a; font-size:14px; line-height:1.5;">
            <strong>Nombre:</strong> ${shippingData.name || "-"}<br>
            <strong>Teléfono:</strong> ${shippingData.phone || "-"}<br>
            <strong>Dirección:</strong> ${shippingData.address || "-"}<br>
            <strong>Localidad:</strong> ${shippingData.localidad || "-"}<br>
            <strong>Provincia:</strong> ${shippingData.provincia || "-"}<br>
            <strong>País:</strong> ${shippingData.pais || "-"}<br>
            <strong>Código Postal:</strong> ${shippingData.cp || "-"}<br>
          </p>
        ` : `
          <p style="color:#3a2e2a; font-size:14px; margin-top:10px;">
            <em>⚠ El cliente no completó datos de envío.</em>
          </p>
        `;

        // 📩 1) MAIL AL CLIENTE (igual que ya tenías)
        await tranEmailApi.sendTransacEmail({
            sender: { name: "ArtStitch", email: "artstitich2025@gmail.com" },
            to: [{ email: clienteEmail }],
            subject: "Gracias por tu compra 💖",
            htmlContent: `
  <div style="font-family: Arial, sans-serif; background:#faf7f5; padding:25px;">
    <div style="max-width:480px; margin:0 auto; background:white; border-radius:14px; border:1px solid #e8d4ce; padding:25px;">
      <h2 style="text-align:center; color:#a86652; font-size:26px; margin:0;">
        ¡Gracias por tu compra! 💖
      </h2>
      <p style="text-align:center; color:#6b5c4f; margin-top:4px;">
        Art Stitch — Tejidos artesanales
      </p>

      <p style="color:#3a2e2a; font-size:15px; margin-top:20px;">
        Tu pedido está en proceso 💌  
        <br><br>
        <strong>Total:</strong> $${total}
      </p>

      <div style="background:#faf7f5; border-left:4px solid #c77a63; padding:12px 15px; border-radius:8px; margin-top:15px; color:#3a2e2a;">
        Estamos esperando la confirmación del pago.<br>
        Esto puede demorar hasta <strong>72 hs hábiles</strong>.
      </div>

      <p style="color:#3a2e2a; margin-top:18px; font-size:15px;">
        No te preocupes, apenas el pago se acredite 
        <strong>nos pondremos en contacto para coordinar el envío</strong> ✨
      </p>

      <p style="color:#3a2e2a; margin-top:18px; font-size:15px;">
        <strong>Contacto:</strong> +54 9 11 3185 8134<br>
        Instagram: <strong>@artstitch._</strong>
      </p>

      <div style="text-align:center; margin-top:25px; color:#6b5c4f; font-size:13px;">
        <p style="margin-bottom:3px;">Gracias por apoyar este proyecto hecho a mano 🧶</p>
        <p style="margin:0;">Martina — Art Stitch</p>
      </div>
    </div>
  </div>
`
        });

        // 📩 2) MAIL PARA VOS — AHORA INCLUYE DATOS DE ENVÍO
        await tranEmailApi.sendTransacEmail({
            sender: { name: "ArtStitch", email: "artstitich2025@gmail.com" },
            to: [{ email: "artstitich2025@gmail.com" }],
            subject: "🧵 Nueva compra en Art Stitch",
            htmlContent: `
  <div style="font-family: Arial, sans-serif; background:#faf7f5; padding:20px; border-radius:10px;">
    <div style="text-align:center; margin-bottom:20px;">
      <h2 style="color:#a86652; margin:0; font-size:26px;">Nueva compra recibida 🧵</h2>
    </div>

    <h3 style="color:#a86652; margin-bottom:10px;">Datos del cliente</h3>
    <p style="color:#3a2e2a; font-size:14px; line-height:1.5;">
      <strong>Email:</strong> ${clienteEmail}
    </p>

    ${shippingHtml}

    <h3 style="color:#a86652; margin-top:20px;">Resumen de compra</h3>
    <p style="color:#3a2e2a; font-size:14px;">
      <strong>Total:</strong> $${total}
    </p>

    <ul style="padding-left:15px; color:#3a2e2a; font-size:14px; margin-top:10px;">
      ${items.map(i => `
        <li style="margin-bottom:5px;">
          ${(i.title || i.id || "").replace("-", " ")} — 
          <strong>${i.qty} unidad(es)</strong> — $${i.price}
        </li>
      `).join("")}
    </ul>
  </div>
`
        });

        // ============================
        // GUARDAR LA COMPRA EN EL USUARIO
        // ============================
        const data = getUsers();
        const user = data.usuarios.find(u => u.email === clienteEmail);

        if (user) {
            // Guardar compra con datos de envío
            user.compras.push({
                fecha: Date.now(),
                total,
                items,
                shipping: shippingData || null
            });

            // Si el cliente marcó "recordar mis datos", actualizamos sus campos
            if (rememberShipping && shippingData) {
                user.phone     = shippingData.phone     || user.phone;
                user.address   = shippingData.address   || user.address;
                user.localidad = shippingData.localidad || user.localidad;
                user.provincia = shippingData.provincia || user.provincia;
                user.pais      = shippingData.pais      || user.pais;
                user.cp        = shippingData.cp        || user.cp;
            }

            saveUsers(data);
        }

        res.json({ ok: true, mensaje: "Mails enviados con éxito (BREVO)" });

    } catch (error) {
        console.error(error);
        res.status(500).json({ ok: false, mensaje: "Error enviando correo" });
    }
});

// ===============================
// SISTEMA DE USUARIOS
// ===============================
const fs = require("fs");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// leer usuarios
function getUsers() {
    return JSON.parse(fs.readFileSync("./users.json", "utf8"));
}

// guardar usuarios
function saveUsers(data) {
    fs.writeFileSync("./users.json", JSON.stringify(data, null, 2));
}

// crear token
function createToken(email) {
    return jwt.sign({ email }, "ARTSTITCH_SECRET_2025", { expiresIn: "7d" });
}


// ⭐ REGISTRO COMPLETO (NUEVOS CAMPOS)
app.post("/api/register", (req, res) => {
    const { 
        email, 
        password, 
        name, 
        phone,
        address,
        localidad,
        provincia,
        pais,
        cp
    } = req.body;

    const data = getUsers();

    // evitar duplicados
    if (data.usuarios.find(u => u.email === email)) {
        return res.json({ ok: false, msg: "El email ya está registrado." });
    }

    // encriptar contraseña
    const hash = bcrypt.hashSync(password, 10);

    // guardar usuario completo
    data.usuarios.push({
        email,
        password: hash,
        name,
        phone,
        address,
        localidad,
        provincia,
        pais,
        cp,
        compras: []
    });

    saveUsers(data);

    res.json({ ok: true });
});

// ⭐ LOGIN
app.post("/api/login", (req, res) => {
    const { email, password } = req.body;
    const data = getUsers();

    const user = data.usuarios.find(u => u.email === email);
    if (!user) return res.json({ ok: false, msg: "Email no encontrado." });

    if (!bcrypt.compareSync(password, user.password)) {
        return res.json({ ok: false, msg: "Contraseña incorrecta." });
    }

    const token = createToken(email);

    res.json({
    ok: true,
    token,
    name: user.name,
    user: {
        name: user.name,
        phone: user.phone,
        address: user.address,
        localidad: user.localidad,
        provincia: user.provincia,
        pais: user.pais,
        cp: user.cp
    }
});

});

// ⭐ OBTENER USUARIO + HISTORIAL
app.get("/api/usuario", (req, res) => {
    const auth = req.headers.authorization;
    if (!auth) return res.json({ ok: false });

    const token = auth.split(" ")[1];

    try {
        const decoded = jwt.verify(token, "ARTSTITCH_SECRET_2025");
        const data = getUsers();
        const user = data.usuarios.find(u => u.email === decoded.email);

        if (!user) return res.json({ ok: false });

        res.json({
    ok: true,
    email: user.email,
    name: user.name,
    phone: user.phone,
    address: user.address,
    localidad: user.localidad,
    provincia: user.provincia,
    pais: user.pais,
    cp: user.cp,
    compras: user.compras
});

    } catch (e) {
        res.json({ ok: false });
    }
});

// ⭐ INICIAR SERVIDOR
app.listen(3000, () => {
    console.log("Servidor funcionando en http://localhost:3000");
});