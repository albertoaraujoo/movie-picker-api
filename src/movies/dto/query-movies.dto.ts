import { IsOptional, IsBoolean, IsNumber, Min, Max, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class QueryMoviesDto {
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  watched?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 50;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  addedBy?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  position?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  positionFrom?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  positionTo?: number;
}
