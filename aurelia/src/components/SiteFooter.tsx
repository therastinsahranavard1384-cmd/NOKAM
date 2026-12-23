import {Link} from 'react-router-dom';
import {footerColumns} from '../data/navigation';
import {FacebookIcon, InstagramIcon, XIcon} from './SocialIcons';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <Link to="/" className="wordmark">
              AURELIA
            </Link>
            <p>
              Fine jewelry made in Florence since 1987. Recycled gold, traceable stones and
              pieces designed to be passed down.
            </p>
            <div className="site-footer__social">
              <a href="https://www.instagram.com" target="_blank" rel="noreferrer noopener" aria-label="AURELIA on Instagram">
                <InstagramIcon />
              </a>
              <a href="https://www.facebook.com" target="_blank" rel="noreferrer noopener" aria-label="AURELIA on Facebook">
                <FacebookIcon />
              </a>
              <a href="https://www.twitter.com" target="_blank" rel="noreferrer noopener" aria-label="AURELIA on X">
                <XIcon />
              </a>
            </div>
          </div>

          {footerColumns.map((column) => (
            <nav key={column.title} className="site-footer__col" aria-label={column.title}>
              <h3>{column.title}</h3>
              <ul>
                {column.links.map((link) => (
                  <li key={`${column.title}-${link.label}`}>
                    <Link to={link.to}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="site-footer__col">
            <h3>Atelier</h3>
            <address>
              Via dei Georgofili 12
              <br />
              50122 Firenze, Italia
              <br />
              Mon–Sat, 10–19
            </address>
            <a className="site-footer__mail" href="mailto:care@aurelia.example">
              care@aurelia.example
            </a>
          </div>
        </div>

        <p className="site-footer__wordmark" aria-hidden="true">
          AURELIA
        </p>

        <div className="site-footer__bottom">
          <p>© {new Date().getFullYear()} AURELIA Fine Jewelry. All rights reserved.</p>
          <p>Designed in Florence · Demonstration storefront</p>
        </div>
      </div>
    </footer>
  );
}
