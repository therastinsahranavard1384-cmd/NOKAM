import {img} from '../lib/images';
import type {CategoryId} from './products';

export type Category = {
  id: CategoryId;
  label: string;
  image: string;
  blurb: string;
};

export const categories: Category[] = [
  {id: 'rings', label: 'Rings', image: img('cat-rings'), blurb: 'Signets, domes and stones'},
  {id: 'necklaces', label: 'Necklaces', image: img('cat-necklaces'), blurb: 'Pendants and strands'},
  {id: 'earrings', label: 'Earrings', image: img('cat-earrings'), blurb: 'Hoops and drops'},
  {id: 'bracelets', label: 'Bracelets', image: img('cat-bracelets'), blurb: 'Chains and tennis lines'},
  {id: 'wedding', label: 'Wedding', image: img('cat-wedding'), blurb: 'Bands and bridal'},
  {id: 'collection', label: 'AURELIA Collection', image: img('cat-collection'), blurb: 'The signature edit'},
  {id: 'gifts', label: 'Gifts', image: img('cat-gifts'), blurb: 'Wrapped, ready to give'},
];

export const categoryLabel = (id: CategoryId): string =>
  categories.find((c) => c.id === id)?.label ?? 'Jewelry';
