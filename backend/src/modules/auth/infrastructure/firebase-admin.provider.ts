import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { App, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

/**
 * Só confere o ID token do Google, e para isso basta o projectId: a assinatura é
 * validada com as chaves públicas do Google. Nenhuma chave privada vai para a VPS.
 */
@Injectable()
export class FirebaseAdminProvider {
  private app: App | null = null;

  async verifyIdToken(idToken: string) {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!projectId) throw new ServiceUnavailableException('Login Google não configurado.');
    this.app ??= getApps()[0] ?? initializeApp({ projectId });
    try {
      return await getAuth(this.app).verifyIdToken(idToken);
    } catch {
      throw new UnauthorizedException('Sessão do Google inválida ou expirada — tente entrar novamente.');
    }
  }
}
