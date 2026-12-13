import { GarmentColor } from '../garment-color.enum';

export interface SearchGarmentDto {
  keyword?: string;
  category?: string;
  color?: GarmentColor | GarmentColor[];
  brand?: string;
  size?: string;
  archived?: string;
}
