import { IsNumber, Min } from 'class-validator';

export class ReorderDrawListDto {
  @IsNumber()
  @Min(1, { message: 'New position must be at least 1' })
  newPosition: number;
}
