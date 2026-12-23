/**
 * Starting text for category pages. The seed copies it into the database once;
 * after that the owner edits it in the admin and the seed leaves it alone.
 * Keyed by category path below /shop.
 */
export const CATEGORY_CONTENT: Record<string, { description: string; seoText: string }> = {
  'spare-parts': {
    description: 'Engine, brake, suspension and electrical parts for the cars on Pakistani roads.',
    seoText:
      'Shamim Autos stocks spare parts for Suzuki, Toyota, Honda, Daihatsu, KIA, Hyundai, Changan, MG, Haval and more. Add your car once and the shop shows the parts that fit it. Every part lists its part number, so you can check it against the one on your old part before you order. We deliver all over Pakistan by courier, with Cash on Delivery, or you can collect from our shop. Not sure which part you need? Send us a photo of the old part on WhatsApp and we will find it.',
  },
  decoration: {
    description:
      'Lighting, interior and exterior styling, multimedia and car care to make your car your own.',
    seoText:
      'Car decoration from Shamim Autos covers LED headlights and fog lamps, seat covers and floor mats, spoilers and chrome trims, Android panels, dashcams, rims and car care. Many items are made for specific models, so add your car to see what fits. Universal items such as perfumes and polish fit every car. We also install what we sell at our workshop, so you can buy and book installation together.',
  },
  'spare-parts/engine-parts': {
    description: 'Spark plugs, belts, mountings and the parts that keep your engine healthy.',
    seoText:
      'Engine parts are where a wrong fit costs the most, so check the part number on your old part, or add your car and look for the "Fits your car" badge. Belts and plugs have service intervals listed in their specifications. For anything you cannot identify, send us a photo on WhatsApp.',
  },
  'spare-parts/oils-and-lubricants': {
    description: 'Engine oil, transmission fluid, brake fluid and lubricants in common grades.',
    seoText:
      'The right oil grade is printed in your owner’s manual and often on the oil filler cap. Match the viscosity (for example 5W-30) and the type, mineral or synthetic. CVT and automatic gearboxes need their own fluids, never engine oil. We also change oil at our workshop, so you can buy the oil here and book the service.',
  },
  'spare-parts/filters': {
    description: 'Oil, air, cabin and fuel filters, listed by the cars they fit.',
    seoText:
      'Filters are cheap and easy to forget. An oil filter is usually changed with every oil change, an air filter roughly every 10,000 to 20,000 km and a cabin filter once a year, more often in dusty cities. Each filter lists the cars it fits.',
  },
  'spare-parts/brake-system': {
    description: 'Brake pads, shoes, discs and fluid for safe stopping.',
    seoText:
      'Brake parts are always sold for specific cars and positions, so check front or rear and the year of your car. Replace pads in pairs, and check the discs when you do. If you are unsure, our workshop can inspect your brakes.',
  },
  'spare-parts/suspension-and-steering': {
    description: 'Shock absorbers, arms, links and tie rod ends for a smooth, straight ride.',
    seoText:
      'Worn suspension shows up as knocking over bumps, a bouncy ride or uneven tyre wear. Shock absorbers are best replaced in pairs. Most suspension parts are side-specific, so check left or right before you order.',
  },
  'spare-parts/electrical-and-sensors': {
    description: 'Batteries, ignition coils and sensors.',
    seoText:
      'Sensors and coils are matched to the engine, so add your car or check the part number. For batteries, match the size, the capacity in Ah and the terminal layout of your current battery.',
  },
  'spare-parts/cooling-system': {
    description: 'Radiators, water pumps and coolant for Pakistan’s hot summers.',
    seoText:
      'Overheating in traffic is often a cooling system problem: low coolant, a weak water pump or a blocked radiator. Use coolant, not plain water, so the system does not rust inside.',
  },
  'spare-parts/clutch-and-transmission': {
    description: 'Clutch kits, CV boots and transmission parts.',
    seoText:
      'A slipping clutch or a clicking sound when turning are the usual signs of wear. Clutch kits come as a set of disc, pressure plate and bearing, matched to the car. Torn CV boots should be replaced quickly, before dirt damages the joint.',
  },
  'spare-parts/fuel-and-exhaust': {
    description: 'Fuel pumps, injector cleaners and exhaust parts.',
    seoText:
      'Fuel pumps are matched to the car. Cleaners and exhaust tips fit most cars; check the pipe diameter for exhaust tips before you order.',
  },
  'spare-parts/body-parts-and-mirrors': {
    description: 'Bumpers, mirrors and wipers.',
    seoText:
      'Body parts are made for specific models and years, and mirrors are side-specific. Unpainted parts need painting to match your car’s colour.',
  },
  'spare-parts/turned-and-machined-parts': {
    description: 'Parts made and machined at our own workshop.',
    seoText:
      'Our lathe workshop makes and repairs parts that are hard to find, such as spacers, bushes and custom fittings. Send us a photo or the old part on WhatsApp for a quote on custom turning work.',
  },
  'decoration/lighting': {
    description: 'LED headlights, fog lamps, DRLs and ambient lights.',
    seoText:
      'LED bulbs come in sockets such as H4 and H11; your current bulb or owner’s manual shows which one your car uses. Colour temperature around 6000K gives a clean white light. We install lighting at our workshop.',
  },
  'decoration/interior-styling': {
    description: 'Seat covers, steering covers, floor mats, dashboard kits and perfumes.',
    seoText:
      'Seat covers and floor mats are cut for specific models, so add your car to see the right ones. Steering covers are sized by wheel diameter. Perfumes fit every car.',
  },
  'decoration/exterior-styling': {
    description: 'Body kits, spoilers, chrome trims, door visors, wraps and stickers.',
    seoText:
      'Exterior styling parts are shaped for each model, so check the fit before you order. Vinyl wraps are sold by the metre. Our workshop fits spoilers, visors and wraps.',
  },
  'decoration/multimedia-and-electronics': {
    description: 'Android panels, cameras, dashcams and speakers.',
    seoText:
      'Android panels need a frame that matches your dashboard; each panel lists the cars it fits. Cameras and dashcams fit most cars. We install multimedia at our workshop, including wiring.',
  },
  'decoration/wheels-and-rims': {
    description: 'Alloy rims in popular sizes.',
    seoText:
      'Rims must match your car’s bolt pattern, centre bore and offset, not only the diameter. Each rim lists the cars it fits. Ask us on WhatsApp if your car is not listed.',
  },
  'decoration/car-care': {
    description: 'Polish, cleaners and covers to keep your car looking new.',
    seoText:
      'Car care products fit every car. Wax protects paint from sun and dust; use a clean microfibre cloth and work in the shade.',
  },
};

/** Fallback for sub-categories without their own text. */
export const fallbackDescription = (name: string, parentName: string | null) =>
  parentName
    ? `${name} from our ${parentName.toLowerCase()} range. Add your car to see what fits.`
    : `${name} from Shamim Autos. Add your car to see what fits.`;
