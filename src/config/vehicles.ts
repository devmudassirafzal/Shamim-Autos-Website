export type VehicleModelData = { name: string; from: number; to: number | null; variants?: string[] };
export type VehicleMakeData = { name: string; models: VehicleModelData[] };

/** Cars common on Pakistani roads. `to: null` means still sold. Year ranges are approximate and editable later in the admin. */
export const VEHICLES: VehicleMakeData[] = [
  {
    name: 'Suzuki',
    models: [
      { name: 'Mehran', from: 1989, to: 2019, variants: ['VX', 'VXR'] },
      { name: 'Alto', from: 2019, to: null, variants: ['VX', 'VXR', 'VXL AGS'] },
      { name: 'Cultus', from: 2000, to: null, variants: ['VXR', 'VXL', 'AGS'] },
      { name: 'Wagon R', from: 2014, to: null, variants: ['VXR', 'VXL', 'AGS'] },
      { name: 'Swift', from: 2010, to: null, variants: ['GL MT', 'GL CVT', 'GLX CVT'] },
      { name: 'Bolan', from: 1988, to: 2023 },
    ],
  },
  {
    name: 'Toyota',
    models: [
      { name: 'Corolla', from: 1996, to: null, variants: ['XLi', 'GLi', 'Altis 1.6', 'Altis Grande 1.8'] },
      { name: 'Yaris', from: 2020, to: null, variants: ['GLi', 'ATIV', 'ATIV X'] },
      { name: 'Vitz', from: 1999, to: 2019, variants: ['F 1.0', 'RS', 'Jewela'] },
      { name: 'Fortuner', from: 2013, to: null, variants: ['2.7 G', '2.7 V', 'Sigma 4', 'Legender'] },
      { name: 'Hilux Revo', from: 2016, to: null, variants: ['G', 'V', 'Rocco'] },
      { name: 'Aqua', from: 2012, to: 2021 },
    ],
  },
  {
    name: 'Honda',
    models: [
      { name: 'City', from: 1997, to: null, variants: ['1.2', '1.3 i-VTEC', '1.5 Aspire'] },
      { name: 'Civic', from: 1996, to: null, variants: ['VTi', 'Oriel 1.8', 'Turbo 1.5', 'RS'] },
      { name: 'BR-V', from: 2017, to: null, variants: ['i-VTEC', 'i-VTEC S'] },
      { name: 'Vezel', from: 2013, to: 2021 },
    ],
  },
  {
    name: 'Daihatsu',
    models: [
      { name: 'Mira', from: 2006, to: null, variants: ['ES', 'X', 'L'] },
      { name: 'Cuore', from: 2000, to: 2012, variants: ['CL', 'CX'] },
      { name: 'Move', from: 2006, to: null },
    ],
  },
  {
    name: 'KIA',
    models: [
      { name: 'Picanto', from: 2019, to: null, variants: ['1.0 MT', '1.0 AT'] },
      { name: 'Sportage', from: 2019, to: null, variants: ['Alpha', 'FWD', 'AWD'] },
      { name: 'Stonic', from: 2021, to: null },
    ],
  },
  {
    name: 'Hyundai',
    models: [
      { name: 'Tucson', from: 2020, to: null, variants: ['FWD GLS', 'AWD Ultimate'] },
      { name: 'Elantra', from: 2021, to: null, variants: ['1.6 GL', '2.0 GLS'] },
      { name: 'Santro', from: 2000, to: 2014 },
    ],
  },
  {
    name: 'Changan',
    models: [
      { name: 'Alsvin', from: 2021, to: null, variants: ['1.3 MT', '1.5 DCT', 'Lumiere'] },
      { name: 'Karvaan', from: 2019, to: null },
      { name: 'Oshan X7', from: 2022, to: null },
    ],
  },
  {
    name: 'MG',
    models: [
      { name: 'HS', from: 2020, to: null, variants: ['1.5T Trophy', 'Essence', 'PHEV'] },
      { name: 'ZS', from: 2021, to: null },
    ],
  },
  {
    name: 'Haval',
    models: [
      { name: 'H6', from: 2021, to: null, variants: ['1.5T', '2.0T AWD', 'HEV'] },
      { name: 'Jolion', from: 2021, to: null },
    ],
  },
  {
    name: 'Nissan',
    models: [
      { name: 'Dayz', from: 2013, to: null },
      { name: 'Sunny', from: 1990, to: 2012 },
    ],
  },
  {
    name: 'Mitsubishi',
    models: [
      { name: 'Lancer', from: 1992, to: 2012 },
      { name: 'Pajero', from: 1991, to: 2021 },
    ],
  },
  {
    name: 'Proton',
    models: [
      { name: 'Saga', from: 2021, to: null, variants: ['Standard', 'Ace'] },
      { name: 'X70', from: 2020, to: null, variants: ['Executive AWD', 'Premium FWD'] },
    ],
  },
];
