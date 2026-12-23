/**
 * Cities customers can choose for a delivery estimate. The days come from the
 * shipping zones in the database; a city no zone lists uses the default zone.
 */
export const CITIES = [
  'Lahore',
  'Karachi',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Gujranwala',
  'Sialkot',
  'Peshawar',
  'Quetta',
  'Hyderabad',
  'Bahawalpur',
  'Sargodha',
  'Sahiwal',
  'Sheikhupura',
  'Gujrat',
  'Rahim Yar Khan',
  'Sukkur',
  'Abbottabad',
  'Mardan',
  'Dera Ghazi Khan',
  'Okara',
  'Jhang',
  'Kasur',
  'Mirpur',
  'Muzaffarabad',
  'Other city',
] as const;

export type City = (typeof CITIES)[number];
