import { IsOptional, IsNumber, Min, IsString } from 'class-validator';

export class QueryDrawListDto {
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
