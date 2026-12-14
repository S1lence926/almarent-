import { Link } from 'react-router-dom';

export const Footer = () => (
  <footer className="site-footer">
    <div className="footer-inner">
      <Link to="/" className="brand">Alma<span>Rent</span></Link>
      <span>Аренда жилья в Казахстане — от Алматы до Астаны.</span>
      <span>© {new Date().getFullYear()} AlmaRent · демо-проект</span>
    </div>
  </footer>
);
