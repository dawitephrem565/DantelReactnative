export interface CityOption {
  label: string;
  value: string;
  hasSubCities: boolean;
}

export interface SubCityOption {
  label: string;
  value: string;
}

export const ETHIOPIAN_CITIES: CityOption[] = [
  { label: 'Addis Ababa', value: 'addis_ababa', hasSubCities: true },
  { label: 'Adama (Nazret)', value: 'adama', hasSubCities: false },
  { label: 'Hawassa', value: 'hawassa', hasSubCities: false },
  { label: 'Bahir Dar', value: 'bahir_dar', hasSubCities: false },
  { label: 'Dire Dawa', value: 'dire_dawa', hasSubCities: false },
  { label: 'Mekelle', value: 'mekelle', hasSubCities: false },
  { label: 'Gondar', value: 'gondar', hasSubCities: false },
  { label: 'Dessie', value: 'dessie', hasSubCities: false },
  { label: 'Jimma', value: 'jimma', hasSubCities: false },
  { label: 'Sodo', value: 'sodo', hasSubCities: false },
  { label: 'Arba Minch', value: 'arba_minch', hasSubCities: false },
];

export const ADDIS_SUBCITIES: SubCityOption[] = [
  { label: 'Bole', value: 'bole' },
  { label: 'Kirkos', value: 'kirkos' },
  { label: 'Yeka', value: 'yeka' },
  { label: 'Nifas Silk-Lafto', value: 'nifas_silk_lafto' },
  { label: 'Arada', value: 'arada' },
  { label: 'Lideta', value: 'lideta' },
  { label: 'Addis Ketema', value: 'addis_ketema' },
  { label: 'Gullele', value: 'gullele' },
  { label: 'Kolfe Keraniyo', value: 'kolfe_keraniyo' },
  { label: 'Akaki Kality', value: 'akaki_kality' },
  { label: 'Lemi Kura', value: 'lemi_kura' },
];
