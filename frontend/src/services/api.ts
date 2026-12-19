import axios from 'axios';

export const AUTH_TOKEN_KEY = 'bodogami_locadora_token';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  timeout: 20_000,
  // tags=a&tags=b, como a API espera
  paramsSerializer: { indexes: null },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) { super(message); }
}

http.interceptors.response.use((r) => r.data, (err) => {
  const status = err.response?.status;
  const raw = err.response?.data?.message;
  const message = status === 429 ? 'Muitas tentativas seguidas. Aguarde alguns minutos.'
    : Array.isArray(raw) ? raw[0]
    : status && status < 500 && raw ? raw
    : status ? 'Algo deu errado no servidor. Tente de novo em instantes.'
    : 'Sem conexão com o servidor.';
  if (status === 401 && localStorage.getItem(AUTH_TOKEN_KEY)) window.dispatchEvent(new Event('sessao-expirada'));
  return Promise.reject(new ApiError(message, status));
});

type Params = Record<string, unknown>;
export const get = <T>(url: string, params?: Params) => http.get(url, { params }) as unknown as Promise<T>;
export const post = <T = unknown>(url: string, body: unknown = {}) => http.post(url, body) as unknown as Promise<T>;
export const put = <T = unknown>(url: string, body: unknown) => http.put(url, body) as unknown as Promise<T>;
export const patch = <T = unknown>(url: string, body: unknown) => http.patch(url, body) as unknown as Promise<T>;

export async function enviarImagem(file: File) {
  const form = new FormData();
  form.append('file', file);
  return (await post<{ url: string }>('/admin/imagens', form)).url;
}

export async function baixarCsv(url: string, params: Params, nome: string) {
  const blob = await (http.get(url, { params, responseType: 'blob', timeout: 60_000 }) as unknown as Promise<Blob>);
  const href = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href, download: nome }).click();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

// ── Tipos ────────────────────────────────────────────────────────────────────
export interface Pagina<T> { total: number; page: number; pages: number; items: T[] }
export interface Loja {
  nome: string; aviso: string; endereco: string; mapsUrl: string; telefone: string; whatsapp: string; email: string; horarios: string;
  instagram: string; facebook: string; youtube: string; siteUrl: string; razaoSocial: string; cnpj: string;
  diasPadrao: number; jogosPrazoEstendido: number; diasEstendido: number; diasPlano: number;
}
export type Situacao = 'DISPONIVEL' | 'ALUGADO' | 'RESERVADO' | 'COPIA_FIXA' | 'INDISPONIVEL';
export interface Jogo {
  id: string; slug: string; name: string; imageUrl: string | null; minPlayers: number | null; maxPlayers: number | null; playTime: number | null;
  minAge: number | null; complexity: number | null; rating: number | null; tags: string[]; situacao: Situacao; price: number | null;
  category: string | null; temCopiaFixa: boolean; faixa: string | null;
}
export interface JogoDetalhe extends Jogo {
  description: string | null; altNames: string | null; publisher: string | null;
  designers: string[]; mechanics: string[]; bggCategories: string[]; parecidos: Jogo[];
}
export interface Opcao { value: string; count: number }
export interface Filtros {
  total: number; tags: Opcao[]; mecanicas: Opcao[]; temas: Opcao[]; designers: Opcao[];
  categorias: { slug: string; name: string; price: number }[]; complexidades: { key: string; label: string }[];
}
export interface Plano { id: string; name: string; tagline: string | null; price: number; maxGames: number; features: string[]; sortOrder: number; active: boolean }
export type StatusPedido = 'PENDENTE' | 'CONFIRMADO' | 'RETIRADO' | 'CANCELADO';
export interface AuthUser { id: string; name: string; email: string; role: 'ADMIN' | 'STAFF'; permissions: string[] }
export type LoginResult = { pending: true } | { token: string; user: AuthUser };
