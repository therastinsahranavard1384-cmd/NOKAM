export type Testimonial = {
  name: string;
  location: string;
  quote: string;
  piece: string;
  rating: number;
};

export const testimonials: Testimonial[] = [
  {
    name: 'Isabelle Moreau',
    location: 'Paris, FR',
    quote:
      'The Étoile pendant arrived in the most beautiful box I have ever opened. I have not taken it off since — it sits exactly at the collarbone, just as described.',
    piece: 'Étoile Diamond Pendant',
    rating: 5,
  },
  {
    name: 'Amelia Hart',
    location: 'London, UK',
    quote:
      'I wore the Lumière pearls for my wedding and my mother borrowed them for hers, twenty-nine years late. That is the kind of jewelry this is.',
    piece: 'Lumière Pearl Strand',
    rating: 5,
  },
  {
    name: 'Sofia Rinaldi',
    location: 'Milan, IT',
    quote:
      'The Verona bracelet is genuinely the finest thing in my jewelry box. The stones catch the light from across a room, and the clasp feels engineered, not decorative.',
    piece: 'Verona Tennis Bracelet',
    rating: 5,
  },
];
