// --- ADD THIS AT THE VERY TOP ---
const express = require('express');
const app = express();
const port = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.send('Bot is Alive!');
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
// --------------------------------

// ... Your existing bot code (client.login, etc) goes here ... 

// index.js - Main bot file for 🕊🦋⃝♥⃝ѕиєнα🍁♥⃝🦋⃝🕊
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, delay } = require('baileys');
const { Boom } = require('@hapi/boom');
const fs = require('fs');
const path = require('path');
const P = require('pino');

// === WEB SERVER & SOCKET.IO SETUP ===
const express = require('express');
const app = express();
const server = require('http').createServer(app);
const io = require('socket.io')(server);
const PORT = process.env.PORT || 3000;

// Serve website files from 'public' folder
app.use(express.static('public'));

// Start Server
server.listen(PORT, () => {
    console.log(`🌐 Website running on http://localhost:${PORT}`);
});

// Custom Configuration
const config = {
    botName: "🕊🦋⃝♥⃝ѕиєнα🍁♥⃝🦋⃝🕊",
    ownerName: "複| xʏEᴍツ",
    ownerNumber: "919947121619", // <--- MAKE SURE THIS IS CORRECT (No + symbol)
    prefix: ".",
    sessionName: "snehα-session",
    language: "Manglish",
    usePairingCode: true  // Enable pairing code
};

// Command Handler Setup
const commands = new Map();
const aliases = new Map();

function loadCommands() {
    const commandsDir = path.join(__dirname, 'commands');
    if (!fs.existsSync(commandsDir)) {
        fs.mkdirSync(commandsDir, { recursive: true });
    }
    const commandFiles = fs.readdirSync(commandsDir).filter(file => file.endsWith('.js'));
    for (const file of commandFiles) {
        try {
            const command = require(path.join(commandsDir, file));
            commands.set(command.name, command);
            if (command.alias && Array.isArray(command.alias)) {
                command.alias.forEach(alias => aliases.set(alias, command.name));
            }
        } catch (error) {
            console.error(`❌ Error loading command ${file}:`, error.message);
        }
    }
    console.log(`✅ Loaded ${commands.size} commands`);
}

// Message Processor
function processMessage(msg) {
    if (!msg.message) return null;
    let text = '';
    let isMedia = false;
    let isQuoted = false;
    
    if (msg.message.conversation) text = msg.message.conversation;
    else if (msg.message.extendedTextMessage) {
        text = msg.message.extendedTextMessage.text || '';
        isQuoted = !!msg.message.extendedTextMessage.contextInfo;
    } else if (msg.message.imageMessage) {
        text = msg.message.imageMessage.caption || '';
        isMedia = true;
    } else if (msg.message.videoMessage) {
        text = msg.message.videoMessage.caption || '';
        isMedia = true;
    }
    
    return { text, isMedia, isQuoted, sender: msg.key.remoteJid };
}

// Main bot class
class SnehαBot {
    constructor() {
        this.sock = null;
        this.isConnected = false;
        this.userMessages = new Map();
        this.config = config;
    }

    async initialize() {
        console.log(`🚀 Starting ${config.botName}...`);
        loadCommands();
        
        const { state, saveCreds } = await useMultiFileAuthState(config.sessionName);
        const { version } = await fetchLatestBaileysVersion();

        const socketOptions = {
            version,
            logger: P({ level: 'silent' }), // Changed back to silent to keep it clean
            printQRInTerminal: !config.usePairingCode, // Only print QR if NOT using pairing code
            auth: state,
            browser: ["🕊🦋⃝♥⃝ѕиєнα🍁♥⃝🦋⃝🕊", "🕊🦋⃝♥⃝ѕиєнα🍁♥⃝🦋⃝🕊", "20.0.04"], // Standard browser string
            markOnlineOnConnect: true,
            generateHighQualityLinkPreview: true,
        };

        this.sock = makeWASocket(socketOptions);

        // === FORCE PAIRING CODE REQUEST ===
        if (config.usePairingCode && !this.sock.authState.creds.registered) {
            console.log(`⏳ Requesting Pairing Code for ${config.ownerNumber}...`);
            setTimeout(async () => {
                try {
                    let code = await this.sock.requestPairingCode(config.ownerNumber);
                    code = code?.match(/.{1,4}/g)?.join("-") || code;
                    console.log(`\n🔢 PAIRING CODE:  ${code}\n`);
                } catch (err) {
                    console.error('❌ Failed to request code. Check your number!', err);
                }
            }, 3000); // Wait 3 seconds for connection to stabilize
        }

        this.setupEventHandlers(saveCreds);
    }

    setupEventHandlers(saveCreds) {
        this.sock.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect } = update;

            if (connection === 'close') {
                const reason = lastDisconnect?.error?.output?.statusCode;
                if (reason === DisconnectReason.loggedOut) {
                    console.log('❌ Logged out. Delete session folder and restart.');
                    process.exit(1);
                } else {
                    console.log('sc Connection closed, reconnecting...');
                    this.initialize();
                }
            } else if (connection === 'open') {
                console.log(`✅ ${config.botName} Connected!`);
            }
        });

        this.sock.ev.on('creds.update', saveCreds);

        this.sock.ev.on('messages.upsert', async ({ messages }) => {
            const msg = messages[0];
            if (!msg.message || msg.key.fromMe) return;
            await this.handleMessage(msg);
        });
    }

    async handleMessage(msg) {
        const processed = processMessage(msg);
        if (!processed) return;
        const { text, sender } = processed;
        
        // Save user to database
        this.saveUser(sender);

        if (text.startsWith(config.prefix)) {
            console.log(`CMD: ${text} from ${sender.split('@')[0]}`);
            const args = text.slice(config.prefix.length).trim().split(/\s+/);
            const cmdName = args.shift().toLowerCase();
            const cmd = commands.get(cmdName) || commands.get(aliases.get(cmdName));
            
            if (cmd) {
                try {
                    await cmd.execute(this.sock, msg, args, { config });
                } catch (e) {
                    console.error(e);
                }
            }
        }
    }

    saveUser(sender) {
        const dbPath = path.join(__dirname, 'data/users.json');
        if (!fs.existsSync('data')) fs.mkdirSync('data');
        let users = [];
        if (fs.existsSync(dbPath)) users = JSON.parse(fs.readFileSync(dbPath));
        if (!users.includes(sender)) {
            users.push(sender);
            fs.writeFileSync(dbPath, JSON.stringify(users));
        }
    }
}

// Start
new SnehαBot().initialize();
