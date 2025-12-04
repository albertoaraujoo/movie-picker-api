import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { DrawListService } from './draw-list.service';
import { ReorderDrawListDto } from './dto/reorder-draw-list.dto';
import { QueryDrawListDto } from './dto/query-draw-list.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RequestWithUser } from '../auth/interfaces/request-with-user.interface';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';

@Controller('draw-list')
@UseGuards(JwtAuthGuard)
export class DrawListController {
  constructor(private readonly drawListService: DrawListService) {}

  @Get()
  async getDrawList(
    @Req() req: RequestWithUser,
    @Query() query: QueryDrawListDto,
  ) {
    return this.drawListService.getDrawList(req.user.userId, query);
  }

  @Post('movies/:id')
  async addToDrawList(
    @Req() req: RequestWithUser,
    @Param('id', ParseObjectIdPipe) movieId: string,
  ) {
    return this.drawListService.addToDrawList(movieId, req.user.userId);
  }

  @Delete('movies/:id')
  @HttpCode(HttpStatus.OK)
  async removeFromDrawList(
    @Req() req: RequestWithUser,
    @Param('id', ParseObjectIdPipe) movieId: string,
  ) {
    return this.drawListService.removeFromDrawList(movieId, req.user.userId);
  }

  @Patch('movies/:id/reorder')
  async reorderInDrawList(
    @Req() req: RequestWithUser,
    @Param('id', ParseObjectIdPipe) movieId: string,
    @Body() reorderDto: ReorderDrawListDto,
  ) {
    return this.drawListService.reorderDrawList(
      movieId,
      req.user.userId,
      reorderDto.newPosition,
    );
  }

  @Post('draw')
  async drawRandomMovie(@Req() req: RequestWithUser) {
    return this.drawListService.drawRandomMovie(req.user.userId);
  }

  @Post('fill')
  async fillDrawList(@Req() req: RequestWithUser) {
    return this.drawListService.fillDrawList(req.user.userId);
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  async clearDrawList(@Req() req: RequestWithUser) {
    return this.drawListService.clearDrawList(req.user.userId);
  }
}
