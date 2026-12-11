import { IsArray, IsUUID } from 'class-validator';

/** Sustituye el conjunto de servicios que ofrece el recurso. */
export class ReplaceResourceServicesDto {
  @IsArray()
  @IsUUID('4', { each: true })
  serviceIds!: string[];
}
