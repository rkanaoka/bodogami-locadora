export interface LojaSettings {
  nome: string; aviso: string;
  endereco: string; mapsUrl: string; telefone: string; whatsapp: string; email: string;
  horarios: string; instagram: string; facebook: string; youtube: string; siteUrl: string;
  razaoSocial: string; cnpj: string;
  /** Prazo padrão do aluguel, em dias corridos */
  diasPadrao: number;
  /** A partir de quantos jogos o prazo é estendido, e para quantos dias */
  jogosPrazoEstendido: number; diasEstendido: number;
  /** Prazo dos jogos retirados pela assinatura */
  diasPlano: number;
}

export const LOJA_DEFAULTS: LojaSettings = {
  nome: 'Bodogami',
  aviso: '',
  endereco: 'Av. da Liberdade, 456 — Liberdade, São Paulo – SP',
  mapsUrl: 'https://maps.google.com/?cid=15229366003196587158',
  telefone: '(11) 97702-8516',
  whatsapp: '5511977028516',
  email: 'atendimento@bodogami.com.br',
  horarios: 'Seg. a Qui. | 11:00 às 22:00\nSex. e Sáb. | 11:00 às 22:30\nDomingo | 11:00 às 21:00',
  instagram: 'https://www.instagram.com/bodogami/',
  facebook: 'https://www.facebook.com/bodogami',
  youtube: 'https://www.youtube.com/channel/UCpBl80TYGaLiSLDg0E7IBhQ',
  siteUrl: 'https://www.bodogami.com.br',
  razaoSocial: 'BODOGAMI JOGOS LTDA – ME',
  cnpj: '26.391.907/0001-12',
  diasPadrao: 7,
  jogosPrazoEstendido: 5,
  diasEstendido: 14,
  diasPlano: 31,
};

export function prazoEmDias(s: LojaSettings, quantidade: number): number {
  return quantidade >= s.jogosPrazoEstendido ? s.diasEstendido : s.diasPadrao;
}
