import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { MoviesService, PaginatedResponse } from './movies.service';
import { CreateMovieDto } from './dto/create-movie.dto';
import { UpdateMovieDto } from './dto/update-movie.dto';
import { ReorderMovieDto } from './dto/reorder-movie.dto';
import { QueryMoviesDto } from './dto/query-movies.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RequestWithUser } from '../auth/interfaces/request-with-user.interface';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';

@Controller('movies')
@UseGuards(JwtAuthGuard)
export class MoviesController {
  constructor(private readonly moviesService: MoviesService) {}

  @Post()
  async create(
    @Req() req: RequestWithUser,
    @Body() createMovieDto: CreateMovieDto,
  ) {
    return this.moviesService.create(req.user.userId, createMovieDto);
  }

  @Get()
  async findAll(
    @Req() req: RequestWithUser,
    @Query() query: QueryMoviesDto,
  ): Promise<PaginatedResponse> {
    return this.moviesService.findAll(req.user.userId, query);
  }

  @Get('stats')
  async getStats(@Req() req: RequestWithUser) {
    return this.moviesService.getStats(req.user.userId);
  }

  @Get(':id')
  async findOne(
    @Req() req: RequestWithUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ) {
    return this.moviesService.findOne(id, req.user.userId);
  }

  @Patch(':id')
  async update(
    @Req() req: RequestWithUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() updateMovieDto: UpdateMovieDto,
  ) {
    return this.moviesService.update(id, req.user.userId, updateMovieDto);
  }

  @Patch(':id/reorder')
  async reorder(
    @Req() req: RequestWithUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() reorderMovieDto: ReorderMovieDto,
  ) {
    return this.moviesService.reorder(
      id,
      req.user.userId,
      reorderMovieDto.newPosition,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Req() req: RequestWithUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ) {
    await this.moviesService.remove(id, req.user.userId);
  }
}
