import { describe, expect, it } from 'vitest';
import { parseParcelQuery } from './parcel-query';

describe('recherche de parcelle', () => {
  it('section et numéro, avec ou sans code INSEE', () => {
    expect(parseParcelQuery('B 141')).toEqual({ insee: undefined, section: 'B', numero: '141' });
    expect(parseParcelQuery('19252 0B 0141')).toEqual({ insee: '19252', section: 'B', numero: '141' });
    expect(parseParcelQuery('2A004 AB 12')).toEqual({ insee: '2A004', section: 'AB', numero: '12' });
  });
  it('une adresse n’est pas une parcelle', () => {
    expect(parseParcelQuery('12 rue des Lilas')).toBeUndefined();
    expect(parseParcelQuery('Saignes')).toBeUndefined();
    expect(parseParcelQuery('15 190')).toBeUndefined();
  });
});
