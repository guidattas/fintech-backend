import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // Create establishment
  const establishment = await prisma.establishment.upsert({
    where: { cnpj: '12.345.678/0001-90' },
    update: {},
    create: {
      brandName: 'Loja Exemplo',
      companyName: 'Loja Exemplo LTDA',
      cnpj: '12.345.678/0001-90',
      email: 'loja@exemplo.com.br',
      phone: '(11) 99999-8888',
      activationCode: 'LOJA123',
      companyType: 'MICROEMPRESA',
      accountType: 'PJ',
      monthlyRevenue: 50000,
      mcc: '5411',
    },
  });

  const hashedPassword = await bcrypt.hash('senha123', 10);

  // Create responsible
  const responsible = await prisma.responsible.upsert({
    where: { email: 'representante@exemplo.com.br' },
    update: {},
    create: {
      establishmentId: establishment.id,
      name: 'João Silva',
      cpf: '123.456.789-10',
      email: 'representante@exemplo.com.br',
      phone: '(11) 98765-4321',
      birthDate: new Date('1990-01-15'),
      password: hashedPassword,
    },
  });

  console.log(`Establishment: ${establishment.id}`);
  console.log(`Responsible: ${responsible.id}`);
  console.log(`Email: ${responsible.email}`);
  console.log(`Password: senha123`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
