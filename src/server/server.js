
const express = require("express");
const http = require("http");
const path = require("path");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);

// Crear servidor WebSocket
const wss = new WebSocket.Server({ server });

const PORT = 3000;

// Servir archivos del frontend
app.use(express.static(path.join(__dirname, "../../public")));

// Cuando un usuario se conecta
wss.on("connection", (socket) => {
    console.log("Un usuario se ha conectado");

    // Recibir mensajes del usuario
    socket.on("message", (message) => {
        console.log("Mensaje recibido:", message.toString());

        // Enviar el mensaje a los demás usuarios
        wss.clients.forEach((client) => {
            if (client !== socket && client.readyState === WebSocket.OPEN) {
                client.send(message.toString());
            }
        });
    });

    // Cuando un usuario se desconecta
    socket.on("close", () => {
        console.log("Un usuario se ha desconectado");
    });

    // Manejar errores
    socket.on("error", (error) => {
        console.error("Error de WebSocket:", error.message);
    });
});

// Iniciar servidor
server.listen(PORT, () => {
    console.log(`CollabGG esta funcionando en http://localhost:${PORT}`);
    console.log("Servidor WebSocket preparado");
});
