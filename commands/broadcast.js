const fs = require('fs');
const path = require('path');

module.exports = {
    name: 'broadcast',
    alias: ['bc'],
    desc: 'Broadcast message to all users',
    category: 'admin',
    adminOnly: true,
    execute: async (sock, msg, args) => {
        const message = args.join(' ');
        if (!message) return sock.sendMessage(msg.key.remoteJid, { text: '❌ Give me a message!' }, { quoted: msg });

        const userDbPath = path.join(__dirname, '../data/users.json');
        
        if (!fs.existsSync(userDbPath)) {
            return sock.sendMessage(msg.key.remoteJid, { text: '❌ No user database found yet.' }, { quoted: msg });
        }

        const users = JSON.parse(fs.readFileSync(userDbPath));
        await sock.sendMessage(msg.key.remoteJid, { text: `📢 Sending broadcast to ${users.length} users...` }, { quoted: msg });

        for (const user of users) {
            try {
                // Add a small delay to prevent ban
                await new Promise(r => setTimeout(r, 1000));
                await sock.sendMessage(user, { text: `📢 *BROADCAST*\n\n${message}` });
            } catch (e) {
                console.log(`Failed to send to ${user}`);
            }
        }

        await sock.sendMessage(msg.key.remoteJid, { text: '✅ Broadcast complete!' }, { quoted: msg });
    }
};