export const PERMISSION_GROUPS = [
  'dashboard', 'acervo', 'clientes', 'locacoes', 'planos', 'configuracoes',
] as const;

export type PermissionGroup = typeof PERMISSION_GROUPS[number];

export const MASTER_ADMIN_EMAIL = 'admin@bodogami.com.br';
