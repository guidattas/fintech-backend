import { Injectable } from '@nestjs/common';
import { Langfuse } from 'langfuse';

@Injectable()
export class LangfuseService {
  private langfuse: Langfuse;

  constructor() {
    this.langfuse = new Langfuse({
      secretKey: process.env.LANGFUSE_SECRET_KEY,
      publicKey: process.env.LANGFUSE_PUBLIC_KEY,
      baseUrl: process.env.LANGFUSE_HOST,
    });
  }

  getClient() {
    return this.langfuse;
  }
}
