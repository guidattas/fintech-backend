import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Os estabelecimentos e representantes vêm exclusivamente da API da Paytime
// (POST /establishments/import/paytime). Não criamos dados fake no seed.
async function main() {
  console.log('Seed sem dados fake — sincronize via importação da Paytime.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
