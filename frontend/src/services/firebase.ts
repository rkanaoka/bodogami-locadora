const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseEnabled = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

/** Carregado ao abrir o login, para o popup abrir na hora do clique (senão o navegador o bloqueia). */
const ready = firebaseEnabled
  ? Promise.all([import('firebase/app'), import('firebase/auth')]).then(([app, auth]) => ({ auth, instance: auth.getAuth(app.initializeApp(config)) }))
  : null;
ready?.catch(() => {});

export async function signInWithGoogle(): Promise<string> {
  if (!ready) throw new Error('Login com Google não está configurado.');
  const { auth, instance } = await ready;
  const provider = new auth.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    return await (await auth.signInWithPopup(instance, provider)).user.getIdToken();
  } catch (e: any) {
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') throw new Error('Login cancelado.');
    if (e.code === 'auth/popup-blocked') throw new Error('O navegador bloqueou a janela do Google. Libere pop-ups e tente de novo.');
    if (e.code === 'auth/unauthorized-domain') throw new Error('Este domínio não está autorizado no Firebase (Authentication › Settings › Authorized domains).');
    throw new Error('Não foi possível entrar com o Google.');
  }
}
