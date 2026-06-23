# BarberBot — Barbershop Appointment Chatbot

A conversational web chat that lets customers **book and cancel haircut
appointments** with a barber, through a simple chat interface. Built with
Node.js and Express on the back end, a vanilla-JavaScript front end, and a
lightweight JSON file as the data store.

## Features

- **Conversational booking flow** — the bot guides the customer step by step:
  choose a barber, pick a date and time, and confirm the service.
- **Availability checks** — prevents double-booking by tracking which
  time slots are already taken per barber and day.
- **Cancellation** — customers can cancel an existing appointment, which is
  marked as cancelled (history is preserved).
- **Session-based** — each chat session is tracked by a `sessionId`, so the bot
  remembers where each conversation is in the flow.
- **Appointments view** — a `/agendamentos` endpoint returns all bookings as JSON.

## Tech stack

Node.js · Express · Vanilla JavaScript (front end) · JSON file storage

## Project structure

```
src/
  server.js     Express server and HTTP endpoints
  bot.js        Conversation logic / state machine
  database.js   Read/write bookings to agenda.json
public/
  index.html    Chat front end
```

## API

| Method | Route             | Description                                  |
|--------|-------------------|----------------------------------------------|
| POST   | `/mensagem`       | Send `{ sessionId, texto }`, get the reply   |
| GET    | `/agendamentos`   | List all appointments (JSON)                 |

## Running locally

```bash
npm install
npm start
```

Then open:

- Chat: `http://localhost:3000`
- Appointments: `http://localhost:3000/agendamentos`

> The data store (`agenda.json`) is created automatically on first run and is
> excluded from version control via `.gitignore`.

## Author

Lucas Martins Cintra Vieira — Systems Development Analyst
