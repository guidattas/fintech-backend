import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module'
import { PaytimeService } from '../src/paytime/paytime.service'
import { PrismaService } from '../src/prisma/prisma.service'

function parseArgs() {
  const args = process.argv.slice(2)
  const out: Record<string, string> = {}
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a.startsWith('--')) {
      const key = a.replace(/^--/, '')
      const val = args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : ''
      out[key] = val
      if (val) i++
    }
  }
  return out
}

async function main() {
  const args = parseArgs()

  const userId = args.userId || process.env.SYNC_USER_ID || ''
  const email = args.email || ''

  if (!userId && !email) {
    console.log('Uso: ts-node scripts/sync-paytime.ts --userId <userId>')
    console.log('Ou:   ts-node scripts/sync-paytime.ts --email <userEmail>')
    process.exit(1)
  }

  const app = await NestFactory.createApplicationContext(AppModule)
  const paytime = app.get(PaytimeService)
  const prisma = app.get(PrismaService)

  try {
    let targetUserId = userId

    if (!targetUserId && email) {
      const user = await prisma.user.findUnique({ where: { email } as any })
      if (!user) {
        console.error('Usuário não encontrado para o email:', email)
        process.exit(2)
      }
      targetUserId = String(user.id)
    }

    console.log('Iniciando sincronização Paytime para userId=', targetUserId)
    const result = await paytime.syncTransactions(targetUserId)
    console.log('Sincronização concluída:', result)
  } catch (err) {
    console.error('Erro durante sincronização:', err)
    process.exitCode = 3
  } finally {
    await app.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(10)
})
