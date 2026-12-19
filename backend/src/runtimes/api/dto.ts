import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayNotEmpty, IsArray, IsBoolean, IsDateString, IsEmail, IsEnum, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString,
  IsUrl, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateIf,
} from 'class-validator';
import { CopyStatus, OrderStatus, RentalStatus } from '@prisma/client';
import { PERMISSION_GROUPS } from '@/modules/auth/domain/permission-groups';
import { TABS_ALUGUEL, TabAluguel } from '@/modules/locacoes/application/use-cases/alugueis.service';
import { TABS_CLIENTE, TabCliente } from '@/modules/clientes/application/use-cases/clientes.service';

const lista = ({ value }: { value: unknown }) => (value === undefined ? undefined : (Array.isArray(value) ? value : [value]).map(String));
const simNao = ({ value }: { value: unknown }) => value === true || value === 'true' || value === '1';
const vazioNulo = ({ value }: { value: unknown }) => (typeof value === 'string' && !value.trim() ? null : value);
const aparar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class PageDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) perPage = 25;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @MaxLength(30) sort?: string;
  @IsOptional() @IsIn(['asc', 'desc']) dir?: 'asc' | 'desc';
}

// ── Público ──────────────────────────────────────────────────────────────────
export class CatalogoQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page = 1;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(99) jogadores?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(999) tempo?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(99) idade?: number;
  @IsOptional() @Transform(simNao) @IsBoolean() disponiveis?: boolean;
  @IsOptional() @Transform(simNao) @IsBoolean() fixos?: boolean;
  @IsOptional() @Transform(lista) @IsArray() @ArrayMaxSize(30) categorias?: string[];
  @IsOptional() @Transform(lista) @IsArray() @ArrayMaxSize(30) tags?: string[];
  @IsOptional() @Transform(lista) @IsArray() @ArrayMaxSize(30) mecanicas?: string[];
  @IsOptional() @Transform(lista) @IsArray() @ArrayMaxSize(30) temas?: string[];
  @IsOptional() @Transform(lista) @IsArray() @ArrayMaxSize(30) designers?: string[];
  @IsOptional() @Transform(lista) @IsArray() @ArrayMaxSize(5) complexidade?: string[];
  @IsOptional() @IsString() @MaxLength(30) ordem?: string;
}
export class SugestaoQuery {
  @Type(() => Number) @IsInt() @Min(1) @Max(99) jogadores: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(999) tempo?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(99) idade?: number;
  @IsOptional() @IsString() @MaxLength(20) complexidade?: string;
  @IsOptional() @IsString() @MaxLength(20) clima?: string;
  @IsOptional() @Transform(simNao) @IsBoolean() disponiveis?: boolean;
}
export class IdsQuery { @Transform(lista) @IsArray() @ArrayMaxSize(60) @IsUUID('all', { each: true }) ids: string[] }
export class NovoPedidoDto {
  @Transform(aparar) @IsString() @MinLength(3, { message: 'Informe seu nome completo.' }) @MaxLength(120) name: string;
  @Transform(aparar) @IsEmail({}, { message: 'E-mail inválido.' }) @MaxLength(200) email: string;
  @Transform(aparar) @Matches(/^[\d\s()+-]{10,20}$/, { message: 'Informe um telefone com DDD.' }) phone: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsArray() @ArrayNotEmpty({ message: 'Sua sacola está vazia.' }) @ArrayMaxSize(10, { message: 'São no máximo 10 jogos por reserva.' }) @IsUUID('all', { each: true }) gameIds: string[];
  /** Campo isca: invisível para pessoas, preenchido por robôs. */
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

// ── Auth ─────────────────────────────────────────────────────────────────────
export class LoginDto { @IsString() @MaxLength(50) username: string; @IsString() @MaxLength(200) password: string }
export class FirebaseDto { @IsString() @MaxLength(5000) idToken: string }
export class UserUpdateDto {
  @IsOptional() @Transform(aparar) @IsNotEmpty() @IsString() @MaxLength(100) name?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsIn(['ADMIN', 'STAFF']) role?: 'ADMIN' | 'STAFF';
  @IsOptional() @IsArray() @IsIn(PERMISSION_GROUPS, { each: true }) adminPermissions?: string[];
}
export class UserCreateDto {
  @Transform(aparar) @IsNotEmpty({ message: 'Informe o nome.' }) @IsString() @MaxLength(100) name: string;
  @Transform(aparar) @IsEmail({}, { message: 'E-mail inválido.' }) @MaxLength(200) email: string;
  @IsBoolean() active: boolean;
  @IsIn(['ADMIN', 'STAFF']) role: 'ADMIN' | 'STAFF';
  @IsArray() @IsIn(PERMISSION_GROUPS, { each: true }) adminPermissions: string[];
}

// ── Acervo ───────────────────────────────────────────────────────────────────
export class CopiasQuery extends PageDto {
  @IsOptional() @IsString() @MaxLength(20) tab?: string;
  @IsOptional() @IsUUID() categoria?: string;
}
const imagem = /^(https:\/\/\S+|\/uploads\/[\w.-]+)$/;
export class JogoUpdateDto {
  @IsOptional() @Transform(aparar) @IsNotEmpty({ message: 'Informe o nome do jogo.' }) @IsString() @MaxLength(200) name?: string;
  @IsOptional() @Transform(vazioNulo) @IsString() @MaxLength(2000) altNames?: string | null;
  @IsOptional() @Transform(vazioNulo) @IsString() @MaxLength(10000) description?: string | null;
  @IsOptional() @Transform(vazioNulo) @Matches(imagem, { message: 'Imagem inválida.' }) @MaxLength(500) imageUrl?: string | null;
  @IsOptional() @Transform(vazioNulo) @IsString() @MaxLength(120) publisher?: string | null;
  @IsOptional() @IsInt() @Min(1) @Max(999) minPlayers?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(999) maxPlayers?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(9999) playTime?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(99) minAge?: number | null;
  @IsOptional() @IsNumber() @Min(1) @Max(5) complexity?: number | null;
  @IsOptional() @IsNumber() @Min(0) @Max(10) rating?: number | null;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) @MaxLength(80, { each: true }) designers?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) @MaxLength(80, { each: true }) mechanics?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) @MaxLength(80, { each: true }) bggCategories?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) @MaxLength(80, { each: true }) tags?: string[];
  @IsOptional() @IsBoolean() featured?: boolean;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class CopiaDto {
  @IsOptional() @IsEnum(CopyStatus) status?: CopyStatus;
  @IsOptional() @Transform(vazioNulo) @IsUUID() priceCategoryId?: string | null;
  @IsOptional() @Transform(vazioNulo) @IsString() @MaxLength(80) location?: string | null;
  @IsOptional() @Transform(vazioNulo) @IsString() @MaxLength(1000) notes?: string | null;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class JogoCreateDto extends JogoUpdateDto {
  @Transform(aparar) @IsNotEmpty({ message: 'Informe o nome do jogo.' }) @IsString() @MaxLength(200) declare name: string;
  @IsOptional() @Transform(vazioNulo) @IsUUID() priceCategoryId?: string | null;
  @IsOptional() @IsEnum(CopyStatus) status?: CopyStatus;
}
export class LoteDto {
  @IsArray() @ArrayNotEmpty() @ArrayMaxSize(100) @IsUUID('all', { each: true }) ids: string[];
  @IsOptional() @IsEnum(CopyStatus) status?: CopyStatus;
  @IsOptional() @Transform(vazioNulo) @IsUUID() priceCategoryId?: string | null;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class CategoriaDto {
  @Transform(aparar) @IsNotEmpty({ message: 'Informe o nome.' }) @IsString() @MaxLength(80) name: string;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(99999) price: number;
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

// ── Clientes ─────────────────────────────────────────────────────────────────
export class ClientesQuery extends PageDto { @IsOptional() @IsIn(TABS_CLIENTE) tab?: TabCliente }
export class ClienteDto {
  @Transform(aparar) @IsNotEmpty({ message: 'Informe o nome.' }) @IsString() @MaxLength(120) name: string;
  @Transform(vazioNulo) @IsOptional() @IsEmail({}, { message: 'E-mail inválido.' }) @MaxLength(200) email?: string | null;
  @Transform(vazioNulo) @IsOptional() @IsString() @MaxLength(30) phone?: string | null;
  @Transform(vazioNulo) @IsOptional() @IsString() @MaxLength(20) document?: string | null;
  @Transform(vazioNulo) @IsOptional() @IsDateString() birthDate?: string | null;
  @Transform(vazioNulo) @IsOptional() @IsString() @MaxLength(500) address?: string | null;
  @Transform(vazioNulo) @IsOptional() @IsString() @MaxLength(2000) notes?: string | null;
  @IsOptional() @IsBoolean() termSigned?: boolean;
}

// ── Pedidos e aluguéis ───────────────────────────────────────────────────────
export class PedidosQuery extends PageDto { @IsOptional() @IsEnum(OrderStatus) status?: OrderStatus }
export class AlugueisQuery extends PageDto {
  @IsOptional() @IsIn(TABS_ALUGUEL) tab?: TabAluguel;
  @IsOptional() @IsUUID() customerId?: string;
}
export class AluguelDto {
  @IsUUID() customerId: string;
  @IsArray() @ArrayNotEmpty({ message: 'Escolha ao menos um jogo.' }) @ArrayMaxSize(30) @IsUUID('all', { each: true }) copyIds: string[];
  @IsOptional() @IsInt() @Min(1) @Max(365) days?: number;
  @IsOptional() @IsBoolean() usarPlano?: boolean;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}
export class DevolverDto {
  @IsArray() @ArrayNotEmpty() @ArrayMaxSize(100) @IsUUID('all', { each: true }) ids: string[];
  @IsOptional() @IsIn(['DISPONIVEL', 'QUARENTENA', 'MANUTENCAO']) destino?: CopyStatus;
}
export class RenovarDto { @IsInt() @Min(1) @Max(365) days: number }
export class AluguelUpdateDto {
  @IsOptional() @Transform(vazioNulo) @IsString() @MaxLength(1000) notes?: string | null;
  @IsOptional() @IsDateString() dueAt?: string;
  @IsOptional() @IsIn(['ATIVO', 'EM_NEGOCIACAO']) status?: RentalStatus;
}

// ── Planos ───────────────────────────────────────────────────────────────────
export class PlanoDto {
  @Transform(aparar) @IsNotEmpty({ message: 'Informe o nome.' }) @IsString() @MaxLength(80) name: string;
  @IsOptional() @Transform(vazioNulo) @IsString() @MaxLength(200) tagline?: string | null;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(99999) price: number;
  @IsInt() @Min(1) @Max(99) maxGames: number;
  @IsArray() @ArrayMaxSize(12) @IsString({ each: true }) @MaxLength(160, { each: true }) features: string[];
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}
export class AssinaturasQuery extends PageDto { @IsOptional() @IsIn(['ATIVAS', 'ENCERRADAS', 'TODAS']) tab?: string }
export class AssinaturaDto {
  @IsUUID() customerId: string;
  @IsUUID() planId: string;
  @IsDateString() startsAt: string;
  @IsDateString() endsAt: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

// ── Loja ─────────────────────────────────────────────────────────────────────
const link = () => ValidateIf((_, v) => v !== undefined && v !== '');
export class LojaDto {
  @IsOptional() @IsNotEmpty() @IsString() @MaxLength(80) nome?: string;
  @IsOptional() @IsString() @MaxLength(300) aviso?: string;
  @IsOptional() @IsString() @MaxLength(300) endereco?: string;
  @IsOptional() @IsString() @MaxLength(30) telefone?: string;
  @IsOptional() @Matches(/^\d{10,15}$/, { message: 'WhatsApp: só números, com DDI (55) e DDD.' }) whatsapp?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MaxLength(500) horarios?: string;
  @link() @IsUrl({ protocols: ['https'], require_protocol: true }) mapsUrl?: string;
  @link() @IsUrl({ protocols: ['https'], require_protocol: true }) instagram?: string;
  @link() @IsUrl({ protocols: ['https'], require_protocol: true }) facebook?: string;
  @link() @IsUrl({ protocols: ['https'], require_protocol: true }) youtube?: string;
  @link() @IsUrl({ protocols: ['https'], require_protocol: true }) siteUrl?: string;
  @IsOptional() @IsString() @MaxLength(120) razaoSocial?: string;
  @IsOptional() @IsString() @MaxLength(20) cnpj?: string;
  @IsOptional() @IsInt() @Min(1) @Max(365) diasPadrao?: number;
  @IsOptional() @IsInt() @Min(1) @Max(99) jogosPrazoEstendido?: number;
  @IsOptional() @IsInt() @Min(1) @Max(365) diasEstendido?: number;
  @IsOptional() @IsInt() @Min(1) @Max(365) diasPlano?: number;
}
