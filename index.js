// index.js
import fs from "fs";
import express from "express";
import multer from "multer";
import cors from "cors";
import { Client } from "minio";

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
app.use(cors());

// Configuración de MinIO
const minioClient = new Client({
  endPoint: "192.168.20.218", // cambia si tu MinIO está en otro servidor
  port: 9000,
  useSSL: false,
  accessKey: "admin",
  secretKey: "admin123",
});

const BUCKET_NAME = "fiesta-bucket";

// Subida de fotos
app.post("/upload", upload.single("file"), async (req, res) => {
  const fileName = `${Date.now()}-${req.file.originalname}`;
  try {
    // Guardar la imagen en MinIO
    await minioClient.putObject(BUCKET_NAME, fileName, req.file.buffer);

    // Guardar metadatos
    const metadata = {
      filename: fileName,
      timestamp: new Date().toISOString(),
      user: req.body.user || "invitado",
    };

    const data = fs.existsSync("imagenes.json")
      ? JSON.parse(fs.readFileSync("imagenes.json"))
      : [];

    data.push(metadata);
    fs.writeFileSync("imagenes.json", JSON.stringify(data, null, 2));

    res.json(metadata);
  } catch (err) {
    console.error("❌ Error al subir archivo:", err);
    res.status(500).send("Error subiendo archivo");
  }
});

// Lista de fotos
app.get("/images", (req, res) => {
  const data = fs.existsSync("imagenes.json")
    ? JSON.parse(fs.readFileSync("imagenes.json"))
    : [];
  res.json(data);
});

// Servir imágenes desde MinIO (streaming seguro)
app.get("/image/:filename", async (req, res) => {
  const { filename } = req.params;

  try {
    const stream = await minioClient.getObject(BUCKET_NAME, filename);

    // Cabeceras para que el navegador muestre la imagen en la galería
    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Content-Disposition", "inline");

    stream.pipe(res);
  } catch (err) {
    console.error("❌ Imagen no encontrada:", err);
    res.status(404).send("Imagen no encontrada");
  }
});

// Iniciar servidor
const PORT = 4000;
app.listen(PORT, () =>
  console.log(`🚀 Servidor escuchando en http://localhost:${PORT}`)
);
