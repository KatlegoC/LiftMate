require('dotenv').config();

const readline = require('readline');
const { handleIncoming, replyText } = require('./whatsapp-journey');

const phone = process.env.SIMULATOR_PHONE || '27820000999';

async function main() {
  console.log(`liftmate simulator for ${phone}`);
  console.log('Type a WhatsApp message. Ctrl+C to quit.');
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  rl.setPrompt('you> ');
  rl.prompt();
  let queue = Promise.resolve();
  rl.on('line', (line) => {
    queue = queue.then(async () => {
      try {
        const message = await handleIncoming({
          phone,
          body: line,
          profileName: 'Simulator',
          media: [],
        });
        console.log(`bot> ${replyText(message)}\n`);
      } catch (error) {
        console.error('bot error>', error.message || error);
      }
      rl.prompt();
    });
  });
}

main();
