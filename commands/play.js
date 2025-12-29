const yts = require('yt-search');
const ytdl = require('@distube/ytdl-core');
const fs = require('fs');
const path = require('path');

module.exports = {
    name: 'play',
    alias: ['song', 'music'],
    desc: 'Download song from YouTube',
    category: 'download',
    execute: async (sock, msg, args, { config }) => {
        const query = args.join(' ');
        if (!query) return sock.sendMessage(msg.key.remoteJid, { text: '❌ Please give me a song name!' }, { quoted: msg });

        await sock.sendMessage(msg.key.remoteJid, { text: `🔍 Searching for: *${query}*...` }, { quoted: msg });

        try {
            const search = await yts(query);
            const video = search.videos[0];

            if (!video) return sock.sendMessage(msg.key.remoteJid, { text: '❌ Song not found!' }, { quoted: msg });

            const text = `🎵 *${video.title}*\n👀 Views: ${video.views}\n⏱️ Duration: ${video.timestamp}\n🔗 URL: ${video.url}\n\n⬇️ Downloading...`;
            await sock.sendMessage(msg.key.remoteJid, { image: { url: video.thumbnail }, caption: text }, { quoted: msg });

            const stream = ytdl(video.url, { filter: 'audioonly' });
            const filePath = path.join(__dirname, '../temp_audio.mp3');
            const writeStream = fs.createWriteStream(filePath);

            stream.pipe(writeStream);

            writeStream.on('finish', async () => {
                await sock.sendMessage(msg.key.remoteJid, { 
                    audio: { url: filePath }, 
                    mimetype: 'audio/mpeg', 
                    ptt: false 
                }, { quoted: msg });
                fs.unlinkSync(filePath); // Delete temp file
            });

        } catch (error) {
            console.error(error);
            await sock.sendMessage(msg.key.remoteJid, { text: '❌ Error downloading song.' }, { quoted: msg });
        }
    }
};