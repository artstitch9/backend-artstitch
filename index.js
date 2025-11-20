import express from "express";
import cors from "cors";
import { google } from "googleapis";
import fs from "fs";

const app = express();
app.use(cors());
app.use(express.json());

// ==== GOOGLE SHEETS AUTH ====
const auth = new google.auth.GoogleAuth({
  keyFile: "credentials.json",
  scopes: ["https://www.googleapis.com/auth/spreadsheets"]
});

const sheets = google.sheets({ version: "v4", auth });

// ID de tu Google Sheet (cuando lo crees)
const SPREADSHEET_ID = "PONÉ_AQUÍ_EL_ID_DE_TU_SHEET";

// ==== ENDPOINT PARA GUARDAR PEDIDOS ====
app.post("/nuevo-pedido", async (req, res) => {
  try {
    const { nombre, direccion, telefono, producto, cantidad, total } = req.body;

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: "Pedidos!A:F",
      valueInputOption: "RAW",
      requestBody: {
        values: [[new Date().toLocaleString(), nombre, direccion, telefono, producto, cantidad, total]]
      }
    });

    res.json({ ok: true, message: "Pedido guardado con éxito" });
  } catch (error) {
    res.status(500).json({ ok: false, error });
  }
});

// ==== SERVER ====
app.listen(3000, () => console.log("Servidor funcionando en http://localhost:3000"));