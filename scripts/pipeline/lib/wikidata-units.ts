/** Wikidata unit-entity QIDs we expect to see on quantity statements, mapped to our unit.csv codes. */
export const WIKIDATA_UNIT_QID_TO_CODE: Record<string, string> = {
  Q11573: 'm', // metre
  Q174789: 'km', // kilometre
  Q3710: 'ft', // foot
  Q828224: 'km2', // square kilometre
  Q712226: 'm2', // square metre
  Q11574: 's', // second
  Q7727: 'min', // minute
  Q25235: 'h', // hour
  Q573: 'day', // day
  Q577: 'year', // year
  Q182429: 'm/s', // metre per second
  Q180154: 'km/h', // kilometre per hour
  Q11582: 'kg', // kilogram
  Q11570: 'kg', // kilogram (alt QID seen in some dumps)
  Q11579: 'g', // gram (sometimes cited)
};

export function wikidataUnitToCode(qid: string | undefined): string | undefined {
  if (!qid) return undefined;
  return WIKIDATA_UNIT_QID_TO_CODE[qid];
}
