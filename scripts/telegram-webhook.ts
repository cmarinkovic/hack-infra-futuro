import { registrarWebhook } from "@/lib/telegram";

async function main() {
  const [urlBase] = process.argv.slice(2);
  if (!urlBase) {
    throw new Error("Uso: npm run telegram:webhook -- https://tu-app.vercel.app");
  }

  const { yo, webhook } = await registrarWebhook(urlBase);

  console.log("Webhook registrado");
  console.log(`  bot:        @${yo.username}`);
  console.log(`  url:        ${webhook.url}`);
  console.log(`  pendientes: ${webhook.pending_update_count}`);
  if (webhook.last_error_message) {
    console.log(`  último error: ${webhook.last_error_message}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
