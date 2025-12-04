import { Module } from '@nestjs/common';
import { DrawListService } from './draw-list.service';
import { DrawListController } from './draw-list.controller';
import { MoviesModule } from '../movies/movies.module';

@Module({
  imports: [MoviesModule],
  controllers: [DrawListController],
  providers: [DrawListService],
})
export class DrawListModule {}
