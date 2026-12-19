import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { firebaseEnabled } from '@/services/firebase';
import { useAuth } from '@/store/AuthContext';

export default function Login() {
  const { pending, error, loginPassword, loginGoogle } = useAuth();
  const [ocupado, setOcupado] = useState(false);
  const rodar = async (fn: () => Promise<void>) => { setOcupado(true); await fn(); setOcupado(false); };
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    rodar(() => loginPassword(String(f.get('username')), String(f.get('password'))));
  };
  return (
    <div className="login">
      <div className="painel login__caixa">
        <img src="/img/logo.webp" alt="Bodogami" width="180" height="51" />
        <h1>Administração da locadora</h1>
        {pending && <p className="nota nota--alerta">Sua conta foi criada e está aguardando a liberação de um administrador.</p>}
        {error && <p className="nota nota--erro" role="alert">{error}</p>}
        <button className="b b--google" disabled={!firebaseEnabled || ocupado} onClick={() => rodar(loginGoogle)}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900A24 24 0 0 0 2.600 13.200l8 6.200A14.300 14.300 0 0 1 24 9.500z" /><path fill="#4285F4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900a11 11 0 0 1-4.800 7.200l7.700 6A23.300 23.300 0 0 0 47 24.500z" /><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z" /><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6a14.500 14.500 0 0 1-21.600-7.600l-8 6.200A24 24 0 0 0 24 48z" /></svg>
          {firebaseEnabled ? 'Entrar com Google' : 'Login Google não configurado'}
        </button>
        <details>
          <summary>Entrar com usuário e senha</summary>
          <form onSubmit={enviar}>
            <label className="c">Usuário<input name="username" required autoComplete="username" /></label>
            <label className="c">Senha<input name="password" type="password" required autoComplete="current-password" /></label>
            <button className="b b--forte" disabled={ocupado}>Entrar</button>
          </form>
        </details>
        <Link to="/">Voltar ao site</Link>
      </div>
    </div>
  );
}
