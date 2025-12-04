import { IsNumber, Min } from 'class-validator';

export class ReorderMovieDto {
  @IsNumber()
  @Min(1, { message: 'New position must be at least 1' })
  newPosition: number;
}
