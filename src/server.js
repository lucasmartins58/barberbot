// src/server.js
const express = require("express");
const path    = require("path");
const { responder }           = require("./bot");
const { listarAgendamentos }  = require("./database");

const app   = express();
const PORTA = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

// ── Recebe mensagem e responde ───────────────────────────
app.post("/mensagem", async (req, res) => {
  const { sessionId, texto } = req.body;
  if (!sessionId || texto === undefined) {
    return res.status(400).json({ erro: "sessionId e texto são obrigatórios" });
  }
  try {
    const resposta = await responder(sessionId, texto);
    setTimeout(() => res.json(resposta), 700);
  } catch (erro) {
    console.error("Erro:", erro.message);
    res.json({ texto: "Ocorreu um erro. Tente novamente.", tipo: "bot" });
  }
});

// ── Ver todos os agendamentos ────────────────────────────
// Acesse: http://localhost:3000/agendamentos
app.get("/agendamentos", (req, res) => {
  res.json(listarAgendamentos());
});

// ── Inicia ───────────────────────────────────────────────
app.listen(PORTA, () => {
  console.log("─────────────────────────────────────────");
  console.log(`✅ BarberBot rodando!`);
  console.log(`💬 Chat:         http://localhost:${PORTA}`);
  console.log(`📋 Agendamentos: http://localhost:${PORTA}/agendamentos`);
  console.log("─────────────────────────────────────────");
});