import {Benefits} from '../components/Benefits';
import {BrandStory} from '../components/BrandStory';
import {BrandValues} from '../components/BrandValues';
import {CategoryCircles} from '../components/CategoryCircles';
import {EditorialBanners} from '../components/EditorialBanners';
import {FeaturedProducts} from '../components/FeaturedProducts';
import {Hero} from '../components/Hero';
import {InstagramGallery} from '../components/InstagramGallery';
import {Newsletter} from '../components/Newsletter';
import {Testimonials} from '../components/Testimonials';

export function HomePage() {
  return (
    <>
      <Hero />
      <Benefits />
      <CategoryCircles />
      <FeaturedProducts />
      <EditorialBanners />
      <BrandValues />
      <BrandStory />
      <Testimonials />
      <InstagramGallery />
      <Newsletter />
    </>
  );
}
