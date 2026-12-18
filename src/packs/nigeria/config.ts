import type { CountryPackConfig, StateMeta } from '@/packs/types';

export const NIGERIA_STATES: StateMeta[] = [
  { slug: 'abia', name: 'Abia', capital: 'Umuahia', zone: 'South East', code: 'AB', centroid: [7.52, 5.45], aliases: ['Abia State'], cities: ['Umuahia', 'Aba', 'Ohafia', 'Arochukwu'] },
  { slug: 'adamawa', name: 'Adamawa', capital: 'Yola', zone: 'North East', code: 'AD', centroid: [12.39, 9.33], aliases: ['Adamawa State'], cities: ['Yola', 'Jimeta', 'Mubi', 'Numan', 'Ganye'] },
  { slug: 'akwa-ibom', name: 'Akwa Ibom', capital: 'Uyo', zone: 'South South', code: 'AK', centroid: [7.85, 5.01], aliases: ['Akwa Ibom State', 'Akwa-Ibom'], cities: ['Uyo', 'Eket', 'Ikot Ekpene', 'Oron'] },
  { slug: 'anambra', name: 'Anambra', capital: 'Awka', zone: 'South East', code: 'AN', centroid: [6.93, 6.22], aliases: ['Anambra State'], cities: ['Awka', 'Onitsha', 'Nnewi', 'Ekwulobia', 'Ihiala'] },
  { slug: 'bauchi', name: 'Bauchi', capital: 'Bauchi', zone: 'North East', code: 'BA', centroid: [9.84, 10.78], aliases: ['Bauchi State'], cities: ['Bauchi', 'Azare', 'Jamaare', 'Misau', 'Ningis'] },
  { slug: 'bayelsa', name: 'Bayelsa', capital: 'Yenagoa', zone: 'South South', code: 'BY', centroid: [6.07, 4.77], aliases: ['Bayelsa State'], cities: ['Yenagoa', 'Ogbia', 'Brass', 'Nembe', 'Sagbama'] },
  { slug: 'benue', name: 'Benue', capital: 'Makurdi', zone: 'North Central', code: 'BE', centroid: [8.74, 7.34], aliases: ['Benue State'], cities: ['Makurdi', 'Gboko', 'Otukpo', 'Katsina-Ala'] },
  { slug: 'borno', name: 'Borno', capital: 'Maiduguri', zone: 'North East', code: 'BO', centroid: [13.15, 11.89], aliases: ['Borno State'], cities: ['Maiduguri', 'Biu', 'Bama', 'Dikwa', 'Gwoza', 'Monguno'] },
  { slug: 'cross-river', name: 'Cross River', capital: 'Calabar', zone: 'South South', code: 'CR', centroid: [8.6, 5.87], aliases: ['Cross River State', 'Cross-River'], cities: ['Calabar', 'Ikom', 'Ogoja', 'Obudu', 'Ugep'] },
  { slug: 'delta', name: 'Delta', capital: 'Asaba', zone: 'South South', code: 'DE', centroid: [5.93, 5.53], aliases: ['Delta State'], cities: ['Asaba', 'Warri', 'Sapele', 'Ughelli', 'Agbor', 'Effurun'] },
  { slug: 'ebonyi', name: 'Ebonyi', capital: 'Abakaliki', zone: 'South East', code: 'EB', centroid: [8.01, 6.26], aliases: ['Ebonyi State'], cities: ['Abakaliki', 'Afikpo', 'Onueke'] },
  { slug: 'edo', name: 'Edo', capital: 'Benin City', zone: 'South South', code: 'ED', centroid: [5.93, 6.52], aliases: ['Edo State'], cities: ['Benin City', 'Auchi', 'Ekpoma', 'Uromi', 'Igarra'] },
  { slug: 'ekiti', name: 'Ekiti', capital: 'Ado-Ekiti', zone: 'South West', code: 'EK', centroid: [5.31, 7.72], aliases: ['Ekiti State'], cities: ['Ado-Ekiti', 'Ado Ekiti', 'Ikere-Ekiti', 'Ikole', 'Ijero'] },
  { slug: 'enugu', name: 'Enugu', capital: 'Enugu', zone: 'South East', code: 'EN', centroid: [7.49, 6.53], aliases: ['Enugu State'], cities: ['Enugu', 'Nsukka', 'Agbani', 'Awgu', 'Oji River'] },
  { slug: 'fct', name: 'FCT Abuja', capital: 'Abuja', zone: 'North Central', code: 'FC', centroid: [7.18, 8.89], aliases: ['Federal Capital Territory', 'Abuja', 'FCT', 'F.C.T'], cities: ['Abuja', 'Gwagwalada', 'Kuje', 'Bwari', 'Kwali', 'Abaji', 'Wuse', 'Garki', 'Maitama', 'Asokoro', 'Kubwa', 'Nyanya', 'Lugbe'] },
  { slug: 'gombe', name: 'Gombe', capital: 'Gombe', zone: 'North East', code: 'GO', centroid: [11.17, 10.36], aliases: ['Gombe State'], cities: ['Gombe', 'Kumo', 'Billiri', 'Kaltungo', 'Bajoga'] },
  { slug: 'imo', name: 'Imo', capital: 'Owerri', zone: 'South East', code: 'IM', centroid: [7.06, 5.57], aliases: ['Imo State'], cities: ['Owerri', 'Orlu', 'Okigwe', 'Mbaise', 'Oguta'] },
  { slug: 'jigawa', name: 'Jigawa', capital: 'Dutse', zone: 'North West', code: 'JI', centroid: [9.56, 12.23], aliases: ['Jigawa State'], cities: ['Dutse', 'Hadejia', 'Gumel', 'Kazaure', 'Birnin Kudu'] },
  { slug: 'kaduna', name: 'Kaduna', capital: 'Kaduna', zone: 'North West', code: 'KD', centroid: [7.71, 10.38], aliases: ['Kaduna State'], cities: ['Kaduna', 'Zaria', 'Kafanchan', 'Kagoro', 'Birnin Gwari'] },
  { slug: 'kano', name: 'Kano', capital: 'Kano', zone: 'North West', code: 'KN', centroid: [8.52, 11.75], aliases: ['Kano State'], cities: ['Kano', 'Wudil', 'Bichi', 'Gwarzo', 'Rano', 'Gaya'] },
  { slug: 'katsina', name: 'Katsina', capital: 'Katsina', zone: 'North West', code: 'KT', centroid: [7.63, 12.38], aliases: ['Katsina State'], cities: ['Katsina', 'Daura', 'Funtua', 'Malumfashi', 'Dutsin-Ma'] },
  { slug: 'kebbi', name: 'Kebbi', capital: 'Birnin Kebbi', zone: 'North West', code: 'KE', centroid: [4.23, 11.49], aliases: ['Kebbi State'], cities: ['Birnin Kebbi', 'Argungu', 'Yauri', 'Zuru', 'Jega'] },
  { slug: 'kogi', name: 'Kogi', capital: 'Lokoja', zone: 'North Central', code: 'KO', centroid: [6.69, 7.73], aliases: ['Kogi State'], cities: ['Lokoja', 'Okene', 'Kabba', 'Idah', 'Anyigba', 'Ankpa'] },
  { slug: 'kwara', name: 'Kwara', capital: 'Ilorin', zone: 'North Central', code: 'KW', centroid: [4.54, 8.97], aliases: ['Kwara State'], cities: ['Ilorin', 'Offa', 'Omu-Aran', 'Lafiagi', 'Jebba'] },
  { slug: 'lagos', name: 'Lagos', capital: 'Ikeja', zone: 'South West', code: 'LA', centroid: [3.38, 6.52], aliases: ['Lagos State'], cities: ['Lagos', 'Ikeja', 'Lekki', 'Victoria Island', 'Ikoyi', 'Surulere', 'Yaba', 'Ikorodu', 'Badagry', 'Epe', 'Alimosho', 'Apapa', 'Mushin', 'Oshodi', 'Festac'] },
  { slug: 'nasarawa', name: 'Nasarawa', capital: 'Lafia', zone: 'North Central', code: 'NA', centroid: [8.2, 8.54], aliases: ['Nasarawa State', 'Nassarawa'], cities: ['Lafia', 'Keffi', 'Akwanga', 'Karu', 'Mararaba'] },
  { slug: 'niger', name: 'Niger', capital: 'Minna', zone: 'North Central', code: 'NI', centroid: [5.59, 9.93], aliases: ['Niger State'], cities: ['Minna', 'Suleja', 'Bida', 'Kontagora', 'New Bussa'] },
  { slug: 'ogun', name: 'Ogun', capital: 'Abeokuta', zone: 'South West', code: 'OG', centroid: [3.47, 7.0], aliases: ['Ogun State'], cities: ['Abeokuta', 'Sagamu', 'Ijebu Ode', 'Ijebu-Ode', 'Ota', 'Sango Ota', 'Ilaro'] },
  { slug: 'ondo', name: 'Ondo', capital: 'Akure', zone: 'South West', code: 'ON', centroid: [5.14, 7.1], aliases: ['Ondo State'], cities: ['Akure', 'Ondo Town', 'Owo', 'Ikare', 'Okitipupa', 'Ore'] },
  { slug: 'osun', name: 'Osun', capital: 'Osogbo', zone: 'South West', code: 'OS', centroid: [4.52, 7.56], aliases: ['Osun State'], cities: ['Osogbo', 'Ile-Ife', 'Ife', 'Ilesa', 'Ede', 'Iwo', 'Ikirun'] },
  { slug: 'oyo', name: 'Oyo', capital: 'Ibadan', zone: 'South West', code: 'OY', centroid: [3.62, 8.16], aliases: ['Oyo State'], cities: ['Ibadan', 'Ogbomoso', 'Oyo Town', 'Iseyin', 'Saki', 'Eruwa'] },
  { slug: 'plateau', name: 'Plateau', capital: 'Jos', zone: 'North Central', code: 'PL', centroid: [9.52, 9.22], aliases: ['Plateau State'], cities: ['Jos', 'Bukuru', 'Pankshin', 'Shendam', 'Barkin Ladi', 'Langtang'] },
  { slug: 'rivers', name: 'Rivers', capital: 'Port Harcourt', zone: 'South South', code: 'RI', centroid: [6.91, 4.84], aliases: ['Rivers State'], cities: ['Port Harcourt', 'Bonny', 'Obio-Akpor', 'Eleme', 'Degema', 'Ahoada', 'Bori', 'Omoku'] },
  { slug: 'sokoto', name: 'Sokoto', capital: 'Sokoto', zone: 'North West', code: 'SO', centroid: [5.24, 13.05], aliases: ['Sokoto State'], cities: ['Sokoto', 'Tambuwal', 'Gwadabawa', 'Illela', 'Wurno'] },
  { slug: 'taraba', name: 'Taraba', capital: 'Jalingo', zone: 'North East', code: 'TA', centroid: [10.77, 7.99], aliases: ['Taraba State'], cities: ['Jalingo', 'Wukari', 'Takum', 'Gembu', 'Bali', 'Serti'] },
  { slug: 'yobe', name: 'Yobe', capital: 'Damaturu', zone: 'North East', code: 'YO', centroid: [11.44, 12.29], aliases: ['Yobe State'], cities: ['Damaturu', 'Potiskum', 'Gashua', 'Nguru', 'Geidam'] },
  { slug: 'zamfara', name: 'Zamfara', capital: 'Gusau', zone: 'North West', code: 'ZA', centroid: [6.22, 12.12], aliases: ['Zamfara State'], cities: ['Gusau', 'Kaura Namoda', 'Talata Mafara', 'Anka', 'Bungudu'] },
];

export const NIGERIA_STATES_BY_SLUG: Record<string, StateMeta> = Object.fromEntries(
  NIGERIA_STATES.map((s) => [s.slug, s])
);

export const NIGERIA_PACK: CountryPackConfig = {
  id: 'nigeria',
  name: 'Nigeria',
  iso2: 'NG',
  timezone: 'Africa/Lagos',
  timezoneLabel: 'WAT',
  defaultCenter: [8.6753, 9.082],
  bounds: [
    [2.67, 4.24],
    [14.68, 13.89],
  ],
  electionContext: {
    title: 'Nigeria General Elections',
    authorityName: 'Independent National Electoral Commission',
    authorityAcronym: 'INEC',
    officialPortalUrl: 'https://www.inecnigeria.org/',
  },
  states: NIGERIA_STATES,
};
