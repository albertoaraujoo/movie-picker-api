import {
  IsString,
  IsNotEmpty,
  IsOptional,
  MaxLength,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  IsDateString,
} from 'class-validator';

export class CreateMovieDto {
  @IsString()
  @IsNotEmpty({ message: 'Title is required' })
  @MaxLength(200, { message: 'Title must not exceed 200 characters' })
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Year must not exceed 50 characters' })
  year?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Director must not exceed 100 characters' })
  director?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Genre must not exceed 100 characters' })
  genre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Notes must not exceed 500 characters' })
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Added by must not exceed 100 characters' })
  addedBy?: string;

  @IsOptional()
  @IsBoolean()
  watched?: boolean;

  @IsOptional()
  @IsDateString()
  watchedAt?: string;

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Rating must be at least 0' })
  @Max(5, { message: 'Rating must not exceed 5' })
  rating?: number;
}
