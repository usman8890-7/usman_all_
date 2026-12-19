import { masterLogoHarvester } from './modules/rankings-engine/logo-harvester.service.js';

async function main() {
  console.log('Starting standalone harvest...');
  const res = await masterLogoHarvester.harvestAllExchanges();
  console.log('HARVEST FINISHED:', res);
  process.exit(0);
}

main().catch((err) => {
  console.error('Harvest error:', err);
  process.exit(1);
});
