// src/database.js
const fs   = require("fs");
const path = require("path");

const ARQUIVO = path.join(__dirname, "../agenda.json");

function lerAgenda() {
  if (!fs.existsSync(ARQUIVO)) {
    fs.writeFileSync(ARQUIVO, JSON.stringify([], null, 2));
  }
  return JSON.parse(fs.readFileSync(ARQUIVO, "utf-8"));
}

function salvarArquivo(dados) {
  fs.writeFileSync(ARQUIVO, JSON.stringify(dados, null, 2));
}

// ── Verifica se horário está ocupado ────────────────────
function horarioOcupado(barbeiroId, data, horario) {
  const agenda = lerAgenda();
  return agenda.some(
    (a) => a.barbeiroId === barbeiroId && a.data === data && a.horario === horario
  );
}

// ── Retorna horários já ocupados num dia ─────────────────
function horariosOcupados(barbeiroId, data) {
  const agenda = lerAgenda();
  return agenda
    .filter((a) => a.barbeiroId === barbeiroId && a.data === data)
    .map((a) => a.horario);
}

// ── Salva novo agendamento ───────────────────────────────
function salvarAgendamento({ barbeiroId, barbeiro, data, horario, cliente, servico }) {
  const agenda = lerAgenda();
  agenda.push({
    id: Date.now(),
    barbeiroId,
    barbeiro,
    data,
    horario,
    cliente,
    servico,
    status:    "confirmado",
    criadoEm: new Date().toLocaleString("pt-BR"),
  });
  salvarArquivo(agenda);
}

// ── Cancela um agendamento (marca como cancelado) ────────
function cancelarAgendamento({ barbeiroId, data, horario }) {
  const agenda = lerAgenda();
  const idx = agenda.findIndex(
    (a) => a.barbeiroId === barbeiroId && a.data === data && a.horario === horario && a.status === "confirmado"
  );
  if (idx !== -1) {
    agenda[idx].status      = "cancelado";
    agenda[idx].canceladoEm = new Date().toLocaleString("pt-BR");
    salvarArquivo(agenda);
    return true;
  }
  return false;
}

// ── Lista todos os agendamentos ──────────────────────────
function listarAgendamentos() {
  return lerAgenda();
}

module.exports = { horarioOcupado, horariosOcupados, salvarAgendamento, cancelarAgendamento, listarAgendamentos };