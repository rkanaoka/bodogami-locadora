import { randomUUID } from 'crypto';
import { join, resolve } from 'path';
import sharp from 'sharp';
import { BadRequestException, Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req } from './nest';
import { AcervoService } from '@/modules/catalogo/application/use-cases/acervo.service';
import { Admin } from '@/modules/auth/infrastructure/guards/permissions.guard';
import { CategoriaDto, CopiaDto, CopiasQuery, JogoCreateDto, JogoUpdateDto, LoteDto } from '@/runtimes/api/dto';

const CSV = 'text/csv; charset=utf-8';

@Controller('admin')
@Admin('acervo')
export class AcervoController {
  constructor(private readonly acervo: AcervoService) {}

  // O balcão (locações) também precisa procurar cópias para lançar um aluguel.
  @Get('copias') @Admin('acervo', 'locacoes') copias(@Query() q: CopiasQuery) { return this.acervo.listar(q); }
  @Get('copias/contagens') contagens() { return this.acervo.contagens(); }
  @Get('copias/exportar') @Header('Content-Type', CSV) exportar(@Query() q: CopiasQuery) { return this.acervo.exportar(q); }
  @Patch('copias/lote') lote(@Body() { ids, ...data }: LoteDto) { return this.acervo.editarEmLote(ids, data); }
  @Patch('copias/:id') copia(@Param('id', ParseUUIDPipe) id: string, @Body() b: CopiaDto) { return this.acervo.editarCopia(id, b); }

  @Post('jogos') criar(@Body() { priceCategoryId, status, ...data }: JogoCreateDto) { return this.acervo.criarJogo(data as any, { priceCategoryId, status }); }
  @Get('jogos/:id') jogo(@Param('id', ParseUUIDPipe) id: string) { return this.acervo.detalhe(id); }
  @Patch('jogos/:id') editar(@Param('id', ParseUUIDPipe) id: string, @Body() b: JogoUpdateDto) { return this.acervo.editarJogo(id, b as any); }
  @Post('jogos/:id/copias') novaCopia(@Param('id', ParseUUIDPipe) id: string, @Body() b: CopiaDto) { return this.acervo.criarCopia(id, b as any); }

  @Get('categorias') @Admin('acervo', 'locacoes') categorias() { return this.acervo.categorias(); }
  @Post('categorias') novaCategoria(@Body() b: CategoriaDto) { return this.acervo.salvarCategoria(null, b); }
  @Put('categorias/:id') editarCategoria(@Param('id', ParseUUIDPipe) id: string, @Body() b: CategoriaDto) { return this.acervo.salvarCategoria(id, b); }

  /** Toda imagem é reprocessada para WebP; o arquivo original nunca é servido. */
  @Post('imagens')
  async imagem(@Req() req: any) {
    const file = await req.file();
    if (!file) throw new BadRequestException('Envie uma imagem.');
    const name = `${randomUUID()}.webp`;
    const buffer = await file.toBuffer().catch(() => { throw new BadRequestException('Imagem muito grande (máximo de 8 MB).'); });
    try {
      await sharp(buffer).rotate().resize(900, 900, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 })
        .toFile(join(resolve(process.env.UPLOAD_DIR ?? 'uploads'), name));
    } catch {
      throw new BadRequestException('Não foi possível ler esta imagem. Use JPG, PNG ou WebP.');
    }
    return { url: `/uploads/${name}` };
  }
}
