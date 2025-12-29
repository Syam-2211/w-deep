const { downloadContentFromMessage } = require('baileys');
const { writeFileSync, unlinkSync, readFileSync } = require('fs');
const path = require('path');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');

module.exports = {
    name: 'sticker',
    alias: ['s', 'stiker'],
    desc: 'Convert image/video to sticker',
    category: 'media',
    execute: async (sock, msg, args) => {
        const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const mime = msg.message?.imageMessage?.mimetype || 
                     msg.message?.videoMessage?.mimetype || 
                     quoted?.imageMessage?.mimetype || 
                     quoted?.videoMessage?.mimetype;

        if (!mime) {
            return sock.sendMessage(msg.key.remoteJid, { text: '📸 Please reply to an image or video!' }, { quoted: msg });
        }

        try {
            // Download Media
            const stream = await downloadContentFromMessage(
                (msg.message?.imageMessage || msg.message?.videoMessage || quoted?.imageMessage || quoted?.videoMessage),
                mime.split('/')[0]
            );
            
            let buffer = Buffer.from([]);
            for await (const chunk of stream) {
                buffer = Buffer.concat([buffer, chunk]);
            }

            const isVideo = mime.includes('video');
            const outputOptions = [
                "-vcodec", "libwebp", "-vf",
                "scale='min(320,iw)':min'(320,ih)':force_original_aspect_ratio=decrease,fps=15, pad=320:320:-1:-1:color=white@0.0, split [a][b]; [a] palettegen=reserve_transparent=on:transparency_color=ffffff [p]; [b][p] paletteuse"
            ];

            if (isVideo) {
                // Video to Sticker (WebP) using FFmpeg
                const tempVideo = path.join(__dirname, '../temp_video.mp4');
                const tempWebp = path.join(__dirname, '../temp_sticker.webp');
                
                writeFileSync(tempVideo, buffer);
                
                await new Promise((resolve, reject) => {
                    ffmpeg(tempVideo)
                        .inputFormat(mime.split('/')[1])
                        .on('error', reject)
                        .on('end', () => resolve(true))
                        .addOutputOptions([
                            "-vcodec", "libwebp", 
                            "-vf", "scale='min(320,iw)':min'(320,ih)':force_original_aspect_ratio=decrease,fps=15, pad=320:320:-1:-1:color=white@0.0, split [a][b]; [a] palettegen=reserve_transparent=on:transparency_color=ffffff [p]; [b][p] paletteuse",
                            "-loop", "0", "-ss", "00:00:00", "-t", "00:00:05", "-preset", "default", "-an", "-vsync", "0"
                        ])
                        .toFormat('webp')
                        .save(tempWebp);
                });

                const stickerBuff = readFileSync(tempWebp);
                await sock.sendMessage(msg.key.remoteJid, { sticker: stickerBuff }, { quoted: msg });
                
                // Cleanup
                unlinkSync(tempVideo);
                unlinkSync(tempWebp);

            } else {
                // Image to Sticker using Sharp
                const stickerBuff = await sharp(buffer)
                    .resize(320, 320, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
                    .toFormat('webp')
                    .toBuffer();
                    
                await sock.sendMessage(msg.key.remoteJid, { sticker: stickerBuff }, { quoted: msg });
            }

        } catch (error) {
            console.error(error);
            await sock.sendMessage(msg.key.remoteJid, { text: '❌ Error creating sticker. (Check if FFmpeg is installed for video)' }, { quoted: msg });
        }
    }
};