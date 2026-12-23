export const announcements = [
  'Complimentary shipping on orders over $150',
  'Easy 30-day returns',
  'New: The AURELIA Collection',
];

export const navLinks = [
  {label: 'Shop', to: '/shop'},
  {label: 'Collections', to: '/collections'},
  {label: 'About', to: '/about'},
  {label: 'Blog', to: '/blog'},
  {label: 'Contact', to: '/contact'},
];

export const footerColumns = [
  {
    title: 'Shop',
    links: [
      {label: 'Rings', to: '/shop?category=rings'},
      {label: 'Necklaces', to: '/shop?category=necklaces'},
      {label: 'Earrings', to: '/shop?category=earrings'},
      {label: 'Bracelets', to: '/shop?category=bracelets'},
      {label: 'Wedding', to: '/shop?category=wedding'},
      {label: 'Gifts', to: '/shop?category=gifts'},
    ],
  },
  {
    title: 'About',
    links: [
      {label: 'Our Story', to: '/about'},
      {label: 'Craftsmanship', to: '/about#craftsmanship'},
      {label: 'Sustainability', to: '/about#values'},
      {label: 'The Journal', to: '/blog'},
      {label: 'Contact', to: '/contact'},
    ],
  },
  {
    title: 'Customer Care',
    links: [
      {label: 'Shipping & Returns', to: '/contact#care'},
      {label: 'Size Guide', to: '/contact#care'},
      {label: 'Jewelry Care', to: '/contact#care'},
      {label: 'Repairs & Engraving', to: '/contact#care'},
      {label: 'Wishlist', to: '/wishlist'},
    ],
  },
];
