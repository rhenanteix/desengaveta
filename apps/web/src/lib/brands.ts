// Marcas do projeto — único arquivo de configuração (data/brands.json).
// Se os nomes mudarem, altere somente lá; este módulo apenas reexporta.
import brandsJson from "../../../../data/brands.json";

export interface BrandColors {
  background: string;
  ink: string;
  mint: string;
  mintDark: string;
  wood: string;
  woodDark: string;
}

export interface Brand {
  name: string;
  audience: "consumer" | "b2b";
  slogan: string;
  tagline: string;
  description: string;
  products?: string[];
  instagram: string;
  instagramPlaceholder: boolean;
  colors: BrandColors;
}

export interface BrandsConfig {
  version: string;
  brands: { desengaveta: Brand; aferi: Brand };
}

const config = brandsJson as unknown as BrandsConfig;

export const brands = config.brands;
export const consumerBrand: Brand = config.brands.desengaveta;
export const b2bBrand: Brand = config.brands.aferi;
export const brandsVersion = config.version;
export const instagramUrl = config.brands.desengaveta.instagram;
export const instagramIsPlaceholder =
  config.brands.desengaveta.instagramPlaceholder === true;

export default brands;
