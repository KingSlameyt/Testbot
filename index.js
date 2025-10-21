const {
  default: makeWASocket,
  useSingleFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const qrcode = require('qrcode-terminal');

const { state, saveState } = useSingleFileAuthState('./auth_info.json');

async function startBot() {
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    printQRInTerminal: false,
    auth: state,
  });

  // Verbindung & QR-Code
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      qrcode.generate(qr, { small: true });
      console.log('📱 Scanne diesen QR-Code mit WhatsApp.');
    }

    if (connection === 'open') console.log('✅ Bot ist verbunden!');
    if (connection === 'close') {
      const reason = new Boom(lastDisconnect?.error)?.output?.statusCode;
      if (reason !== DisconnectReason.loggedOut) startBot();
      else console.log('❌ Session beendet. Lösche auth_info.json und starte neu.');
    }
  });

  sock.ev.on('creds.update', saveState);

  // Nachrichten abfangen
  sock.ev.on('messages.upsert', async (m) => {
    const msg = m.messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const from = msg.key.remoteJid;
    const text =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      '';

    const trimmed = text.trim();
    if (!trimmed.startsWith('!')) return; // Nur Befehle mit !

    const command = trimmed.slice(1).toLowerCase(); // z.B. "!ping" -> "ping"

    // switch(command)
    switch (command) {
      case 'ping':
        await sock.sendMessage(from, { text: '🏓 Pong!' });
        break;

      default:
        await sock.sendMessage(from, { text: '❓ Unbekannter Befehl' });
    }
  });
}

startBot();
