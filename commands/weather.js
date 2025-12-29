const axios = require('axios');

module.exports = {
    name: 'weather',
    alias: ['wthr', 'കാലാവസ്ഥ'],
    desc: 'Get real weather information',
    category: 'search',
    execute: async (sock, msg, args, { config }) => {
        const location = args.join(' ');
        
        if (!location) {
            return sock.sendMessage(msg.key.remoteJid, { text: `❌ Usage: ${config.prefix}weather [city name]` }, { quoted: msg });
        }

        try {
            // Replace 'YOUR_API_KEY_HERE' with your actual OpenWeatherMap API Key
            // You can get one for free at https://openweathermap.org/
            const apiKey = 'YOUR_API_KEY_HERE'; 
            
            // Fallback if no key provided (Using wttr.in for keyless text weather)
            if (apiKey === 'YOUR_API_KEY_HERE') {
                 const response = await axios.get(`https://wttr.in/${location}?format=%C+%t+%h+%w`);
                 return sock.sendMessage(msg.key.remoteJid, { text: `🌥️ *Weather for ${location}*:\n${response.data}` }, { quoted: msg });
            }

            const url = `https://api.openweathermap.org/data/2.5/weather?q=${location}&appid=${apiKey}&units=metric`;
            const { data } = await axios.get(url);
            
            const weatherText = 
                `🌍 *Weather in ${data.name}, ${data.sys.country}*\n` +
                `🌡️ Temp: ${data.main.temp}°C (Feels like ${data.main.feels_like}°C)\n` +
                `☁️ Condition: ${data.weather[0].description}\n` +
                `💧 Humidity: ${data.main.humidity}%\n` +
                `💨 Wind: ${data.wind.speed} m/s`;

            await sock.sendMessage(msg.key.remoteJid, { text: weatherText }, { quoted: msg });
            
        } catch (error) {
            await sock.sendMessage(msg.key.remoteJid, { text: '❌ City not found or API error.' }, { quoted: msg });
        }
    }
};