// src/bot.js
const { horariosOcupados, salvarAgendamento, cancelarAgendamento, buscarAgendamentoCliente } = require("./database");

// ─────────────────────────────────────────────
// Configurações da barbearia — edite aqui!
// ─────────────────────────────────────────────
const BARBEARIA = {
  nome: "Barbearia do Zé",
  servicos: [
    { id: 1, nome: "Corte de cabelo", preco: "R$ 35,00", tempo: 30 },
    { id: 2, nome: "Barba",           preco: "R$ 25,00", tempo: 20 },
    { id: 3, nome: "Corte + Barba",   preco: "R$ 55,00", tempo: 50 },
    { id: 4, nome: "Sobrancelha",     preco: "R$ 15,00", tempo: 15 },
    { id: 5, nome: "Combo Completo",  preco: "R$ 70,00", tempo: 70 },
  ],
  barbeiros: [
    {
      id: 1,
      nome: "João",
      todoHorarios: ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"],
    },
    {
      id: 2,
      nome: "Carlos",
      todoHorarios: ["09:00", "10:30", "12:00", "13:30", "15:00", "16:30"],
    },
    {
      id: 3,
      nome: "Ricardo",
      todoHorarios: ["08:00", "09:30", "11:00", "13:00", "14:30", "16:00", "17:30"],
    },
  ],
};

// ─────────────────────────────────────────────
// Sessões ativas
// ─────────────────────────────────────────────
const sessoes = {};

// ─────────────────────────────────────────────
// Detecta se o cliente quer cancelar
// ─────────────────────────────────────────────
function querCancelar(msg) {
  const palavras = ["cancelar", "cancel", "desistir", "sair", "parar", "não quero", "nao quero"];
  return palavras.some((p) => msg.toLowerCase().includes(p));
}

// ─────────────────────────────────────────────
// Detecta se é uma pergunta sobre o agendamento
// ─────────────────────────────────────────────
function ePergunta(msg) {
  if (/^\d+$/.test(msg.trim())) return false;
  const gatilhos = ["qual", "quando", "como", "onde", "quem", "quanto",
    "?", "horário", "hora", "data", "barbeiro", "serviço", "valor", "preço", "endereço", "dia"];
  return gatilhos.some((g) => msg.toLowerCase().includes(g));
}

// ─────────────────────────────────────────────
// Responde perguntas simples sem IA externa
// ─────────────────────────────────────────────
function responderPergunta(pergunta, sessao) {
  const p = pergunta.toLowerCase();
  if (p.includes("horário") || p.includes("hora"))
    return sessao.horarioEscolhido ? `Seu horário é às *${sessao.horarioEscolhido}*. 😊` : `O horário ainda não foi escolhido. Vamos continuar?`;
  if (p.includes("dia") || p.includes("data") || p.includes("quando"))
    return sessao.diaEscolhido ? `Seu agendamento é no dia *${sessao.diaEscolhido.label}*. 😊` : `O dia ainda não foi escolhido. Vamos continuar?`;
  if (p.includes("barbeiro") || p.includes("quem"))
    return sessao.barbeiroEscolhido ? `Você escolheu o *${sessao.barbeiroEscolhido.nome}*. 😊` : `O barbeiro ainda não foi escolhido. Vamos continuar?`;
  if (p.includes("serviço") || p.includes("servico"))
    return sessao.servicoEscolhido ? `Seu serviço é *${sessao.servicoEscolhido.nome}* — ${sessao.servicoEscolhido.preco}. 😊` : `O serviço ainda não foi escolhido. Vamos continuar?`;
  if (p.includes("valor") || p.includes("preço") || p.includes("quanto"))
    return sessao.servicoEscolhido ? `O valor é *${sessao.servicoEscolhido.preco}*. 😊` : `O serviço ainda não foi escolhido. Vamos continuar?`;
  return `Posso te ajudar com o agendamento! Vamos continuar de onde paramos? 😊`;
}

// ─────────────────────────────────────────────
// Interpreta o barbeiro pelo número OU pelo nome
// Ex: "1", "joao", "joão", "Carlos"
// ─────────────────────────────────────────────
function interpretarBarbeiro(msg) {
  const num = parseInt(msg);
  if (!isNaN(num)) {
    return BARBEARIA.barbeiros.find((b) => b.id === num) || null;
  }
  // Busca por nome parcial, ignorando acentos e maiúsculas
  const normalizar = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const msgNorm = normalizar(msg.trim());
  return BARBEARIA.barbeiros.find((b) => normalizar(b.nome).includes(msgNorm)) || null;
}

// ─────────────────────────────────────────────
// Interpreta a data digitada pelo cliente
// Aceita: "25", "25/03", "25/03/2025",
//         "quarta 25", "quarta-feira 25", "quinta 28/03"
// ─────────────────────────────────────────────
function interpretarData(texto) {
  const agora    = new Date();
  const anoAtual = agora.getFullYear();
  const mesAtual = agora.getMonth() + 1;
  const diaHoje  = agora.getDate();
  const nomesDias = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
  const nomesMeses = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];

  // Remove palavras de dia da semana e termos como "no dia", "dia"
  const diasSemana = ["domingo","segunda","segunda-feira","terça","terca","terça-feira","terca-feira",
    "quarta","quarta-feira","quinta","quinta-feira","sexta","sexta-feira","sábado","sabado"];

  let limpo = texto.trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove acentos para comparar
    .replace(/no dia/g, "")
    .replace(/\bdia\b/g, "");

  // Remove nome do dia da semana se estiver presente
  for (const d of diasSemana) {
    const dNorm = d.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    limpo = limpo.replace(dNorm, "");
  }

  limpo = limpo.replace(/\s+/g, " ").trim();

  let dia, mes, ano;

  // Formato: 25/03/2025
  const completo = limpo.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (completo) {
    dia = parseInt(completo[1]);
    mes = parseInt(completo[2]);
    ano = parseInt(completo[3]);
    if (ano < 100) ano += 2000;
  }

  // Formato: 25/03
  const comMes = limpo.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (!completo && comMes) {
    dia = parseInt(comMes[1]);
    mes = parseInt(comMes[2]);
    ano = anoAtual;
    if (mes < mesAtual || (mes === mesAtual && dia < diaHoje)) ano = anoAtual + 1;
  }

  // Formato: só o número do dia (ex: "25")
  const soDia = limpo.match(/^(\d{1,2})$/);
  if (!completo && !comMes && soDia) {
    dia = parseInt(soDia[1]);
    mes = mesAtual;
    ano = anoAtual;
    if (dia < diaHoje) {
      mes = mesAtual + 1;
      if (mes > 12) { mes = 1; ano = anoAtual + 1; }
    }
  }

  if (!dia || !mes || !ano) {
    return {
      valida: false,
      erro: `Não entendi a data. Tente escrever assim:\n*25* (só o dia), *25/03* (dia e mês) ou *25/03/2025* (completo).`,
    };
  }

  if (mes < 1 || mes > 12)
    return { valida: false, erro: `O mês *${mes}* não existe. Use um número de 1 a 12.` };

  const diasNoMes = new Date(ano, mes, 0).getDate();
  if (dia < 1 || dia > diasNoMes)
    return { valida: false, erro: `O dia *${dia}* não existe em ${nomesMeses[mes-1]}/${ano} (que tem ${diasNoMes} dias).` };

  const dataObj = new Date(ano, mes - 1, dia);
  if (dataObj.getDay() === 0)
    return { valida: false, erro: `*${String(dia).padStart(2,"0")}/${String(mes).padStart(2,"0")}* é domingo e não abrimos aos domingos. Escolha outro dia! 😊` };

  const hoje = new Date(anoAtual, agora.getMonth(), diaHoje);
  if (dataObj < hoje)
    return { valida: false, erro: `Essa data já passou! Por favor, escolha uma data a partir de hoje.` };

  const dd    = String(dia).padStart(2, "0");
  const mm    = String(mes).padStart(2, "0");
  const label = `${nomesDias[dataObj.getDay()]} dia ${dd}/${mm}/${ano}`;
  const valor = `${dd}/${mm}/${ano}`;

  return { valida: true, data: valor, label };
}

// ─────────────────────────────────────────────
// Horários livres de um barbeiro num dia
// ─────────────────────────────────────────────
function horariosDisponiveis(barbeiro, data) {
  const ocupados = horariosOcupados(barbeiro.id, data);
  return barbeiro.todoHorarios.filter((h) => !ocupados.includes(h));
}

// ─────────────────────────────────────────────
// Mensagem de cancelamento em qualquer etapa
// ─────────────────────────────────────────────
function mensagemCancelamento(sessionId) {
  sessoes[sessionId] = { etapa: "inicio" };
  return {
    texto:
      `Tudo bem, agendamento cancelado! ❌\n\n` +
      `Se quiser começar de novo, é só mandar uma mensagem. 😊`,
    tipo: "bot",
  };
}

// ─────────────────────────────────────────────
// FUNÇÃO PRINCIPAL
// ─────────────────────────────────────────────
async function responder(sessionId, mensagemUsuario) {
  if (!sessoes[sessionId]) sessoes[sessionId] = { etapa: "inicio" };

  const sessao   = sessoes[sessionId];
  const msg      = mensagemUsuario.trim();
  const msgLower = msg.toLowerCase();

  // ── Cancelamento a qualquer momento ─────────────────────
  // (exceto quando está em concluido e quer cancelar o agendamento já feito)
  if (querCancelar(msg) && !["inicio", "aguardando_nome", "concluido"].includes(sessao.etapa)) {
    return mensagemCancelamento(sessionId);
  }

  // ── Cancelar agendamento já confirmado ───────────────────
  if (sessao.etapa === "concluido" && querCancelar(msg)) {
    sessao.etapa = "confirmando_cancelamento";
    return {
      texto:
        `Tem certeza que quer cancelar seu agendamento?\n\n` +
        `📅 *${sessao.diaEscolhido?.label}* às *${sessao.horarioEscolhido}*\n` +
        `💈 Barbeiro: *${sessao.barbeiroEscolhido?.nome}*\n\n` +
        `*1.* Sim, cancelar ❌\n` +
        `*2.* Não, manter ✅`,
      tipo: "bot",
    };
  }

  // ── Confirma cancelamento pós-agendamento ────────────────
  if (sessao.etapa === "confirmando_cancelamento") {
    const num = parseInt(msg);
    if (num === 1 || msgLower.includes("sim")) {
      // Remove do banco de dados
      cancelarAgendamento({
        barbeiroId: sessao.barbeiroEscolhido.id,
        data:       sessao.diaEscolhido.valor,
        horario:    sessao.horarioEscolhido,
      });
      sessoes[sessionId] = { etapa: "inicio" };
      return {
        texto: `✅ Agendamento cancelado com sucesso!\n\nO horário está liberado. Se precisar remarcar, é só chamar. 😊`,
        tipo: "bot",
      };
    }
    if (num === 2 || msgLower.includes("não") || msgLower.includes("nao") || msgLower.includes("manter")) {
      sessao.etapa = "concluido";
      return {
        texto: `Ótimo! Seu agendamento continua confirmado. 😊\n\nTe esperamos! 💈`,
        tipo: "bot",
      };
    }
    return { texto: `Digite *1* para cancelar ou *2* para manter.`, tipo: "bot" };
  }

  // ── Reinício ─────────────────────────────────────────────
  if (sessao.etapa === "concluido" && ["reiniciar", "novo", "oi", "olá", "ola"].includes(msgLower)) {
    sessoes[sessionId] = { etapa: "inicio" };
    return responder(sessionId, "inicio");
  }

  // ── Perguntas sobre o agendamento ────────────────────────
  if (!["inicio", "aguardando_nome"].includes(sessao.etapa) && ePergunta(msg)) {
    return { texto: responderPergunta(msg, sessao), tipo: "bot" };
  }

  // ══════════════════════════════════════════════════════════
  // FLUXO PRINCIPAL
  // ══════════════════════════════════════════════════════════

  // ETAPA 1 — Saudação
  if (sessao.etapa === "inicio") {
    sessao.etapa = "aguardando_nome";
    return {
      texto: `Olá! 👋 Seja muito bem-vindo(a) à *${BARBEARIA.nome}*!\n\nPara começar, pode me dizer o seu nome?`,
      tipo: "bot",
    };
  }

  // ETAPA 2 — Nome → Serviços
  if (sessao.etapa === "aguardando_nome") {
    const nome = capitalizar(msg.split(" ")[0]);
    sessao.nomeCliente = nome;
    sessao.etapa = "aguardando_servico";
    const lista = BARBEARIA.servicos.map((s) => `  *${s.id}.* ${s.nome} — ${s.preco}`).join("\n");
    return {
      texto:
        `Olá, *${nome}*! Seja bem-vindo(a) à *${BARBEARIA.nome}*! 💈\n\n` +
        `Nossos serviços:\n\n${lista}\n\n` +
        `Digite o *número* do serviço desejado.\n\n` +
        `_(A qualquer momento, digite *cancelar* para sair)_`,
      tipo: "bot",
    };
  }

  // ETAPA 3 — Serviço → Barbeiros
  if (sessao.etapa === "aguardando_servico") {
    const num     = parseInt(msg);
    const servico = BARBEARIA.servicos.find((s) => s.id === num);
    if (!servico)
      return { texto: `Por favor, digite o *número* do serviço (1 a ${BARBEARIA.servicos.length}).`, tipo: "bot" };

    sessao.servicoEscolhido = servico;
    sessao.etapa = "aguardando_barbeiro";

    const lista = BARBEARIA.barbeiros
      .map((b) => `  *${b.id}.* ${b.nome}`)
      .join("\n");

    return {
      texto:
        `Ótima escolha! ✂️ *${servico.nome}* — ${servico.preco}\n\n` +
        `Com qual barbeiro você gostaria?\n\n${lista}\n\n` +
        `Digite o *número* ou o *nome* do barbeiro.`,
      tipo: "bot",
    };
  }

  // ETAPA 4 — Barbeiro (por número OU nome) → Pede dia
  if (sessao.etapa === "aguardando_barbeiro") {
    const barbeiro = interpretarBarbeiro(msg);

    if (!barbeiro) {
      const nomes = BARBEARIA.barbeiros.map((b) => `*${b.nome}*`).join(", ");
      return {
        texto: `Não encontrei esse barbeiro. Escolha pelo número ou nome:\n\n` +
          BARBEARIA.barbeiros.map((b) => `  *${b.id}.* ${b.nome}`).join("\n"),
        tipo: "bot",
      };
    }

    sessao.barbeiroEscolhido = barbeiro;
    sessao.etapa = "aguardando_dia";

    const agora = new Date();
    const mes   = agora.toLocaleString("pt-BR", { month: "long" });
    const ano   = agora.getFullYear();

    return {
      texto:
        `Perfeito! *${barbeiro.nome}* estará te esperando. 💈\n\n` +
        `Qual dia você prefere? (Estamos em *${mes} de ${ano}*)\n\n` +
        `Pode digitar de várias formas:\n` +
        `  • Só o dia: *25*\n` +
        `  • Com o mês: *25/03*\n` +
        `  • Completo: *25/03/2025*\n\n` +
        `⚠️ Não trabalhamos aos domingos.`,
      tipo: "bot",
    };
  }

  // ETAPA 5 — Valida dia → Horários
  if (sessao.etapa === "aguardando_dia") {
    const resultado = interpretarData(msg);
    if (!resultado.valida)
      return { texto: resultado.erro, tipo: "bot" };

    const disponiveis = horariosDisponiveis(sessao.barbeiroEscolhido, resultado.data);
    if (disponiveis.length === 0) {
      return {
        texto:
          `😔 Não há horários disponíveis para o *${sessao.barbeiroEscolhido.nome}* em *${resultado.label}*.\n\n` +
          `Por favor, escolha outro dia.`,
        tipo: "bot",
      };
    }

    sessao.diaEscolhido        = { label: resultado.label, valor: resultado.data };
    sessao.horariosDisponiveis = disponiveis;
    sessao.etapa               = "aguardando_horario";

    const lista = disponiveis.map((h, i) => `  *${i + 1}.* ${h}`).join("\n");
    return {
      texto:
        `Ótimo! Para *${resultado.label}*, o *${sessao.barbeiroEscolhido.nome}* tem esses horários disponíveis:\n\n` +
        `${lista}\n\n` +
        `Digite o *número* do horário desejado.`,
      tipo: "bot",
    };
  }

  // ETAPA 6 — Horário → Confirmação
  if (sessao.etapa === "aguardando_horario") {
    const num     = parseInt(msg);
    const horario = sessao.horariosDisponiveis?.[num - 1];
    if (!horario)
      return { texto: `Digite o *número* do horário (1 a ${sessao.horariosDisponiveis.length}).`, tipo: "bot" };

    sessao.horarioEscolhido = horario;
    sessao.etapa = "aguardando_confirmacao";

    return {
      texto:
        `Perfeito! Confira os detalhes:\n\n` +
        `👤 Cliente:  *${sessao.nomeCliente}*\n` +
        `✂️ Serviço:  *${sessao.servicoEscolhido.nome}*\n` +
        `💈 Barbeiro: *${sessao.barbeiroEscolhido.nome}*\n` +
        `📅 Dia:      *${sessao.diaEscolhido.label}*\n` +
        `⏰ Horário:  *${horario}*\n` +
        `💰 Valor:    *${sessao.servicoEscolhido.preco}*\n\n` +
        `*1.* Confirmar ✅\n` +
        `*2.* Cancelar ❌`,
      tipo: "bot",
    };
  }

  // ETAPA 7 — Salva agendamento
  if (sessao.etapa === "aguardando_confirmacao") {
    const num = parseInt(msg);

    if (num === 1 || msgLower.includes("sim") || msgLower.includes("confirmar")) {
      salvarAgendamento({
        barbeiroId: sessao.barbeiroEscolhido.id,
        barbeiro:   sessao.barbeiroEscolhido.nome,
        data:       sessao.diaEscolhido.valor,
        horario:    sessao.horarioEscolhido,
        cliente:    sessao.nomeCliente,
        servico:    sessao.servicoEscolhido.nome,
      });
      sessao.etapa = "concluido";
      return {
        texto:
          `✅ *Agendamento confirmado e salvo!*\n\n` +
          `Te esperamos na *${BARBEARIA.nome}*! 💈\n\n` +
          `_(Digite *cancelar* se precisar cancelar, ou *reiniciar* para novo agendamento)_`,
        tipo: "bot",
      };
    }

    if (num === 2 || msgLower.includes("cancelar") || msgLower.includes("não") || msgLower.includes("nao")) {
      return mensagemCancelamento(sessionId);
    }

    return { texto: `Digite *1* para confirmar ou *2* para cancelar.`, tipo: "bot" };
  }

  // ETAPA 8 — Concluído
  if (sessao.etapa === "concluido") {
    return {
      texto:
        `Seu agendamento já está confirmado! 😊\n\n` +
        `Digite *cancelar* para cancelar, ou *reiniciar* para fazer um novo agendamento.`,
      tipo: "bot",
    };
  }

  return { texto: "Desculpe, não entendi. Pode repetir?", tipo: "bot" };
}

function capitalizar(str) {
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

module.exports = { responder };